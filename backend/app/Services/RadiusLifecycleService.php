<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Subscription;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class RadiusLifecycleService
{
    public function __construct(
        private SubscriptionActivationService $activationService
    ) {
    }

    public function execute(
        int $subscriptionId,
        string $action,
        int $userId,
        #[\SensitiveParameter]
        ?string $password = null,
        ?string $reason = null,
        ?string $ipAddress = null
    ): array {
        if (!config('netops.radius.lifecycle_enabled', false)) {
            $this->fail('RADIUS lifecycle operations are disabled.');
        }

        if (config('app.debug')) {
            $this->fail(
                'Disable APP_DEBUG before provisioning credentials.'
            );
        }

        if (
            $action !== 'activate'
            && blank(trim((string) $reason))
        ) {
            $this->fail('A reason is required for this operation.');
        }

        DB::disableQueryLog();

        try {
            $this->assertStorage();

            return DB::transaction(function () use (
                $subscriptionId,
                $action,
                $userId,
                $password,
                $reason,
                $ipAddress
            ) {
                $subscription = Subscription::query()
                    ->whereKey($subscriptionId)
                    ->lockForUpdate()
                    ->firstOrFail();

                $old = $this->snapshot($subscription);
                $username = (string) $subscription->radius_username;
                $group = (string) $subscription->radius_group;

                if (!preg_match(
                    '/^[A-Za-z0-9_.@-]{1,64}$/D',
                    $username
                )) {
                    $this->fail('Invalid RADIUS username.');
                }

                $metadata = match ($action) {
                    'activate' => $this->activate(
                        $subscription,
                        $password,
                        $userId
                    ),
                    'suspend' => $this->suspend($subscription),
                    'reactivate' => $this->reactivate($subscription),
                    'cancel' => $this->cancel($subscription),
                    default => $this->fail(
                        'Unsupported lifecycle action.'
                    ),
                };

                $subscription->refresh();

                $events = [
                    'activate' => 'radius.provisioned',
                    'suspend' => 'subscription.suspended',
                    'reactivate' => 'subscription.reactivated',
                    'cancel' => 'subscription.cancelled',
                ];

                AuditLog::create([
                    'user_id' => $userId,
                    'action' => $events[$action],
                    'entity_type' => 'Subscription',
                    'entity_id' => $subscription->id,
                    'old_values' => $old,
                    'new_values' => [
                        ...$this->snapshot($subscription),
                        ...$metadata,
                        'radius_username' => $username,
                        'radius_group' => $group,
                    ],
                    'ip_address' => $ipAddress,
                    'description' => ucfirst($action)
                        . ' subscription. '
                        . ($reason ?? ''),
                ]);

                return $this->snapshot($subscription);
            }, 3);
        } catch (QueryException) {
            $this->fail(
                'Database operation failed. Verify database permissions, '
                . 'schema and connectivity.'
            );
        }
    }

    private function activate(
        Subscription $subscription,
        #[\SensitiveParameter]
        ?string $password,
        int $userId
    ): array {
        if (
            $subscription->status !== 'pending'
            || !in_array(
                $subscription->provisioning_status,
                ['pending', 'failed'],
                true
            )
        ) {
            $this->fail(
                'Subscription is not awaiting initial provisioning.'
            );
        }

        if (
            $password === null
            || !preg_match('/^[!-~]{16,64}$/D', $password)
        ) {
            $this->fail(
                'Use a RADIUS password of 16–64 printable characters without spaces.'
            );
        }

        $eligibility = $this->activationService->inspect(
            $subscription->id
        );

        if (!$eligibility['ready_for_provisioning']) {
            $this->fail($eligibility['reason']);
        }

        $this->assertGroup((string) $subscription->radius_group);
        $this->assertUnclaimed((string) $subscription->radius_username);

        $credentialId = DB::table('netops_radius.radcheck')
            ->insertGetId([
                'username' => $subscription->radius_username,
                'attribute' => 'Cleartext-Password',
                'op' => ':=',
                'value' => $password,
            ]);

        $groupId = DB::table('netops_radius.radusergroup')
            ->insertGetId([
                'username' => $subscription->radius_username,
                'groupname' => $subscription->radius_group,
                'priority' => 1,
            ]);

        $subscription->provisioning_status = 'provisioned';
        $this->persist($subscription);

        $this->activationService->finalize(
            $subscription->id,
            $userId
        );

        return [
            'credential_id' => $credentialId,
            'group_membership_id' => $groupId,
        ];
    }

    private function suspend(Subscription $subscription): array
    {
        if (
            $subscription->status !== 'active'
            || $subscription->provisioning_status !== 'provisioned'
        ) {
            $this->fail(
                'Only active, provisioned subscriptions can be suspended.'
            );
        }

        $this->assertOwned($subscription, false);

        DB::table('netops_radius.radcheck')->insert([
            'username' => $subscription->radius_username,
            'attribute' => 'Auth-Type',
            'op' => ':=',
            'value' => 'Reject',
        ]);

        $subscription->status = 'suspended';
        $this->persist($subscription);

        return [
            'new_authentication_blocked' => true,
            'existing_sessions_disconnected' => false,
        ];
    }

    private function reactivate(Subscription $subscription): array
    {
        if (
            $subscription->status !== 'suspended'
            || $subscription->provisioning_status !== 'provisioned'
        ) {
            $this->fail(
                'Only suspended, provisioned subscriptions can be reactivated.'
            );
        }

        $this->assertOwned($subscription, true);
        $this->assertGroup((string) $subscription->radius_group);
        $this->assertReactivationEligible($subscription);

        $deleted = $this->rejectQuery(
            (string) $subscription->radius_username
        )->delete();

        if ($deleted !== 1) {
            $this->fail('Unexpected RADIUS rejection rule state.');
        }

        $subscription->status = 'active';
        $this->persist($subscription);

        return [
            'new_authentication_blocked' => false,
        ];
    }

    private function cancel(Subscription $subscription): array
    {
        if (!in_array(
            $subscription->status,
            ['pending', 'active', 'suspended'],
            true
        )) {
            $this->fail('This subscription cannot be cancelled.');
        }

        if ($subscription->status === 'pending') {
            if (!in_array(
                $subscription->provisioning_status,
                ['pending', 'failed'],
                true
            )) {
                $this->fail(
                    'Pending subscription has an unexpected provisioning state.'
                );
            }

            $this->assertUnclaimed(
                (string) $subscription->radius_username
            );
        } else {
            $suspended = $subscription->status === 'suspended';
            $owner = $this->assertOwned($subscription, $suspended);

            if (!$suspended) {
                DB::table('netops_radius.radcheck')->insert([
                    'username' => $subscription->radius_username,
                    'attribute' => 'Auth-Type',
                    'op' => ':=',
                    'value' => 'Reject',
                ]);
            }

            DB::table('netops_radius.radcheck')
                ->where('id', $owner['credential_id'])
                ->where('username', $subscription->radius_username)
                ->delete();

            DB::table('netops_radius.radusergroup')
                ->where('id', $owner['group_membership_id'])
                ->where('username', $subscription->radius_username)
                ->delete();
        }

        $today = now('Asia/Dhaka')->toDateString();

        if (
            $subscription->start_date->toDateString() <= $today
            && (
                !$subscription->end_date
                || $subscription->end_date->toDateString() > $today
            )
        ) {
            $subscription->end_date = $today;
        }

        $subscription->status = 'cancelled';
        $subscription->provisioning_status = 'deprovisioned';
        $this->persist($subscription);

        return [
            'financial_records_preserved' => true,
            'existing_sessions_disconnected' => false,
        ];
    }

    private function assertUnclaimed(string $username): void
    {
        foreach ([
            'radcheck',
            'radreply',
            'radusergroup',
        ] as $table) {
            $records = DB::table('netops_radius.' . $table)
                ->where('username', $username)
                ->lockForUpdate()
                ->get(['id']);

            if ($records->isNotEmpty()) {
                $this->fail(
                    'RADIUS username already exists. '
                    . 'Existing accounts require manual reconciliation.'
                );
            }
        }
    }

    private function assertGroup(string $group): void
    {
        if (!preg_match(
            '/^[A-Za-z0-9_.@-]{1,64}$/D',
            $group
        )) {
            $this->fail('Invalid RADIUS group name.');
        }

        $checks = DB::table('netops_radius.radgroupcheck')
            ->where('groupname', $group)
            ->lockForUpdate()
            ->get(['attribute']);

        $replies = DB::table('netops_radius.radgroupreply')
            ->where('groupname', $group)
            ->lockForUpdate()
            ->get(['attribute']);

        if ($checks->isEmpty() && $replies->isEmpty()) {
            $this->fail('The configured RADIUS group does not exist.');
        }

        foreach ($checks->concat($replies) as $record) {
            $attribute = strtolower($record->attribute);

            if (
                $attribute === 'auth-type'
                || $attribute === 'user-profile'
                || str_contains($attribute, 'password')
            ) {
                $this->fail(
                    'The RADIUS group contains conflicting authentication attributes.'
                );
            }
        }
    }

    private function assertOwned(
        Subscription $subscription,
        bool $blocked
    ): array {
        $audit = AuditLog::query()
            ->where('entity_type', 'Subscription')
            ->where('entity_id', $subscription->id)
            ->where('action', 'radius.provisioned')
            ->latest('id')
            ->first();

        $owner = $audit?->new_values ?? [];

        if (
            ($owner['radius_username'] ?? null)
                !== $subscription->radius_username
            || ($owner['radius_group'] ?? null)
                !== $subscription->radius_group
            || empty($owner['credential_id'])
            || empty($owner['group_membership_id'])
        ) {
            $this->fail(
                'RADIUS account ownership could not be verified.'
            );
        }

        $username = (string) $subscription->radius_username;
        $checks = DB::table('netops_radius.radcheck')
            ->where('username', $username)
            ->lockForUpdate()
            ->get(['id', 'username', 'attribute', 'op']);

        $credentials = $checks->filter(
            fn ($row) =>
                $row->attribute === 'Cleartext-Password'
                && $row->op === ':='
                && (int) $row->id === (int) $owner['credential_id']
        );

        $groups = DB::table('netops_radius.radusergroup')
            ->where('username', $username)
            ->lockForUpdate()
            ->get();

        $group = $groups->first();

        if (!$group) {
            $this->fail(
                'RADIUS account configuration has changed externally.'
            );
        }

        $expectedCheckCount = $blocked ? 2 : 1;

        if (
            $credentials->count() !== 1
            || $checks->count() !== $expectedCheckCount
            || $groups->count() !== 1
            || (int) $group->id !== (int) $owner['group_membership_id']
            || $group->username !== $username
            || $group->groupname !== $subscription->radius_group
            || (int) $group->priority !== 1
        ) {
            $this->fail(
                'RADIUS account configuration has changed externally.'
            );
        }

        $rejects = $this->rejectQuery($username)
            ->lockForUpdate()
            ->get(['id']);

        if ($rejects->count() !== ($blocked ? 1 : 0)) {
            $this->fail(
                'RADIUS authentication state does not match the ERP.'
            );
        }

        $replies = DB::table('netops_radius.radreply')
            ->where('username', $username)
            ->lockForUpdate()
            ->get(['id']);

        if ($replies->isNotEmpty()) {
            $this->fail(
                'Unexpected individual RADIUS reply attributes.'
            );
        }

        return $owner;
    }

    private function rejectQuery(string $username)
    {
        return DB::table('netops_radius.radcheck')
            ->where('username', $username)
            ->where('attribute', 'Auth-Type')
            ->where('op', ':=')
            ->where('value', 'Reject');
    }

    private function assertReactivationEligible(
        Subscription $subscription
    ): void {
        $today = now('Asia/Dhaka')->toDateString();

        $customer = $subscription->customer()
            ->lockForUpdate()
            ->first();

        if (
            !$customer
            || $customer->trashed()
            || $customer->status !== 'active'
        ) {
            $this->fail('Customer is unavailable or inactive.');
        }

        if (
            $subscription->start_date->toDateString() > $today
            || (
                $subscription->end_date
                && $subscription->end_date->toDateString() < $today
            )
        ) {
            $this->fail(
                'Subscription is outside its agreed service dates.'
            );
        }

        $invoices = $subscription->invoices()
            ->where('status', 'issued')
            ->orderByDesc('billing_period_end')
            ->lockForUpdate()
            ->get();

        $currentPeriods = 0;

        foreach ($invoices as $invoice) {
            $current =
                $invoice->billing_period_start->toDateString() <= $today
                && $invoice->billing_period_end->toDateString() >= $today;

            if ($current) {
                $currentPeriods++;
            }

            $due = !$invoice->due_date
                || $invoice->due_date->toDateString() <= $today;

            if (!$current && !$due) {
                continue;
            }

            if ($invoice->currency !== $subscription->currency) {
                $this->fail('Invoice currency mismatch.');
            }

            $paid = 0;

            foreach (
                $invoice->completedPayments()
                    ->lockForUpdate()
                    ->get(['amount', 'currency'])
                as $payment
            ) {
                if ($payment->currency !== $invoice->currency) {
                    $this->fail('Payment currency mismatch.');
                }

                $paid += $this->minorUnits($payment->amount);
            }

            if ($paid !== $this->minorUnits($invoice->total_amount)) {
                $this->fail(
                    'Outstanding or overpaid invoices require reconciliation.'
                );
            }
        }

        if ($currentPeriods !== 1) {
            $this->fail(
                'Exactly one valid current billing period is required.'
            );
        }

        $expectedNext = $invoices->first()
            ->billing_period_end
            ->copy()
            ->addDay()
            ->toDateString();

        if (
            !$subscription->next_billing_date
            || $subscription->next_billing_date->toDateString()
                !== $expectedNext
        ) {
            $this->fail(
                'Next billing date requires reconciliation.'
            );
        }
    }

    private function minorUnits(string $amount): int
    {
        if (!preg_match(
            '/^\d{1,10}(?:\.\d{1,2})?$/D',
            $amount
        )) {
            $this->fail('Invalid stored monetary amount.');
        }

        $parts = explode('.', $amount, 2);

        return ((int) $parts[0] * 100)
            + (int) str_pad($parts[1] ?? '', 2, '0');
    }

    private function assertStorage(): void
    {
        if (
            DB::connection()->getDatabaseName()
            !== 'netops_erp'
        ) {
            $this->fail('Unexpected default ERP database.');
        }

        $required = [
            'netops_erp' => [
                'subscriptions',
                'customers',
                'invoices',
                'payments',
                'audit_logs',
            ],
            'netops_radius' => [
                'radcheck',
                'radreply',
                'radusergroup',
                'radgroupcheck',
                'radgroupreply',
            ],
        ];

        foreach ($required as $schema => $tables) {
            $engines = DB::table('information_schema.TABLES')
                ->where('TABLE_SCHEMA', $schema)
                ->whereIn('TABLE_NAME', $tables)
                ->pluck('ENGINE', 'TABLE_NAME');

            foreach ($tables as $table) {
                if (($engines[$table] ?? null) !== 'InnoDB') {
                    $this->fail(
                        'Required transactional table unavailable: '
                        . $schema . '.' . $table
                    );
                }
            }
        }
    }

    private function persist(Subscription $subscription): void
    {
        Subscription::trustedLifecycleWrite(
            fn () => $subscription->saveOrFail()
        );
    }

    private function snapshot(Subscription $subscription): array
    {
        return [
            'id' => $subscription->id,
            'subscription_code' => $subscription->subscription_code,
            'status' => $subscription->status,
            'provisioning_status' =>
                $subscription->provisioning_status,
            'radius_username' => $subscription->radius_username,
            'radius_group' => $subscription->radius_group,
            'activation_date' =>
                $subscription->activation_date?->toDateString(),
            'next_billing_date' =>
                $subscription->next_billing_date?->toDateString(),
            'end_date' => $subscription->end_date?->toDateString(),
        ];
    }

    private function fail(string $message): never
    {
        throw ValidationException::withMessages([
            'subscription' => $message,
        ]);
    }
}
