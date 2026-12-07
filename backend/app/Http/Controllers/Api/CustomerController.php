<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCustomerRequest;
use App\Http\Requests\UpdateCustomerRequest;
use App\Models\AuditLog;
use App\Models\Customer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CustomerController extends Controller
{
    // List, search and filter customers.

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => 'nullable|string|max:150',
            'status' => 'nullable|in:active,inactive,suspended',
            'page' => 'sometimes|integer|min:1',
            'per_page' => 'sometimes|integer|min:1|max:100',
        ]);

        $query = Customer::query()
            ->withCount('subscriptions');

        $search = trim($validated['search'] ?? '');

        if ($search !== '') {

            $query->where(function ($subQuery) use ($search) {

                $subQuery
                    ->where('full_name', 'like', "%{$search}%")
                    ->orWhere('customer_code', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('area', 'like', "%{$search}%")
                    ->orWhere('city', 'like', "%{$search}%");

            });
        }

        if (!empty($validated['status'])) {
            $query->where(
                'status',
                $validated['status']
            );
        }

        $customers = $query
            ->orderByDesc('id')
            ->paginate($validated['per_page'] ?? 15)
            ->withQueryString();

        // Global statistics, independent of filters.

        $counts = Customer::query()
            ->selectRaw('status, COUNT(*) AS total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $summary = [
            'total' => (int) $counts->sum(),
            'active' => (int) ($counts['active'] ?? 0),
            'inactive' => (int) ($counts['inactive'] ?? 0),
            'suspended' => (int) ($counts['suspended'] ?? 0),
        ];

        return response()->json([
            ...$customers->toArray(),
            'summary' => $summary,
        ]);
    }

    // Register a new customer.
    public function store(
        StoreCustomerRequest $request
    ): JsonResponse {

        $customer = DB::transaction(function () use ($request) {

            $data = $request->validated();

            $data['customer_code'] =
                'CUST-' . strtoupper(Str::random(20));

            $data['status'] =
                $data['status'] ?? 'active';

            $customer = Customer::create($data);

            $this->writeAudit(
                $request,
                'customer.created',
                $customer,
                null,
                [
                    'customer_code' => $customer->customer_code,
                    'status' => $customer->status,
                ]
            );

            return $customer;
        });

        return response()->json([
            'message' => 'Customer created successfully.',
            'data' => $customer->loadCount('subscriptions'),
        ], 201);
    }

    // Retrieve an individual customer.

    public function show(Customer $customer): JsonResponse
    {
        return response()->json([
            'data' => $customer->loadCount('subscriptions'),
        ]);
    }

    // Update an existing customer.

    public function update(
        UpdateCustomerRequest $request,
        Customer $customer
    ): JsonResponse {

        $updated = DB::transaction(
            function () use ($request, $customer) {

                $record = Customer::query()
                    ->whereKey($customer->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $oldStatus = $record->status;

                $record->fill(
                    $request->validated()
                );

                $changedFields = array_keys(
                    $record->getDirty()
                );

                if ($record->isDirty()) {

                    $record->save();

                    $this->writeAudit(
                        $request,
                        'customer.updated',
                        $record,
                        [
                            'status' => $oldStatus,
                        ],
                        [
                            'status' => $record->status,
                            'changed_fields' => $changedFields,
                        ]
                    );
                }

                return $record;
            }
        );

        return response()->json([
            'message' => 'Customer updated successfully.',
            'data' => $updated->loadCount('subscriptions'),
        ]);
    }

    // Archive a customer using soft deletion.

    public function destroy(
        Request $request,
        Customer $customer
    ): JsonResponse {

        DB::transaction(function () use ($request, $customer) {

            $record = Customer::query()
                ->whereKey($customer->id)
                ->lockForUpdate()
                ->firstOrFail();

            $hasOpenSubscriptions = $record
                ->subscriptions()
                ->whereIn('status', [
                    'pending',
                    'active',
                    'suspended',
                ])
                ->exists();

            if ($hasOpenSubscriptions) {
                abort(
                    409,
                    'Customer has existing open subscriptions.'
                );
            }

            $this->writeAudit(
                $request,
                'customer.archived',
                $record,
                [
                    'customer_code' => $record->customer_code,
                    'status' => $record->status,
                ],
                [
                    'archived' => true,
                ]
            );

            $record->delete();

        });

        return response()->json([
            'message' => 'Customer archived successfully.',
        ]);
    }

    // Create an audit trail for customer operations.

    private function writeAudit(
        Request $request,
        string $action,
        Customer $customer,
        ?array $oldValues,
        ?array $newValues
    ): void {

        AuditLog::create([
            'user_id' => $request->user()->id,
            'action' => $action,
            'entity_type' => 'Customer',
            'entity_id' => $customer->id,
            'old_values' => $oldValues,
            'new_values' => $newValues,
            'ip_address' => $request->ip(),
            'description' => $action . ' — ' .
                $customer->customer_code,
        ]);
    }
}
