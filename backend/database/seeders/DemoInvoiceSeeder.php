<?php

namespace Database\Seeders;

use App\Models\Invoice;
use App\Models\Subscription;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DemoInvoiceSeeder extends Seeder
{
    private function toMinorUnits(string $amount): int
    {
        [$whole, $fraction] = array_pad(
            explode('.', $amount, 2),
            2,
            '0'
        );

        return ((int) $whole * 100)
            + (int) str_pad($fraction, 2, '0');
    }

    private function toDecimal(int $amount): string
    {
        return sprintf(
            '%d.%02d',
            intdiv($amount, 100),
            $amount % 100
        );
    }

    public function run(): void
    {
        DB::transaction(function () {

            $subscription = Subscription::where(
                'subscription_code',
                'SUB-000001'
            )->firstOrFail();

            $periodStart = $subscription
                ->start_date
                ->copy();

            $periodEnd = $periodStart
                ->copy()
                ->addMonthNoOverflow();

            $monthlyFee = $this->toMinorUnits(
                (string) $subscription->agreed_monthly_fee
            );

            $installationFee = $this->toMinorUnits(
                (string) $subscription->installation_fee
            );

            $subtotal = $monthlyFee + $installationFee;

            $invoice = Invoice::firstOrCreate(
                [
                    'subscription_id' => $subscription->id,

                    'billing_period_start' =>
                        $periodStart->toDateString(),
                ],
                [
                    'invoice_number' => 'INV-DEMO-000001',

                    'billing_period_end' =>
                        $periodEnd->toDateString(),

                    'subtotal' =>
                        $this->toDecimal($subtotal),

                    'discount_amount' => '0.00',

                    'total_amount' =>
                        $this->toDecimal($subtotal),

                    'currency' => $subscription->currency,

                    'status' => 'draft',

                    'notes' => 'Initial demonstration invoice.',
                ]
            );

            // Do not modify an existing invoice.
            if (!$invoice->wasRecentlyCreated) {
                return;
            }

            $invoice->items()->create([
                'item_type' => 'subscription',

                'description' =>
                    'Monthly internet subscription',

                'quantity' => 1,

                'unit_price' =>
                    $this->toDecimal($monthlyFee),

                'amount' =>
                    $this->toDecimal($monthlyFee),
            ]);

            if ($installationFee > 0) {

                $invoice->items()->create([
                    'item_type' => 'installation',

                    'description' =>
                        'One-time installation charge',

                    'quantity' => 1,

                    'unit_price' =>
                        $this->toDecimal($installationFee),

                    'amount' =>
                        $this->toDecimal($installationFee),
                ]);
            }

        });
    }
}