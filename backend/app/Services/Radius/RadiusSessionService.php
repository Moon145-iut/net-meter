<?php

namespace App\Services\Radius;

use Illuminate\Support\Facades\DB;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

class RadiusSessionService
{
    public function getSessions(
        ?string $username = null,
        ?string $status = null,
        int $perPage = 15
    ): LengthAwarePaginator {

        $query = DB::connection('radius')
            ->table('radacct')
            ->select([
                'radacctid',
                'username',
                'acctsessionid',
                'nasipaddress',
                'framedipaddress',
                'acctstarttime',
                'acctupdatetime',
                'acctstoptime',
                'acctsessiontime',
                'acctinputoctets',
                'acctoutputoctets',
                'acctterminatecause',
            ]);

        // Filter by subscriber username.
        if ($username !== null && $username !== '') {
            $query->where('username', $username);
        }

        // Filter by recorded session status.
        if ($status === 'active') {
            $query->whereNull('acctstoptime');
        }

        if ($status === 'completed') {
            $query->whereNotNull('acctstoptime');
        }

        // Retrieve paginated session records.
        $sessions = $query
            ->orderByDesc('acctstarttime')
            ->orderByDesc('radacctid')
            ->paginate($perPage);

        // Transform database records.
        $sessions->getCollection()->transform(
            function ($session) {

                $uploadBytes = (int)
                    ($session->acctinputoctets ?? 0);

                $downloadBytes = (int)
                    ($session->acctoutputoctets ?? 0);

                $duration = (int)
                    ($session->acctsessiontime ?? 0);

                return [
                    'id' => (int) $session->radacctid,

                    'username' => $session->username,

                    'session_id' => $session->acctsessionid,

                    'nas_ip_address' =>
                        $session->nasipaddress,

                    'ip_address' =>
                        $session->framedipaddress,

                    'started_at' =>
                        $session->acctstarttime,

                    'updated_at' =>
                        $session->acctupdatetime,

                    'stopped_at' =>
                        $session->acctstoptime,

                    'duration_seconds' => $duration,

                    'upload_bytes' => $uploadBytes,

                    'download_bytes' => $downloadBytes,

                    'total_bytes' =>
                        $uploadBytes + $downloadBytes,

                    'upload_mb' => round(
                        $uploadBytes / 1000000,
                        2
                    ),

                    'download_mb' => round(
                        $downloadBytes / 1000000,
                        2
                    ),

                    'total_mb' => round(
                        ($uploadBytes + $downloadBytes)
                        / 1000000,
                        2
                    ),

                    'status' =>
                        $session->acctstoptime === null
                            ? 'active'
                            : 'completed',

                    'termination_reason' =>
                        $session->acctterminatecause,
                ];
            }
        );

        return $sessions->withQueryString();
    }

    public function getStatistics(): array
    {
        $statistics = DB::connection('radius')
            ->table('radacct')
            ->selectRaw('
                COUNT(*) AS total_sessions,

                COUNT(
                    CASE
                        WHEN acctstoptime IS NULL
                        THEN 1
                    END
                ) AS active_sessions,

                COUNT(
                    CASE
                        WHEN acctstoptime IS NOT NULL
                        THEN 1
                    END
                ) AS completed_sessions,

                COUNT(DISTINCT username)
                    AS unique_subscribers,

                COALESCE(
                    SUM(acctinputoctets), 0
                ) AS upload_bytes,

                COALESCE(
                    SUM(acctoutputoctets), 0
                ) AS download_bytes,

                COALESCE(
                    SUM(acctsessiontime), 0
                ) AS total_duration_seconds
            ')
            ->first();

        $uploadBytes = (int)
            $statistics->upload_bytes;

        $downloadBytes = (int)
            $statistics->download_bytes;

        $totalBytes = $uploadBytes + $downloadBytes;

        return [
            'total_sessions' =>
                (int) $statistics->total_sessions,

            'active_sessions' =>
                (int) $statistics->active_sessions,

            'completed_sessions' =>
                (int) $statistics->completed_sessions,

            'unique_subscribers' =>
                (int) $statistics->unique_subscribers,

            'upload_bytes' => $uploadBytes,

            'download_bytes' => $downloadBytes,

            'total_bytes' => $totalBytes,

            'upload_mb' => round(
                $uploadBytes / 1000000,
                2
            ),

            'download_mb' => round(
                $downloadBytes / 1000000,
                2
            ),

            'total_mb' => round(
                $totalBytes / 1000000,
                2
            ),

            'upload_gb' => round(
                $uploadBytes / 1000000000,
                3
            ),

            'download_gb' => round(
                $downloadBytes / 1000000000,
                3
            ),

            'total_gb' => round(
                $totalBytes / 1000000000,
                3
            ),

            'total_duration_seconds' =>
                (int) $statistics->total_duration_seconds,
        ];
    }
}