<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SubscriptionLifecycleRequest;
use App\Models\Subscription;
use App\Services\RadiusLifecycleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SubscriptionLifecycleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => 'nullable|string|max:100',
            'page' => 'sometimes|integer|min:1',
        ]);

        $query = Subscription::query()
            ->select([
                'id',
                'subscription_code',
                'customer_id',
                'radius_username',
                'radius_group',
                'status',
                'provisioning_status',
                'activation_date',
                'next_billing_date',
                'end_date',
            ])
            ->with('customer:id,full_name');

        $search = trim($validated['search'] ?? '');

        if ($search !== '') {
            $query->where(function ($builder) use ($search) {
                $builder->where(
                    'subscription_code',
                    'like',
                    "%{$search}%"
                )->orWhere(
                    'radius_username',
                    'like',
                    "%{$search}%"
                )->orWhereHas(
                    'customer',
                    fn ($customer) => $customer->where(
                        'full_name',
                        'like',
                        "%{$search}%"
                    )
                );
            });
        }

        $records = $query
            ->orderByDesc('id')
            ->paginate(15);

        return response()->json([
            ...$records->toArray(),
            'lifecycle_enabled' => (bool) config(
                'netops.radius.lifecycle_enabled',
                false
            ),
        ]);
    }

    public function execute(
        SubscriptionLifecycleRequest $request,
        Subscription $subscription,
        RadiusLifecycleService $service
    ): JsonResponse {
        $data = $request->validated();

        $result = $service->execute(
            subscriptionId: $subscription->id,
            action: $data['action'],
            userId: $request->user()->id,
            password: $data['password'] ?? null,
            reason: $data['reason'] ?? null,
            ipAddress: $request->ip()
        );

        return response()->json([
            'message' =>
                'Subscription lifecycle operation completed successfully.',
            'data' => $result,
        ]);
    }
}
