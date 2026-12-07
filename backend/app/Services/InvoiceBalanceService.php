<?php

namespace App\Services;

use App\Models\Invoice;
use InvalidArgumentException;

class InvoiceBalanceService
{
    public function calculate(int $invoiceId): array
    {
        $invoice = Invoice::query()
            ->withSum('completedPayments', 'amount')
            ->findOrFail($invoiceId);

        // Calculate using integer minor units.

        $total = $this->toMinorUnits(
            $invoice->total_amount
        );

        $paid = $this->toMinorUnits(
            $invoice->completed_payments_sum_amount
                ?? '0.00'
        );

        $outstanding = max(0, $total - $paid);

        $overpaid = max(0, $paid - $total);

        $isOverdue = false;

        if ($invoice->status !== 'issued') {

            $paymentState = 'not_applicable';

        } elseif ($paid >= $total) {

            $paymentState = 'paid';

        } elseif ($paid > 0) {

            $paymentState = 'partially_paid';

        } else {

            $paymentState = 'unpaid';

        }

        // Only issued invoices can be overdue.

        if (
            $invoice->status === 'issued'
            && $outstanding > 0
            && $invoice->due_date !== null
            && $invoice->due_date->toDateString()
                < now()->toDateString()
        ) {
            $isOverdue = true;
        }

        return [
            'invoice_id' => $invoice->id,

            'invoice_number' =>
                $invoice->invoice_number,

            'invoice_status' => $invoice->status,

            'currency' => $invoice->currency,

            'total_amount' =>
                $this->toDecimal($total),

            'paid_amount' =>
                $this->toDecimal($paid),

            'outstanding_amount' =>
                $invoice->status === 'issued'
                    ? $this->toDecimal($outstanding)
                    : null,

            'overpaid_amount' =>
                $this->toDecimal($overpaid),

            'payment_state' => $paymentState,

            'is_overdue' => $isOverdue,

            'due_date' =>
                $invoice->due_date?->toDateString(),
        ];
    }

    private function toMinorUnits(
        string|int $amount
    ): int {

        $value = (string) $amount;

        if (!preg_match(
            '/^\d{1,14}(?:\.\d{1,2})?$/D',
            $value
        )) {
            throw new InvalidArgumentException(
                'Invalid monetary amount.'
            );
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

    private function toDecimal(int $amount): string
    {
        return sprintf(
            '%d.%02d',
            intdiv($amount, 100),
            $amount % 100
        );
    }
}
