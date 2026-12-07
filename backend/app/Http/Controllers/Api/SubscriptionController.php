<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSubscriptionRequest;
use App\Http\Requests\UpdateSubscriptionRequest;
use App\Models\AuditLog;
use App\Models\Customer;
use App\Models\InternetPlan;
use App\Models\Subscription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class SubscriptionController extends Controller
{
    private const RELATIONSHIPS = [
        'customer:id,customer_code,full_name,phone,status',
        'internetPlan:id,code,name,download_mbps,upload_mbps,monthly_fee,currency',
    ];

    // List subscriptions.

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => 'nullable|string|max:150',

            'status' =>
                'nullable|in:pending,active,suspended,cancelled,expired',

            'provisioning_status' =>
                'nullable|in:pending,provisioned,failed,deprovisioned',

            'customer_id' => 'sometimes|integer|min:1',

            'page' => 'sometimes|integer|min:1',

            'per_page' => 'sometimes|integer|min:1|max:100',
        ]);

        $query = Subscription::query()
            ->with(self::RELATIONSHIPS)
            ->withCount('invoices');

        $search = trim($validated['search'] ?? '');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {

                $q->where(
                    'subscription_code',
                    'like',
                    "%{$search}%"
                )->orWhere(
                    'radius_username',
                    'like',
                    "%{$search}%"
                )->orWhereHas(
                    'customer',
                    function ($customerQuery) use ($search) {

                        $customerQuery
                            ->where('full_name', 'like', "%{$search}%")
                            ->orWhere('customer_code', 'like', "%{$search}%")
                            ->orWhere('phone', 'like', "%{$search}%");
                    }
                );
            });
        }

        foreach ([
            'status',
            'provisioning_status',
            'customer_id',
        ] as $field) {

            if (isset($validated[$field])) {
                $query->where($field, $validated[$field]);
            }
        }

        $subscriptions = $query
            ->orderByDesc('id')
            ->paginate($validated['per_page'] ?? 15)
            ->withQueryString();

        $counts = Subscription::query()
            ->selectRaw('status, COUNT(*) AS total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return response()->json([
            ...$subscriptions->toArray(),

            'summary' => [
                'total' => (int) $counts->sum(),
                'pending' => (int) ($counts['pending'] ?? 0),
                'active' => (int) ($counts['active'] ?? 0),
                'suspended' => (int) ($counts['suspended'] ?? 0),
                'cancelled' => (int) ($counts['cancelled'] ?? 0),
                'expired' => (int) ($counts['expired'] ?? 0),
            ],
        ]);
    }


    // Create subscription.

    public function store(
        StoreSubscriptionRequest $request
    ): JsonResponse {

        $subscription = DB::transaction(function () use ($request) {

            $data = $request->validated();

            $customer = Customer::query()
                ->whereKey($data['customer_id'])
                ->lockForUpdate()
                ->first();

            if (!$customer || $customer->status !== 'active') {

                throw ValidationException::withMessages([
                    'customer_id' =>
                        'The selected customer is unavailable.',
                ]);
            }

            $plan = InternetPlan::query()
                ->whereKey($data['internet_plan_id'])
                ->lockForUpdate()
                ->first();

            if (!$plan || !$plan->is_active) {

                throw ValidationException::withMessages([
                    'internet_plan_id' =>
                        'The selected internet plan is unavailable.',
                ]);
            }

            $subscription = Subscription::create([

                'subscription_code' =>
                    'SUB-' . strtoupper(Str::random(20)),

                'customer_id' => $customer->id,

                'internet_plan_id' => $plan->id,

                'radius_username' =>
                    'netops_' . strtolower(Str::random(24)),

                'radius_group' => $plan->radius_group,

                'agreed_monthly_fee' => $plan->monthly_fee,

                'installation_fee' => $plan->installation_fee,

                'currency' => $plan->currency,

                'billing_cycle' => $data['billing_cycle'],

                'start_date' => $data['start_date'],

                'activation_date' => null,

                'next_billing_date' => null,

                'end_date' => null,

                'status' => 'pending',

                'provisioning_status' => 'pending',

                'service_address' =>
                    $data['service_address'] ?? $customer->address,

                'notes' => $data['notes'] ?? null,
            ]);

            $this->writeAudit(
                $request,
                'subscription.created',
                $subscription,
                null,
                [
                    'customer_id' => $customer->id,
                    'internet_plan_id' => $plan->id,
                    'agreed_monthly_fee' => $plan->monthly_fee,
                    'status' => 'pending',
                ]
            );

            return $subscription;
        });

        return response()->json([
            'message' => 'Subscription created successfully.',

            'data' => $subscription
                ->load(self::RELATIONSHIPS)
                ->loadCount('invoices'),

        ], 201);
    }


    // View subscription details.

    public function show(
        Subscription $subscription
    ): JsonResponse {

        return response()->json([
            'data' => $subscription
                ->load(self::RELATIONSHIPS)
                ->loadCount('invoices'),
        ]);
    }


    // Update pending subscription.

    public function update(
        UpdateSubscriptionRequest $request,
        Subscription $subscription
    ): JsonResponse {

        $record = DB::transaction(
            function () use ($request, $subscription) {

                $record = Subscription::query()
                    ->whereKey($subscription->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $this->ensureEditable($record);

                $record->fill($request->validated());

                if ($record->isDirty()) {

                    $changedFields = array_keys(
                        $record->getDirty()
                    );

                    $record->save();

                    $this->writeAudit(
                        $request,
                        'subscription.updated',
                        $record,
                        null,
                        [
                            'changed_fields' => $changedFields,
                        ]
                    );
                }

                return $record;
            }
        );

        return response()->json([
            'message' => 'Subscription updated successfully.',

            'data' => $record
                ->load(self::RELATIONSHIPS)
                ->loadCount('invoices'),
        ]);
    }


    // Cancel pending subscription.

    public function cancel(
        Request $request,
        Subscription $subscription
    ): JsonResponse {

        $record = DB::transaction(
            function () use ($request, $subscription) {

                $record = Subscription::query()
                    ->whereKey($subscription->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($record->status === 'cancelled') {
                    return $record;
                }

                $this->ensureEditable($record);

                $oldValues = [
                    'status' => $record->status,
                    'provisioning_status' =>
                        $record->provisioning_status,
                    'end_date' =>
                        $record->end_date?->toDateString(),
                ];

                $today = now('Asia/Dhaka')->toDateString();

                $record->status = 'cancelled';
                $record->provisioning_status = 'deprovisioned';
                $record->next_billing_date = null;

                if (
                    $record->start_date->toDateString() <= $today
                    && (
                        !$record->end_date
                        || $record->end_date->toDateString() > $today
                    )
                ) {
                    $record->end_date = $today;
                }

                Subscription::trustedLifecycleWrite(
                    fn () => $record->saveOrFail()
                );

                $this->writeAudit(
                    $request,
                    'subscription.cancelled',
                    $record,
                    $oldValues,
                    [
                        'status' => $record->status,
                        'provisioning_status' =>
                            $record->provisioning_status,
                        'end_date' =>
                            $record->end_date?->toDateString(),
                        'financial_records_preserved' => true,
                    ]
                );

                return $record;
            }
        );

        return response()->json([
            'message' => 'Subscription cancelled successfully.',

            'data' => $record
                ->load(self::RELATIONSHIPS)
                ->loadCount('invoices'),
        ]);
    }


    // Protect provisioned subscriptions and billing records.

    private function ensureEditable(
        Subscription $subscription
    ): void {

        if (
            $subscription->status !== 'pending'
            || $subscription->provisioning_status !== 'pending'
        ) {
            abort(
                409,
                'Only pending, unprovisioned subscriptions can be modified.'
            );
        }

        if ($subscription->invoices()->exists()) {
            abort(
                409,
                'This subscription already has billing records.'
            );
        }
    }


    // Automatic audit logging.

    private function writeAudit(
        Request $request,
        string $action,
        Subscription $subscription,
        ?array $oldValues,
        ?array $newValues
    ): void {

        AuditLog::create([
            'user_id' => $request->user()->id,

            'action' => $action,

            'entity_type' => 'Subscription',

            'entity_id' => $subscription->id,

            'old_values' => $oldValues,

            'new_values' => $newValues,

            'ip_address' => $request->ip(),

            'description' =>
                $action . ' — ' . $subscription->subscription_code,
        ]);
    }
}