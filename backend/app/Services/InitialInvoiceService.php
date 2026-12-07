<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Invoice;
use App\Models\Subscription;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class InitialInvoiceService
{
    public function __construct(
        private InvoiceService $invoiceService
    ) {
    }


    /**
     * Prepare an initial invoice calculation.
     */
    public function prepare(
        Subscription $subscription
    ): array {

        $this->ensureEligible($subscription);

        return $this->invoiceService->preview(
            $subscription,
            true
        );
    }


    /**
     * Generate and permanently store an initial invoice.
     */
    public function generate(
        int $subscriptionId,
        string $dueDate,
        int $userId,
        ?string $ipAddress = null
    ): Invoice {

        return DB::transaction(function () use (
            $subscriptionId,
            $dueDate,
            $userId,
            $ipAddress
        ) {

            // Lock subscription to prevent duplicate generation.

            $subscription = Subscription::query()
                ->whereKey($subscriptionId)
                ->lockForUpdate()
                ->firstOrFail();


            // Lock the associated customer record.

            $customer = $subscription->customer()
                ->lockForUpdate()
                ->first();

            $subscription->setRelation(
                'customer',
                $customer
            );


            // Validate eligibility and calculate charges.

            $calculation = $this->prepare(
                $subscription
            );


            // Calculate the initial billing period.

            $periodStart = CarbonImmutable::parse(
                $subscription->start_date
            )->startOfDay();

            $periodEnd = $periodStart
                ->addMonthsNoOverflow(
                    $calculation['billing_months']
                )
                ->subDay();

            $issueDate = now()->toDateString();

            if ($dueDate < $issueDate) {
                throw ValidationException::withMessages([
                    'due_date' =>
                        'The due date cannot precede the issue date.',
                ]);
            }


            // Protect the DECIMAL(12,2) database columns.

            foreach (['subtotal', 'total'] as $field) {

                $wholePart = explode(
                    '.',
                    $calculation[$field]
                )[0];

                if (strlen($wholePart) > 10) {

                    throw ValidationException::withMessages([
                        'subscription_id' =>
                            'The invoice amount exceeds the supported limit.',
                    ]);
                }
            }


            // Create the permanent invoice record.

            $invoice = Invoice::create([

                'invoice_number' =>
                    'INV-' . (string) Str::ulid(),

                'subscription_id' =>
                    $subscription->id,

                'billing_period_start' =>
                    $periodStart->toDateString(),

                'billing_period_end' =>
                    $periodEnd->toDateString(),

                'issue_date' => $issueDate,

                'due_date' => $dueDate,

                'subtotal' =>
                    $calculation['subtotal'],

                'discount_amount' =>
                    $calculation['discount'],

                'total_amount' =>
                    $calculation['total'],

                'currency' =>
                    $calculation['currency'],

                'status' => 'issued',

                'notes' =>
                    'Initial subscription invoice.',
            ]);


            // Convert calculated items to database format.

            $items = [];

            foreach ($calculation['items'] as $item) {

                $itemType = match ($item['type']) {
                    'recurring' => 'subscription',
                    'installation' => 'installation',
                };

                $items[] = [

                    'item_type' => $itemType,

                    'description' =>
                        $item['description'],

                    'quantity' =>
                        $item['quantity'],

                    'unit_price' =>
                        $item['unit_price'],

                    'amount' =>
                        $item['amount'],
                ];
            }


            // Store invoice line items.

            $invoice->items()->createMany($items);


            // Generate the financial audit record.

            AuditLog::create([

                'user_id' => $userId,

                'action' => 'invoice.generated',

                'entity_type' => 'Invoice',

                'entity_id' => $invoice->id,

                'old_values' => null,

                'new_values' => [

                    'invoice_number' =>
                        $invoice->invoice_number,

                    'subscription_id' =>
                        $subscription->id,

                    'total_amount' =>
                        $invoice->total_amount,

                    'currency' =>
                        $invoice->currency,

                    'status' => $invoice->status,
                ],

                'ip_address' => $ipAddress,

                'description' =>
                    'Initial invoice generated: ' .
                    $invoice->invoice_number,
            ]);


            // Return invoice with its line items.

            return $invoice->load('items');

        }, 3);
    }


    /**
     * Check initial invoice eligibility.
     */
    private function ensureEligible(
        Subscription $subscription
    ): void {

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


        // Prevent a second initial invoice.

        if ($subscription->invoices()->exists()) {

            throw ValidationException::withMessages([
                'subscription_id' =>
                    'This subscription already has an invoice.',
            ]);
        }


        // Validate the associated customer.

        $customer = $subscription->customer;

        if (
            !$customer ||
            $customer->trashed() ||
            $customer->status !== 'active'
        ) {

            throw ValidationException::withMessages([
                'subscription_id' =>
                    'The associated customer is unavailable.',
            ]);
        }
    }
}