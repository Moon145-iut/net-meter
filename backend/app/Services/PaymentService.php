<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Invoice;
use App\Models\Payment;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PaymentService
{
    /**
     * Preview a payment without saving it.
     */
    public function preview(
        int $invoiceId,
        string $amount
    ): array {

        $invoice = Invoice::query()
            ->findOrFail($invoiceId);

        $payments = $invoice->completedPayments()
            ->get(['amount', 'currency']);

        return $this->calculate(
            $invoice,
            $payments,
            $amount
        );
    }

    /**
     * Permanently record a verified customer payment.
     */
    public function record(
        array $data,
        int $userId,
        ?string $ipAddress = null,
        ?string $userAgent = null
    ): array {

        return DB::transaction(function () use (
            $data,
            $userId,
            $ipAddress,
            $userAgent
        ) {

            // Lock invoice before calculating balances.

            $invoice = Invoice::query()
                ->whereKey($data['invoice_id'])
                ->lockForUpdate()
                ->firstOrFail();

            $method = $data['payment_method'];

            $reference = trim(
                $data['transaction_reference']
            );

            // Reject duplicate transaction references.

            $duplicate = Payment::query()
                ->where('payment_method', $method)
                ->where('transaction_reference', $reference)
                ->exists();

            if ($duplicate) {

                throw ValidationException::withMessages([
                    'transaction_reference' =>
                        'This payment reference has already been recorded.',
                ]);
            }

            // Retrieve the latest completed payments.

            $payments = $invoice->completedPayments()
                ->lockForUpdate()
                ->get(['amount', 'currency']);

            // Recalculate inside the transaction.

            $calculation = $this->calculate(
                $invoice,
                $payments,
                (string) $data['amount']
            );

            // Permanently store the payment.

            try {

                $payment = Payment::create([

                    'payment_number' =>
                        'PAY-' . (string) Str::ulid(),

                    'invoice_id' => $invoice->id,

                    'amount' =>
                        $calculation['payment_amount'],

                    'currency' => $invoice->currency,

                    'payment_method' => $method,

                    'transaction_reference' =>
                        $reference,

                    'status' => 'completed',

                    'paid_at' => now(),

                    'received_by' => $userId,

                    'notes' => $data['notes'] ?? null,
                ]);

            } catch (UniqueConstraintViolationException $e) {

                // Handle concurrent duplicate submissions.

                if (str_contains(
                    $e->getMessage(),
                    'payments_payment_method_transaction_reference_unique'
                )) {

                    throw ValidationException::withMessages([
                        'transaction_reference' =>
                            'This payment reference has already been recorded.',
                    ]);
                }

                throw $e;
            }

            // Store a financial audit record.

            AuditLog::create([

                'user_id' => $userId,

                'action' => 'payment.recorded',

                'entity_type' => 'Payment',

                'entity_id' => $payment->id,

                'old_values' => [
                    'paid_amount' =>
                        $calculation['previous_paid_amount'],

                    'outstanding_amount' =>
                        $calculation['previous_outstanding'],
                ],

                'new_values' => [

                    'payment_number' =>
                        $payment->payment_number,

                    'invoice_id' =>
                        $invoice->id,

                    'amount' =>
                        $payment->amount,

                    'currency' =>
                        $payment->currency,

                    'payment_method' =>
                        $payment->payment_method,

                    'remaining_balance' =>
                        $calculation['remaining_balance'],
                ],

                'ip_address' => $ipAddress,

                'user_agent' => $userAgent,

                'description' =>
                    'Customer payment recorded: ' .
                    $payment->payment_number,
            ]);

            return [
                'payment' => $payment,
                'balance' => $calculation,
            ];

        }, 3);
    }

    /**
     * Shared calculation for preview and recording.
     */
    private function calculate(
        Invoice $invoice,
        iterable $payments,
        string $amount
    ): array {

        if ($invoice->status !== 'issued') {

            throw ValidationException::withMessages([
                'invoice_id' =>
                    'Only issued invoices can receive payments.',
            ]);
        }

        $total = $this->toMinorUnits(
            $invoice->total_amount
        );

        $paid = 0;

        foreach ($payments as $payment) {

            // Prevent mixing different currencies.

            if ($payment->currency !== $invoice->currency) {

                throw ValidationException::withMessages([
                    'invoice_id' =>
                        'Existing payment currency does not match the invoice.',
                ]);
            }

            $paid += $this->toMinorUnits(
                $payment->amount
            );
        }

        $paymentAmount = $this->toMinorUnits($amount);

        $outstanding = $total - $paid;

        if ($outstanding <= 0) {

            throw ValidationException::withMessages([
                'invoice_id' =>
                    'This invoice has no outstanding balance.',
            ]);
        }

        if ($paymentAmount <= 0) {

            throw ValidationException::withMessages([
                'amount' =>
                    'Payment must be greater than zero.',
            ]);
        }

        if ($paymentAmount > $outstanding) {

            throw ValidationException::withMessages([
                'amount' =>
                    'Payment exceeds the outstanding balance.',
            ]);
        }

        $newPaid = $paid + $paymentAmount;

        $remaining = $outstanding - $paymentAmount;

        return [

            'invoice_id' => $invoice->id,

            'invoice_number' =>
                $invoice->invoice_number,

            'currency' => $invoice->currency,

            'invoice_total' =>
                $this->toDecimal($total),

            'previous_paid_amount' =>
                $this->toDecimal($paid),

            'previous_outstanding' =>
                $this->toDecimal($outstanding),

            'payment_amount' =>
                $this->toDecimal($paymentAmount),

            'new_paid_amount' =>
                $this->toDecimal($newPaid),

            'remaining_balance' =>
                $this->toDecimal($remaining),

            'payment_state' =>
                $remaining === 0
                    ? 'paid'
                    : 'partially_paid',
        ];
    }

    private function toMinorUnits(string $amount): int
    {
        if (!preg_match(
            '/^\d{1,10}(?:\.\d{1,2})?$/D',
            $amount
        )) {

            throw ValidationException::withMessages([
                'amount' =>
                    'Invalid monetary amount.',
            ]);
        }

        $parts = explode('.', $amount, 2);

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
