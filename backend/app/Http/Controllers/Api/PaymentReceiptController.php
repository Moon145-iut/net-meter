<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

class PaymentReceiptController extends Controller
{
    public function __invoke(Payment $payment): JsonResponse
    {
        if ($payment->status !== 'completed') {
            throw ValidationException::withMessages([
                'payment' =>
                    'Only completed payments have valid receipts.',
            ]);
        }

        $payment->load([
            'invoice.subscription.customer',
            'invoice.subscription.internetPlan',
            'receiver:id,name',
        ]);

        $invoice = $payment->invoice;
        $subscription = $invoice->subscription;
        $customer = $subscription->customer;

        return response()->json([
            'data' => [
                'id' => $payment->id,
                'payment_number' => $payment->payment_number,
                'amount' => $payment->amount,
                'currency' => $payment->currency,
                'payment_method' => $payment->payment_method,
                'transaction_reference' => $payment->transaction_reference,
                'status' => $payment->status,
                'paid_at' => $payment->paid_at?->toIso8601String(),
                'received_by' => $payment->receiver?->name,
                'notes' => $payment->notes,
                'invoice' => [
                    'id' => $invoice->id,
                    'invoice_number' => $invoice->invoice_number,
                    'total_amount' => $invoice->total_amount,
                    'currency' => $invoice->currency,
                ],
                'customer' => [
                    'name' => $customer?->full_name,
                    'customer_code' => $customer?->customer_code,
                ],
                'subscription' => [
                    'subscription_code' => $subscription->subscription_code,
                    'internet_plan' => $subscription->internetPlan?->name,
                ],
            ],
        ]);
    }
}
