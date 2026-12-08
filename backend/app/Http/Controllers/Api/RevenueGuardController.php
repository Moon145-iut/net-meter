<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\RevenueGuardHistoryService;
use App\Services\RevenueGuardSnapshotService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use JsonException;
use Throwable;

class RevenueGuardController extends Controller
{
    private const SCAN_COLUMNS = [
        'id',
        'user_id',
        'as_of',
        'engine_version',
        'total_findings',
        'critical',
        'high',
        'medium',
        'low',
        'risk_points',
        'created_at',
    ];

    public function scan(
        Request $request,
        RevenueGuardSnapshotService $snapshotService,
        RevenueGuardHistoryService $historyService
    ): JsonResponse {
        if (
            !config('revenueguard.enabled')
            || strlen((string) config('revenueguard.token')) < 32
        ) {
            return response()->json([
                'message' => 'RevenueGuard is not configured.',
            ], 503);
        }

        $lock = Cache::store('file')
            ->lock('netops-revenueguard-operation', 300);

        if (!$lock->get()) {
            return response()->json([
                'message' => 'Another RevenueGuard operation is running.',
            ], 409);
        }

        try {
            try {
                $snapshot = $snapshotService->build();
            } catch (Throwable $exception) {
                report($exception);

                return response()->json([
                    'message' =>
                        'Unable to prepare the RevenueGuard dataset.',
                ], 503);
            }

            try {
                $response = Http::acceptJson()
                    ->asJson()
                    ->withHeaders([
                        'X-RevenueGuard-Token' =>
                            config('revenueguard.token'),
                    ])
                    ->withoutRedirecting()
                    ->connectTimeout(5)
                    ->timeout(30)
                    ->post(
                        rtrim(config('revenueguard.url'), '/')
                            . '/revenueguard/scan',
                        $snapshot
                    );
            } catch (Throwable $exception) {
                report($exception);

                return response()->json([
                    'message' =>
                        'RevenueGuard analysis service is unavailable.',
                ], 503);
            }

            if (!$response->successful()) {
                return response()->json([
                    'message' =>
                        'RevenueGuard analysis returned an error.',
                ], 502);
            }

            $payload = $response->json();

            if (!is_array($payload)) {
                return response()->json([
                    'message' => 'Invalid RevenueGuard response.',
                ], 502);
            }

            $result = $this->validateResult($payload);

            if ($result === null) {
                return response()->json([
                    'message' =>
                        'RevenueGuard result validation failed.',
                ], 502);
            }

            try {
                $stored = $historyService->store($result, $request);
            } catch (Throwable $exception) {
                report($exception);

                return response()->json([
                    'message' =>
                        'Unable to save RevenueGuard history.',
                ], 503);
            }

            return response()->json([
                'message' => 'RevenueGuard scan completed and saved.',
                'data' => $stored,
            ]);
        } finally {
            $lock->release();
        }
    }

