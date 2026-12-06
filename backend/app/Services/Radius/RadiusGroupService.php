<?php

namespace App\Services\Radius;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Collection;

class RadiusGroupService
{
    public function getGroups(): Collection
    {
        $connection = DB::connection('radius');

        // Retrieve supported network policy attributes.
        $policies = $connection
            ->table('radgroupreply')
            ->select(
                'groupname',
                'attribute',
                'op',
                'value'
            )
            ->whereIn('attribute', [
                'Mikrotik-Rate-Limit',
                'Session-Timeout',
                'Acct-Interim-Interval',
            ])
            ->orderBy('groupname')
            ->orderBy('id')
            ->get()
            ->groupBy('groupname');

        // Count unique subscribers in each group.
        $subscriberCounts = $connection
            ->table('radusergroup')
            ->select('groupname')
            ->selectRaw(
                'COUNT(DISTINCT username) AS subscriber_count'
            )
            ->groupBy('groupname')
            ->pluck('subscriber_count', 'groupname');

        // Build a structured API response.
        return $policies
            ->map(function ($attributes, $groupName)
                use ($subscriberCounts) {

                $rateLimit = $attributes
                    ->firstWhere(
                        'attribute',
                        'Mikrotik-Rate-Limit'
                    )?->value;

                $sessionTimeout = $attributes
                    ->firstWhere(
                        'attribute',
                        'Session-Timeout'
                    )?->value;

                $accountingInterval = $attributes
                    ->firstWhere(
                        'attribute',
                        'Acct-Interim-Interval'
                    )?->value;

                return [
                    'group_name' => $groupName,

                    'display_name' => ucwords(
                        strtolower(
                            str_replace(
                                'NETOPS_',
                                '',
                                $groupName
                            )
                        )
                    ),

                    'rate_limit' => $rateLimit,

                    'session_timeout_seconds' =>
                        $sessionTimeout !== null
                            ? (int) $sessionTimeout
                            : null,

                    'accounting_interval_seconds' =>
                        $accountingInterval !== null
                            ? (int) $accountingInterval
                            : null,

                    'subscriber_count' => (int)
                        $subscriberCounts->get(
                            $groupName,
                            0
                        ),

                    'attributes' => $attributes
                        ->map(fn ($attribute) => [
                            'attribute' => $attribute->attribute,
                            'operator' => $attribute->op,
                            'value' => $attribute->value,
                        ])
                        ->values()
                        ->all(),
                ];
            })
            ->values();
    }
}