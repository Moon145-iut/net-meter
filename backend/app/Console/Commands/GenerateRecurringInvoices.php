<?php

namespace App\Console\Commands;

use App\Models\Subscription;
use App\Services\RecurringBillingService;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;

class GenerateRecurringInvoices extends Command
{
    protected $signature = 'netops:billing
        {--as-of= : Simulate billing on a YYYY-MM-DD date}';

    protected $description =
        'Inspect subscriptions eligible for recurring billing';

    public function handle(
        RecurringBillingService $billingService
    ): int {

        $date = $this->option('as-of')
            ?: now('Asia/Dhaka')->toDateString();

        $validator = Validator::make(
            ['date' => $date],
            ['date' => 'required|date_format:Y-m-d']
        );

        if ($validator->fails()) {
            $this->error(
                'Invalid date. Use YYYY-MM-DD.'
            );

            return self::FAILURE;
        }

        $asOf = CarbonImmutable::parse(
            $date,
            'Asia/Dhaka'
        )->startOfDay();

        $this->newLine();

        $this->info('========================================');
        $this->info('       NETOPS ERP BILLING ENGINE');
        $this->info('========================================');

        $this->line('Billing date: ' . $date);
        $this->warn('Mode: DRY RUN - No database writes');

        $this->newLine();

        $rows = [];

        $inspected = 0;
        $eligible = 0;
        $skipped = 0;

        Subscription::query()
            ->with('customer')
            ->chunkById(100, function ($subscriptions) use (
                $billingService,
                $asOf,
                &$rows,
                &$inspected,
                &$eligible,
                &$skipped
            ) {

                foreach ($subscriptions as $subscription) {
                    $inspected++;

                    $result = $billingService->inspect(
                        $subscription,
                        $asOf
                    );

                    if ($result['eligible']) {
                        $eligible++;
                    } else {
                        $skipped++;
                    }

                    $rows[] = [
                        $subscription->id,
                        $subscription->subscription_code,
                        $subscription->status,
                        $result['billing_period_start'] ?? '-',
                        $result['billing_period_end'] ?? '-',
                        $result['total_amount'] ?? '-',
                        $result['eligible'] ? 'READY' : 'SKIPPED',
                        $result['reason'],
                    ];
                }
            });

        $this->table([
            'ID',
            'Subscription',
            'Status',
            'Period Start',
            'Period End',
            'Amount',
            'Result',
            'Reason',
        ], $rows);

        $this->newLine();

        $this->info(
            'Subscriptions inspected: ' . $inspected
        );

        $this->info(
            'Eligible for billing: ' . $eligible
        );

        $this->warn(
            'Subscriptions skipped: ' . $skipped
        );

        $this->newLine();

        $this->info(
            'Billing inspection completed successfully.'
        );

        $this->warn(
            'No invoices were created or modified.'
        );

        return self::SUCCESS;
    }
}
