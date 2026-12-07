<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Subscription;
use App\Services\RecurringBillingService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BillingOverviewController extends Controller
{
    public function __invoke(
        Request $request,
        RecurringBillingService $billingService
    ): JsonResponse {

        $validated = $request->validate([
            'page' => 'sometimes|integer|min:1',
            'per_page' => 'sometimes|integer|min:1|max:100',
        ]);

        $today = CarbonImmutable::now(
            'Asia/Dhaka'
        )->startOfDay();

        $todayString = $today->toDateString();

        // Global billing statistics.

        $summary = [
            'total_subscriptions' =>
                Subscription::count(),
            'active_subscriptions' =>
                Subscription::where(
                    'status',
                    'active'
                )->count(),
            'pending_subscriptions' =>
                Subscription::where(
                    'status',
                    'pending'
                )->count(),
            'billing_date_due' =>
                Subscription::where('status', 'active')
                    ->whereNotNull('next_billing_date')
                    ->whereDate(
                        'next_billing_date',
                        '<=',
                        $todayString
                    )->count(),
            'upcoming_billing' =>
                Subscription::where('status', 'active')
                    ->whereDate(
                        'next_billing_date',
                        '>',
                        $todayString
                    )
                    ->whereDate(
                        'next_billing_date',
                        '<=',
                        $today->addDays(7)->toDateString()
                    )->count(),
            'missing_billing_date' =>
                Subscription::where('status', 'active')
                    ->whereNull('next_billing_date')
                    ->count(),
        ];

        // Retrieve subscriptions.

        $subscriptions = Subscription::query()
            ->with('customer')
            ->orderByDesc('id')
            ->paginate(
                $validated['per_page'] ?? 15
            )
            ->withQueryString();

        // Inspect actual billing eligibility.

        $subscriptions->setCollection(
            $subscriptions->getCollection()->map(
                function ($subscription) use (
                    $billingService,
                    $today
                ) {
                    $inspection = $billingService->inspect(
                        $subscription,
                        $today
                    );

                    return [
                        'id' => $subscription->id,
                        'subscription_code' =>
                            $subscription->subscription_code,
                        'customer_name' =>
                            $subscription->customer?->full_name,
                        'status' =>
                            $subscription->status,
                        'billing_cycle' =>
                            $subscription->billing_cycle,
                        'monthly_fee' =>
                            $subscription->agreed_monthly_fee,
                        'currency' =>
                            $subscription->currency,
                        'next_billing_date' =>
                            $subscription->next_billing_date
                                ?->toDateString(),
                        'eligible' =>
                            $inspection['eligible'],
                        'reason' =>
                            $inspection['reason'],
                        'estimated_invoice' =>
                            $inspection['total_amount'],
                        'billing_period_start' =>
                            $inspection['billing_period_start'],
                        'billing_period_end' =>
                            $inspection['billing_period_end'],
                    ];
                }
            )
        );

        return response()->json([
            ...$subscriptions->toArray(),
            'summary' => $summary,
            'scheduler' => [
                'automatic_enabled' => (bool) config(
                    'netops.billing.automatic_enabled',
                    false
                ),
                'schedule_time' => config(
                    'netops.billing.schedule_time',
                    '02:00'
                ),
                'timezone' => config(
                    'netops.billing.timezone',
                    'Asia/Dhaka'
                ),
            ],
            'inspection_date' => $todayString,
        ]);
    }
}
