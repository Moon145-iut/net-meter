<?php

namespace Database\Seeders;

use App\Models\Invoice;
use App\Models\Payment;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class DemoPaymentSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {

            $invoice = Invoice::where(
                'invoice_number',
                'INV-DEMO-000001'
            )->lockForUpdate()->firstOrFail();

            // Ensure this is our expected demo invoice.
            if (
                $invoice->total_amount !== '1700.00'
                || $invoice->currency !== 'BDT'
            ) {
                throw new RuntimeException(
                    'Unexpected demonstration invoice amount.'
                );
            }

            // Prevent duplicate demonstration payments.
            if (Payment::where(
                'payment_number',
                'PAY-DEMO-000001'
            )->exists()) {
                return;
            }

            if ($invoice->status === 'void') {
                throw new RuntimeException(
                    'Cannot pay a void invoice.'
                );
            }

            if ($invoice->payments()->exists()) {
                throw new RuntimeException(
                    'Invoice already has payment records.'
                );
            }

            // Issue the synthetic demonstration invoice.
            if ($invoice->status === 'draft') {

                $invoice->update([
                    'status' => 'issued',
                    'issue_date' => now()->toDateString(),
                    'due_date' => now()
                        ->addDays(7)
                        ->toDateString(),
                ]);
            }

            // Record a fictional cash payment.
            $invoice->payments()->create([
                'payment_number' => 'PAY-DEMO-000001',
                'amount' => '1000.00',
                'currency' => $invoice->currency,
                'payment_method' => 'cash',
                'transaction_reference' => null,
                'status' => 'completed',
                'paid_at' => now(),
                'received_by' => null,
                'notes' => 'Synthetic partial payment for portfolio testing.',
            ]);

        });
    }
}