    public function history(Request $request): JsonResponse
    {
        $request->validate([
            'page' => 'sometimes|integer|min:1',
        ]);

        $scans = DB::table('revenueguard_scans')
            ->select(self::SCAN_COLUMNS)
            ->orderByDesc('id')
            ->paginate(10);

        $counts = DB::table('revenueguard_findings')
            ->selectRaw('status, COUNT(*) AS total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return response()->json([
            ...$scans->toArray(),
            'summary' => [
                'total_scans' => $scans->total(),
                'open' => (int) ($counts['open'] ?? 0),
                'acknowledged' =>
                    (int) ($counts['acknowledged'] ?? 0),
                'resolved' => (int) ($counts['resolved'] ?? 0),
            ],
            'latest_scan_id' =>
                DB::table('revenueguard_scans')->max('id'),
            'can_manage' => $request->user()
                ->hasPermission('revenueguard.manage'),
        ]);
    }

    public function showScan(int $scan): JsonResponse
    {
        $record = DB::table('revenueguard_scans')
            ->where('id', $scan)
            ->first();

        abort_unless($record, 404);

        if ($record->result === null) {
            return response()->json([
                'message' => 'Stored scan result is unavailable.',
            ], 500);
        }

        try {
            $result = json_decode(
                $record->result,
                true,
                512,
                JSON_THROW_ON_ERROR
            );
        } catch (JsonException $exception) {
            report($exception);

            return response()->json([
                'message' => 'Stored scan result is invalid.',
            ], 500);
        }

        return response()->json([
            'data' => $result,
        ]);
    }

    public function findings(Request $request): JsonResponse
    {
        $data = $request->validate([
            'search' => 'nullable|string|max:150',
            'status' => [
                'nullable',
                Rule::in([
                    'open',
                    'acknowledged',
                    'resolved',
                ]),
            ],
            'severity' => [
                'nullable',
                Rule::in([
                    'critical',
                    'high',
                    'medium',
                    'low',
                ]),
            ],
            'page' => 'sometimes|integer|min:1',
        ]);

        $query = DB::table('revenueguard_findings');
        $search = trim($data['search'] ?? '');

        if ($search !== '') {
            $query->where(function ($builder) use ($search) {
                foreach ([
                    'code',
                    'title',
                    'entity_type',
                    'entity_id',
                ] as $field) {
                    $builder->orWhere(
                        $field,
                        'like',
                        "%{$search}%"
                    );
                }
            });
        }

        foreach (['status', 'severity'] as $field) {
            if (!empty($data[$field])) {
                $query->where($field, $data[$field]);
            }
        }

        return response()->json(
            $query->orderByRaw("
                CASE severity
                    WHEN 'critical' THEN 1
                    WHEN 'high' THEN 2
                    WHEN 'medium' THEN 3
                    ELSE 4
                END
            ")
                ->orderByDesc('last_seen_at')
                ->orderByDesc('id')
                ->paginate(15)
        );
    }

    public function updateFinding(
        Request $request,
        int $finding,
        RevenueGuardHistoryService $historyService
    ): JsonResponse {
        $data = $request->validate([
            'status' => [
                'required',
                Rule::in([
                    'open',
                    'acknowledged',
                    'resolved',
                ]),
            ],
            'note' => 'required|string|max:2000',
        ]);

        $lock = Cache::store('file')
            ->lock('netops-revenueguard-operation', 300);

        if (!$lock->get()) {
            return response()->json([
                'message' => 'Another RevenueGuard operation is running.',
            ], 409);
        }

        try {
            $record = $historyService->changeStatus(
                $finding,
                $data['status'],
                $data['note'],
                $request
            );

            return response()->json([
                'message' => 'Finding updated successfully.',
                'data' => $record,
            ]);
        } finally {
            $lock->release();
        }
    }

    private function validateResult(array $payload): ?array
    {
        $rules = [
            'as_of' => 'required|date_format:Y-m-d',
            'engine_version' => 'required|string|max:30',
            'scanned_at' => 'required|date',
            'summary' => 'required|array',
            'summary.overdue_by_currency' => 'present|array',
            'summary.overdue_by_currency.*' => [
                'required',
                'string',
                'regex:/^\d{1,16}(\.\d{1,2})?$/D',
            ],
            'findings' => 'present|array|max:150000',
            'findings.*.code' => 'required|string|max:20',
            'findings.*.severity' =>
                'required|in:critical,high,medium,low',
            'findings.*.title' => 'required|string|max:255',
            'findings.*.entity_type' => 'required|string|max:80',
            'findings.*.entity_id' => [
                'required',
                function ($attribute, $value, $fail) {
                    if (
                        (!is_int($value) && !is_string($value))
                        || strlen((string) $value) > 191
                    ) {
                        $fail('Invalid entity identifier.');
                    }
                },
            ],
            'findings.*.evidence' => 'required|string|max:10000',
            'findings.*.recommendation' =>
                'required|string|max:10000',
            'findings.*.amount' => [
                'present',
                'nullable',
                'string',
                'regex:/^\d{1,16}(\.\d{1,2})?$/D',
            ],
            'findings.*.currency' => [
                'present',
                'nullable',
                'string',
                'regex:/^[A-Z]{3}$/D',
            ],
        ];

        $summaryFields = [
            'total_findings',
            'critical',
            'high',
            'medium',
            'low',
            'risk_points',
            'subscriptions_scanned',
            'invoices_scanned',
            'payments_scanned',
            'radius_accounts_scanned',
            'assets_scanned',
        ];

        foreach ($summaryFields as $field) {
            $rules['summary.' . $field] = 'required|integer|min:0';
        }

        $validator = Validator::make($payload, $rules);

        if ($validator->fails()) {
            return null;
        }

        $validated = $validator->validated();
        $summary = [];

        foreach ($summaryFields as $field) {
            $summary[$field] = (int) $validated['summary'][$field];
        }

        $summary['overdue_by_currency'] =
            $validated['summary']['overdue_by_currency'];

        foreach ($summary['overdue_by_currency'] as $currency => $amount) {
            if (!preg_match('/^[A-Z]{3}$/D', (string) $currency)) {
                return null;
            }
        }

        $counts = [
            'critical' => 0,
            'high' => 0,
            'medium' => 0,
            'low' => 0,
        ];
        $byRule = [];
        $findings = [];

        foreach ($validated['findings'] as $item) {
            $finding = array_intersect_key(
                $item,
                array_flip([
                    'code',
                    'severity',
                    'title',
                    'entity_type',
                    'entity_id',
                    'evidence',
                    'recommendation',
                    'amount',
                    'currency',
                ])
            );

            if (
                $finding['amount'] !== null
                && $finding['currency'] === null
            ) {
                return null;
            }

            $counts[$finding['severity']]++;
            $code = $finding['code'];
            $byRule[$code] = ($byRule[$code] ?? 0) + 1;
            $findings[] = $finding;
        }

        if ($summary['total_findings'] !== count($findings)) {
            return null;
        }

        foreach ($counts as $severity => $count) {
            if ($summary[$severity] !== $count) {
                return null;
            }
        }

        return [
            'as_of' => $validated['as_of'],
            'engine_version' => $validated['engine_version'],
            'scanned_at' => $validated['scanned_at'],
            'summary' => $summary,
            'findings_by_rule' => $byRule,
            'findings' => $findings,
        ];
    }
}
