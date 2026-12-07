<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Subscription;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class SubscriptionActivationService
{
    /**
     * Inspect activation eligibility without modifying records.
     */
    public function inspect(int $subscriptionId): array
    {
        $subscription = Subscription::query()
            ->findOrFail($subscriptionId);

        return $this->evaluate($subscription);
    }

    /**
     * Evaluate subscription activation requirements.
     */
    private function evaluate(
        Subscription $subscription,
        bool $lock = false
    ): array {

        $today = now('Asia/Dhaka')->toDateString();

        $result = [
            'subscription_id' => $subscription->id,
            'subscription_code' => $subscription->subscription_code,
            'status' => $subscription->status,
            'provisioning_status' => $subscription->provisioning_status,
            'radius_username' => $subscription->radius_username,
            'radius_group' => $subscription->radius_group,
            'currency' => $subscription->currency,

            'invoice_id' => null,
            'invoice_total' => null,
            'paid_amount' => null,
            'outstanding_amount' => null,
            'next_billing_date' => null,

            'eligible' => false,
            'ready_for_provisioning' => false,
            'ready_for_activation' => false,
            'reason' => null,
        ];

        // Subscription must be pending.

        if ($subscription->status !== 'pending') {
            return $this->reject(
                $result,
                'Only pending subscriptions can be activated.'
            );
        }

        // Validate the associated customer.

        $customer = $subscription->customer()
            ->when($lock, fn ($query) => $query->lockForUpdate())
            ->first();

        if (
            !$customer ||
            $customer->trashed() ||
            $customer->status !== 'active'
        ) {
            return $this->reject(
                $result,
                'Customer is unavailable or inactive.'
            );
        }

        // Verify internet plan.

        if (!$subscription->internetPlan()->exists()) {
            return $this->reject(
                $result,
                'Associated internet plan does not exist.'
            );
        }

        // Verify RADIUS account configuration.

        if (
            blank($subscription->radius_username) ||
            blank($subscription->radius_group)
        ) {
            return $this->reject(
                $result,
                'RADIUS username or group is missing.'
            );
        }

        // Prevent activation before the agreed start date.

        if (
            !$subscription->start_date ||
            $subscription->start_date->toDateString() > $today
        ) {
            return $this->reject(
                $result,
                'Subscription start date has not arrived.'
            );
        }

        if (
            $subscription->end_date &&
            $subscription->end_date->toDateString() < $today
        ) {
            return $this->reject(
                $result,
                'Subscription has passed its end date.'
            );
        }

        // Retrieve initial invoice.

        $invoices = $subscription->invoices()
            ->orderBy('billing_period_start')
            ->when($lock, fn ($query) => $query->lockForUpdate())
            ->get();

        if ($invoices->isEmpty()) {
            return $this->reject(
                $result,
                'Initial invoice has not been generated.'
            );
        }

        if ($invoices->count() !== 1) {
            return $this->reject(
                $result,
                'Multiple invoices require billing reconciliation.'
            );
        }

        $invoice = $invoices->first();

        $result['invoice_id'] = $invoice->id;
        $result['invoice_total'] = $invoice->total_amount;

        // Invoice must be issued.

        if ($invoice->status !== 'issued') {
            return $this->reject(
                $result,
                'Initial invoice has not been issued.'
            );
        }

        if ($invoice->currency !== $subscription->currency) {
            return $this->reject(
                $result,
                'Invoice currency does not match subscription.'
            );
        }

        // Calculate completed payments using integer minor units.

        $payments = $invoice->completedPayments()
            ->when($lock, fn ($query) => $query->lockForUpdate())
            ->get(['amount', 'currency']);

        $total = $this->toMinorUnits(
            $invoice->total_amount
        );

        $paid = 0;

        foreach ($payments as $payment) {
            if ($payment->currency !== $invoice->currency) {
                return $this->reject(
                    $result,
                    'Payment currency mismatch detected.'
                );
            }

            $paid += $this->toMinorUnits(
                $payment->amount
            );
        }

        $outstanding = max(0, $total - $paid);

        $result['paid_amount'] =
            $this->toDecimal($paid);

        $result['outstanding_amount'] =
            $this->toDecimal($outstanding);

        // Require complete settlement.

        if ($outstanding > 0) {
            return $this->reject(
                $result,
                'Initial invoice has an outstanding balance.'
            );
        }

        if ($paid > $total) {
            return $this->reject(
                $result,
                'Invoice overpayment requires reconciliation.'
            );
        }

        // Validate initial billing period.

        $periodStart = $invoice->billing_period_start
            ->toDateString();

        $periodEnd = $invoice->billing_period_end
            ->toDateString();

        if (
            $periodStart !==
                $subscription->start_date->toDateString() ||
            $periodStart > $today ||
            $periodEnd < $today
        ) {
            return $this->reject(
                $result,
                'Initial billing period requires reconciliation.'
            );
        }

        // Determine the correct next billing date.

        $nextBillingDate = CarbonImmutable::parse(
            $periodEnd,
            'Asia/Dhaka'
        )->addDay()->toDateString();

        $result['next_billing_date'] =
            $nextBillingDate;

        if (
            $subscription->next_billing_date &&
            $subscription->next_billing_date->toDateString()
                !== $nextBillingDate
        ) {
            return $this->reject(
                $result,
                'Next billing date conflicts with invoice history.'
            );
        }

        // Determine provisioning readiness.

        if (!in_array(
            $subscription->provisioning_status,
            ['pending', 'failed', 'provisioned'],
            true
        )) {
            return $this->reject(
                $result,
                'Invalid provisioning state for initial activation.'
            );
        }

        $provisioned =
            $subscription->provisioning_status === 'provisioned';

        return array_merge($result, [
            'eligible' => true,
            'ready_for_provisioning' => !$provisioned,
            'ready_for_activation' => $provisioned,
            'reason' => $provisioned
                ? 'Ready for final activation.'
                : 'Ready for RADIUS provisioning.',
        ]);
    }

    /**
     * Internal finalization method.
     *
     * Call only after successful RADIUS provisioning
     * has been verified by the provisioning service.
     */
    public function finalize(
        int $subscriptionId,
        int $userId
    ): Subscription {

        return DB::transaction(function () use (
            $subscriptionId,
            $userId
        ) {
            $subscription = Subscription::query()
                ->whereKey($subscriptionId)
                ->lockForUpdate()
                ->firstOrFail();

            $result = $this->evaluate(
                $subscription,
                true
            );

            if (!$result['ready_for_activation']) {
                throw ValidationException::withMessages([
                    'subscription' => $result['reason'],
                ]);
            }

            $oldValues = [
                'status' => $subscription->status,
                'activation_date' =>
                    $subscription->activation_date
                        ?->toDateString(),
                'next_billing_date' =>
                    $subscription->next_billing_date
                        ?->toDateString(),
            ];

            $subscription->status = 'active';
            $subscription->activation_date =
                now('Asia/Dhaka')->toDateString();
            $subscription->next_billing_date =
                $result['next_billing_date'];

            $saved = Subscription::trustedLifecycleWrite(
                fn () => $subscription->save()
            );

            if (!$saved) {
                throw new RuntimeException(
                    'Unable to activate subscription.'
                );
            }

            AuditLog::create([
                'user_id' => $userId,
                'action' => 'subscription.activated',
                'entity_type' => 'Subscription',
                'entity_id' => $subscription->id,
                'old_values' => $oldValues,
                'new_values' => [
                    'status' => 'active',
                    'provisioning_status' =>
                        $subscription->provisioning_status,
                    'activation_date' =>
                        $subscription->activation_date
                            ->toDateString(),
                    'next_billing_date' =>
                        $result['next_billing_date'],
                ],
                'description' =>
                    'Subscription activated after verified provisioning.',
            ]);

            return $subscription->refresh();
        }, 3);
    }

    private function reject(
        array $result,
        string $reason
    ): array {
        $result['reason'] = $reason;
        return $result;
    }

    private function toMinorUnits(string $amount): int
    {
        if (!preg_match(
            '/^\d{1,10}(?:\.\d{1,2})?$/D',
            $amount
        )) {
            throw ValidationException::withMessages([
                'amount' => 'Invalid monetary amount.',
            ]);
        }

        $parts = explode('.', $amount, 2);

        return ((int) $parts[0] * 100)
            + (int) str_pad(
                $parts[1] ?? '',
                2,
                '0'
            );
    }

    private function toDecimal(int $amount): string
    {
        return sprintf(
            '%d.%02d',
            intdiv($amount, 100),
            $amount % 100
        );
    }
}
