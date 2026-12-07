<?php

namespace App\Services;

use App\Models\Subscription;
use Illuminate\Validation\ValidationException;

class InvoiceService
{
    private const BILLING_MONTHS = [
        'monthly' => 1,
        'quarterly' => 3,
        'yearly' => 12,
    ];

    /**
     * Calculate an invoice preview.
     */
    public function preview(
        Subscription $subscription,
        bool $includeInstallation = false
    ): array {

        if (!in_array(
            $subscription->status,
            ['pending', 'active'],
            true
        )) {
            throw ValidationException::withMessages([
                'subscription_id' =>
                    'This subscription is not eligible for billing.',
            ]);
        }

        $months = self::BILLING_MONTHS[
            $subscription->billing_cycle
        ] ?? null;

        if ($months === null) {
            throw ValidationException::withMessages([
                'billing_cycle' =>
                    'Invalid billing cycle.',
            ]);
        }

        // Convert decimal amounts into integer minor units.

        $monthlyFee = $this->toMinorUnits(
            $subscription->agreed_monthly_fee
        );

        $installationFee = $includeInstallation
            ? $this->toMinorUnits(
                $subscription->installation_fee
            )
            : 0;

        $recurringAmount = $monthlyFee * $months;

        $subtotal = $recurringAmount + $installationFee;

        $discount = 0;
        $tax = 0;

        $total = $subtotal - $discount + $tax;

        // Prepare invoice line items.

        $items = [
            [
                'type' => 'recurring',

                'description' =>
                    'Internet subscription - ' .
                    $subscription->billing_cycle,

                'quantity' => $months,

                'unit_price' =>
                    $this->toDecimal($monthlyFee),

                'amount' =>
                    $this->toDecimal($recurringAmount),
            ],
        ];

        if ($installationFee > 0) {

            $items[] = [
                'type' => 'installation',

                'description' =>
                    'One-time installation charge',

                'quantity' => 1,

                'unit_price' =>
                    $this->toDecimal($installationFee),

                'amount' =>
                    $this->toDecimal($installationFee),
            ];
        }

        return [
            'subscription_id' => $subscription->id,

            'subscription_code' =>
                $subscription->subscription_code,

            'customer_id' => $subscription->customer_id,

            'currency' => $subscription->currency,

            'billing_cycle' =>
                $subscription->billing_cycle,

            'billing_months' => $months,

            'monthly_fee' =>
                $this->toDecimal($monthlyFee),

            'recurring_amount' =>
                $this->toDecimal($recurringAmount),

            'installation_fee' =>
                $this->toDecimal($installationFee),

            'subtotal' =>
                $this->toDecimal($subtotal),

            'discount' =>
                $this->toDecimal($discount),

            'tax' =>
                $this->toDecimal($tax),

            'total' =>
                $this->toDecimal($total),

            'items' => $items,
        ];
    }

    /**
     * Convert a decimal amount into integer minor units.
     *
     * Example: 1200.50 becomes 120050.
     */
    private function toMinorUnits(
        string|int $amount
    ): int {

        $value = (string) $amount;

        if (!preg_match(
            '/^\d{1,10}(?:\.\d{1,2})?$/D',
            $value
        )) {
            throw ValidationException::withMessages([
                'amount' => 'Invalid monetary amount.',
            ]);
        }

        $parts = explode('.', $value, 2);

        $whole = (int) $parts[0];

        $fraction = str_pad(
            $parts[1] ?? '',
            2,
            '0'
        );

        return ($whole * 100) + (int) $fraction;
    }

    /**
     * Convert integer minor units into a decimal string.
     *
     * Example: 120050 becomes "1200.50".
     */
    private function toDecimal(int $amount): string
    {
        return sprintf(
            '%d.%02d',
            intdiv($amount, 100),
            $amount % 100
        );
    }
}