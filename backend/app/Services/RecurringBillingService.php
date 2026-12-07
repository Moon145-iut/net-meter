<?php

namespace App\Services;

use App\Models\Subscription;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;

class RecurringBillingService
{
    public function __construct(
        private InvoiceService $invoiceService
    ) {
    }

    public function inspect(
        Subscription $subscription,
        CarbonImmutable $asOf
    ): array {

        $result = [
            'subscription_id' => $subscription->id,
            'subscription_code' => $subscription->subscription_code,
            'status' => $subscription->status,
            'eligible' => false,
            'reason' => null,
            'billing_period_start' => null,
            'billing_period_end' => null,
            'next_billing_date' => null,
            'total_amount' => null,
            'currency' => $subscription->currency,
            'calculation' => null,
        ];

        // Only active subscriptions receive recurring invoices.

        if ($subscription->status !== 'active') {
            return $this->skip(
                $result,
                'Subscription is not active.'
            );
        }

        // Verify customer eligibility.

        $customer = $subscription->customer;

        if (
            !$customer ||
            $customer->trashed() ||
            $customer->status !== 'active'
        ) {
            return $this->skip(
                $result,
                'Customer is unavailable.'
            );
        }

        // Find the latest existing invoice.

        $latestInvoice = $subscription->invoices()
            ->orderByDesc('billing_period_end')
            ->orderByDesc('id')
            ->first();

        if (!$latestInvoice) {
            return $this->skip(
                $result,
                'Initial invoice has not been generated.'
            );
        }

        if ($latestInvoice->status !== 'issued') {
            return $this->skip(
                $result,
                'Latest invoice requires reconciliation.'
            );
        }

        // Derive the next period from the previous invoice.

        $periodStart = CarbonImmutable::parse(
            $latestInvoice->billing_period_end->toDateString(),
            'Asia/Dhaka'
        )->addDay();

        $result['billing_period_start'] =
            $periodStart->toDateString();

        // Verify the subscription billing date.

        if (!$subscription->next_billing_date) {
            return $this->skip(
                $result,
                'Next billing date has not been initialized.'
            );
        }

        if (
            $subscription->next_billing_date->toDateString()
                !== $periodStart->toDateString()
        ) {
            return $this->skip(
                $result,
                'Next billing date does not match invoice history.'
            );
        }

        // Do not bill future periods prematurely.

        if ($periodStart->gt($asOf->startOfDay())) {
            return $this->skip(
                $result,
                'Billing date has not arrived.'
            );
        }

        // Reuse the existing invoice calculation engine.
        // False excludes one-time installation charges.

        try {
            $calculation = $this->invoiceService->preview(
                $subscription,
                false
            );
        } catch (ValidationException $exception) {
            return $this->skip(
                $result,
                $exception->getMessage()
            );
        }

        // Calculate the complete billing period.

        $nextBillingDate = $periodStart
            ->addMonthsNoOverflow(
                $calculation['billing_months']
            );

        $periodEnd = $nextBillingDate->subDay();

        // Avoid charging beyond a subscription's end date.

        if (
            $subscription->end_date &&
            $periodEnd->toDateString() >
                $subscription->end_date->toDateString()
        ) {
            return $this->skip(
                $result,
                'Billing period exceeds subscription end date.'
            );
        }

        // Prevent overlapping billing periods.

        $overlap = $subscription->invoices()
            ->where(
                'billing_period_start',
                '<=',
                $periodEnd->toDateString()
            )
            ->where(
                'billing_period_end',
                '>=',
                $periodStart->toDateString()
            )
            ->exists();

        if ($overlap) {
            return $this->skip(
                $result,
                'An overlapping invoice already exists.'
            );
        }

        // Validate DECIMAL(12,2) storage limits.

        $wholePart = explode(
            '.',
            $calculation['total']
        )[0];

        if (strlen($wholePart) > 10) {
            return $this->skip(
                $result,
                'Invoice total exceeds database limits.'
            );
        }

        return array_merge($result, [
            'eligible' => true,
            'reason' => 'Ready for recurring billing.',

            'billing_period_start' =>
                $periodStart->toDateString(),

            'billing_period_end' =>
                $periodEnd->toDateString(),

            'next_billing_date' =>
                $nextBillingDate->toDateString(),

            'total_amount' =>
                $calculation['total'],

            'calculation' => $calculation,
        ]);
    }

    private function skip(
        array $result,
        string $reason
    ): array {

        $result['reason'] = $reason;

        return $result;
    }
}
