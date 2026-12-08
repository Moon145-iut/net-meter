<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use RuntimeException;

class RevenueGuardSnapshotService
{
    public function build(): array
    {
        return DB::transaction(function () {

            $subscriptions = $this->collect(
                DB::table('subscriptions')->select([
                    'id',
                    'radius_username',
                    'radius_group',
                    'status',
                    'provisioning_status',
                    'next_billing_date',
                    'end_date',
                ])
            );

            $invoices = $this->collect(
                DB::table('invoices')->select([
                    'id',
                    'subscription_id',
                    'status',
                    'currency',
                    'total_amount',
                    'billing_period_start',
                    'billing_period_end',
                    'due_date',
                ])
            );

            $payments = $this->collect(
                DB::table('payments')->select([
                    'id',
                    'invoice_id',
                    'status',
                    'currency',
                    'amount',
                ])
            );

            // Never retrieve or transmit credential values.

            $radiusChecks = $this->collect(
                DB::table('netops_radius.radcheck')
                    ->select('username')
                    ->selectRaw('COUNT(*) AS total_checks')
                    ->selectRaw("
                        SUM(
                            CASE
                                WHEN attribute = 'Cleartext-Password'
                                AND op = ':='
                                AND value <> ''
                                THEN 1
                                ELSE 0
                            END
                        ) AS credential_count
                    ")
                    ->selectRaw("
                        SUM(
                            CASE
                                WHEN attribute = 'Auth-Type'
                                AND op = ':='
                                AND value = 'Reject'
                                THEN 1
                                ELSE 0
                            END
                        ) AS reject_count
                    ")
                    ->groupBy('username')
            );

            $radiusGroups = $this->collect(
                DB::table('netops_radius.radusergroup')
                    ->select([
                        'username',
                        'groupname',
                    ])
            );

            $radiusReplies = $this->collect(
                DB::table('netops_radius.radreply')
                    ->select('username')
                    ->selectRaw('COUNT(*) AS total')
                    ->groupBy('username')
            );

            $assets = $this->collect(
                DB::table('inventory_assets')
                    ->select([
                        'id',
                        'status',
                        'customer_id',
                    ])
            );

            return [
                'as_of' =>
                    now('Asia/Dhaka')->toDateString(),

                'subscriptions' => $subscriptions,
                'invoices' => $invoices,
                'payments' => $payments,
                'radius_checks' => $radiusChecks,
                'radius_groups' => $radiusGroups,
                'radius_replies' => $radiusReplies,
                'inventory_assets' => $assets,
            ];
        });
    }

    private function collect($query): array
    {
        $limit = (int) config(
            'revenueguard.max_records_per_dataset',
            10000
        );

        $records = $query
            ->limit($limit + 1)
            ->get();

        if ($records->count() > $limit) {
            throw new RuntimeException(
                'RevenueGuard dataset limit exceeded.'
            );
        }

        return $records->all();
    }
}