<?php

namespace App\Console\Commands;

use App\Models\Subscription;
use App\Services\RecurringBillingService;
use App\Services\RecurringInvoiceService;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Throwable;

class GenerateRecurringInvoices extends Command
{
    protected $signature = 'netops:billing
        {--as-of= : Simulate billing on a YYYY-MM-DD date}
        {--subscription= : Process a specific subscription ID}
        {--commit : Permanently generate eligible invoices}
        {--all : Process all eligible subscriptions}';

    protected $description =
        'Inspect or generate recurring subscription invoices';

    public function handle(
        RecurringBillingService $billingService,
        RecurringInvoiceService $invoiceService
    ): int {
        $commit = (bool) $this->option('commit');
        $subscriptionId = $this->option('subscription');
        $today = now('Asia/Dhaka')->toDateString();
        $date = $this->option('as-of') ?: $today;

        $validator = Validator::make([
            'date' => $date,
            'subscription_id' => $subscriptionId,
        ], [
            'date' => 'required|date_format:Y-m-d',
            'subscription_id' => 'nullable|integer|min:1|exists:subscriptions,id',
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        if ($commit && $this->option('as-of') !== null) {
            $this->error('--as-of is available only in dry-run mode.');
            return self::FAILURE;
        }

        $all = (bool) $this->option('all');

        if ($all && $subscriptionId) {
            $this->error(
                'Use either --all or --subscription, not both.'
            );

            return self::FAILURE;
        }

        if ($commit && !$subscriptionId && !$all) {
            $this->error(
                'Permanent billing requires --subscription=ID or --all.'
            );

            return self::FAILURE;
        }

        if (
            $commit &&
            $all &&
            !config('netops.billing.automatic_enabled', false)
        ) {
            $this->error(
                'Automatic billing is disabled in configuration.'
            );

            return self::FAILURE;
        }

        $asOf = CarbonImmutable::parse($date, 'Asia/Dhaka')->startOfDay();

        $this->newLine();

        $this->info('========================================');
        $this->info('       NETOPS ERP BILLING ENGINE');
        $this->info('========================================');

        $this->line('Billing date: ' . $date);

        if ($commit) {
            $this->warn('Mode: COMMIT - Database writes enabled');
        } else {
            $this->warn('Mode: DRY RUN - No database writes');
        }

        $query = Subscription::query()
            ->with('customer');

        if ($subscriptionId) {
            $query->whereKey($subscriptionId);
        }

        $inspected = 0;
        $eligible = 0;
        $generated = 0;
        $skipped = 0;
        $failed = 0;

        $query->chunkById(
            100,
            function ($subscriptions) use (
                $billingService,
                $invoiceService,
                $asOf,
                $commit,
                &$inspected,
                &$eligible,
                &$generated,
                &$skipped,
                &$failed
            ) {
                $rows = [];

                foreach ($subscriptions as $subscription) {
                    $inspected++;

                    try {
                        $result = $commit
                            ? $invoiceService->generate($subscription->id)
                            : $billingService->inspect($subscription, $asOf);

                        if ($result['eligible']) {
                            $eligible++;

                            if ($result['generated'] ?? false) {
                                $generated++;
                            }
                        } else {
                            $skipped++;
                        }

                        $rows[] = [
                            $subscription->id,
                            $subscription->subscription_code,
                            $result['billing_period_start'] ?? '-',
                            $result['billing_period_end'] ?? '-',
                            $result['total_amount'] ?? '-',
                            ($result['generated'] ?? false)
                                ? 'GENERATED'
                                : (
                                    $result['eligible']
                                        ? 'READY'
                                        : 'SKIPPED'
                                ),
                            $result['reason'],
                        ];

                        if ($result['generated'] ?? false) {
                            $this->info(
                                'Created invoice: ' .
                                $result['invoice_number']
                            );
                        }
                    } catch (Throwable $exception) {
                        $failed++;
                        report($exception);

                        $this->error(
                            'Billing failed for subscription ' .
                            $subscription->id
                        );
                        $this->error(
                            $exception->getMessage()
                        );
                    }
                }

                if (!empty($rows)) {
                    $this->table([
                        'ID',
                        'Subscription',
                        'Period Start',
                        'Period End',
                        'Amount',
                        'Result',
                        'Reason',
                    ], $rows);
                }
            }
        );

        $this->newLine();
        $this->info('Subscriptions inspected: ' . $inspected);
        $this->info('Eligible: ' . $eligible);
        $this->info('Invoices generated: ' . $generated);
        $this->warn('Skipped: ' . $skipped);
        $this->line('Failed: ' . $failed);
        $this->newLine();

        if (!$commit) {
            $this->warn('Dry run completed. No invoices were created.');
        }

        return $failed > 0
            ? self::FAILURE
            : self::SUCCESS;
    }
}
