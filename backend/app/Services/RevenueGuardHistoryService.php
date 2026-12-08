<?php

namespace App\Services;

use App\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RevenueGuardHistoryService
{
    public function store(array $result, Request $request): array
    {
        return DB::transaction(function () use ($result, $request) {
            $now = now();
            $summary = $result['summary'];

            $scanId = DB::table('revenueguard_scans')->insertGetId([
                'user_id' => $request->user()->id,
                'as_of' => $result['as_of'],
                'engine_version' => $result['engine_version'],
                'total_findings' => $summary['total_findings'],
                'critical' => $summary['critical'],
                'high' => $summary['high'],
                'medium' => $summary['medium'],
                'low' => $summary['low'],
                'risk_points' => $summary['risk_points'],
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            $storedFindings = [];
            $seen = [];
            $reopened = 0;

            foreach ($result['findings'] as $finding) {
                $fingerprint = hash(
                    'sha256',
                    json_encode([
                        $finding['code'],
                        $finding['entity_type'],
                        (string) $finding['entity_id'],
                    ], JSON_THROW_ON_ERROR)
                );

                if (isset($seen[$fingerprint])) {
                    throw new \RuntimeException(
                        'Duplicate finding in scan result.'
                    );
                }

                $seen[$fingerprint] = true;

                $existing = DB::table('revenueguard_findings')
                    ->where('fingerprint', $fingerprint)
                    ->lockForUpdate()
                    ->first();

                $values = [
                    'severity' => $finding['severity'],
                    'title' => $finding['title'],
                    'evidence' => $finding['evidence'],
                    'recommendation' => $finding['recommendation'],
                    'amount' => $finding['amount'] ?? null,
                    'currency' => $finding['currency'] ?? null,
                    'last_scan_id' => $scanId,
                    'last_seen_at' => $now,
                    'updated_at' => $now,
                ];

                if (!$existing) {
                    $findingId = DB::table('revenueguard_findings')
                        ->insertGetId([
                            ...$values,
                            'fingerprint' => $fingerprint,
                            'code' => $finding['code'],
                            'entity_type' => $finding['entity_type'],
                            'entity_id' => (string) $finding['entity_id'],
                            'status' => 'open',
                            'occurrence_count' => 1,
                            'first_scan_id' => $scanId,
                            'first_seen_at' => $now,
                            'created_at' => $now,
                        ]);

                    $status = 'open';
                    $occurrences = 1;
                } else {
                    $findingId = $existing->id;
                    $occurrences = $existing->occurrence_count + 1;
                    $status = $existing->status;
                    $values['occurrence_count'] = $occurrences;

                    if ($status === 'resolved') {
                        $status = 'open';
                        $values['status'] = 'open';
                        $values['resolved_at'] = null;
                        $values['reviewed_by'] = null;
                        $values['review_note'] = null;
                        $reopened++;

                        $this->audit(
                            $request,
                            'revenueguard.finding_reopened',
                            'RevenueGuardFinding',
                            $findingId,
                            ['status' => 'resolved'],
                            [
                                'status' => 'open',
                                'scan_id' => $scanId,
                                'previous_review_note' =>
                                    $existing->review_note,
                            ]
                        );
                    }

                    DB::table('revenueguard_findings')
                        ->where('id', $findingId)
                        ->update($values);
                }

                $storedFindings[] = [
                    ...$finding,
                    'finding_id' => $findingId,
                    'status_at_scan' => $status,
                    'occurrence_count' => $occurrences,
                ];
            }

            $storedResult = [
                ...$result,
                'scan_id' => $scanId,
                'findings' => $storedFindings,
                'reopened_findings' => $reopened,
            ];

            DB::table('revenueguard_scans')
                ->where('id', $scanId)
                ->update([
                    'result' => json_encode(
                        $storedResult,
                        JSON_THROW_ON_ERROR
                    ),
                    'updated_at' => $now,
                ]);

            $this->audit(
                $request,
                'revenueguard.scan_completed',
                'RevenueGuardScan',
                $scanId,
                null,
                [
                    'total_findings' => $summary['total_findings'],
                    'critical' => $summary['critical'],
                    'reopened_findings' => $reopened,
                ]
            );

            return $storedResult;
        }, 3);
    }

    public function changeStatus(
        int $findingId,
        string $status,
        string $note,
        Request $request
    ): object {
        return DB::transaction(function () use (
            $findingId,
            $status,
            $note,
            $request
        ) {
            $finding = DB::table('revenueguard_findings')
                ->where('id', $findingId)
                ->lockForUpdate()
                ->first();

            abort_unless($finding, 404);

            $allowed = [
                'open' => ['acknowledged'],
                'acknowledged' => ['resolved', 'open'],
                'resolved' => ['open'],
            ];

            if (!in_array($status, $allowed[$finding->status] ?? [], true)) {
                throw ValidationException::withMessages([
                    'status' => 'Invalid finding status transition.',
                ]);
            }

            $now = now();

            DB::table('revenueguard_findings')
                ->where('id', $findingId)
                ->update([
                    'status' => $status,
                    'reviewed_by' => $request->user()->id,
                    'review_note' => $note,
                    'resolved_at' => $status === 'resolved' ? $now : null,
                    'updated_at' => $now,
                ]);

            $this->audit(
                $request,
                'revenueguard.finding_' . $status,
                'RevenueGuardFinding',
                $findingId,
                [
                    'status' => $finding->status,
                    'review_note' => $finding->review_note,
                ],
                [
                    'status' => $status,
                    'review_note' => $note,
                ]
            );

            return DB::table('revenueguard_findings')
                ->where('id', $findingId)
                ->first();
        }, 3);
    }

    private function audit(
        Request $request,
        string $action,
        string $entityType,
        int $entityId,
        ?array $old,
        array $new
    ): void {
        AuditLog::create([
            'user_id' => $request->user()->id,
            'action' => $action,
            'entity_type' => $entityType,
            'entity_id' => $entityId,
            'old_values' => $old,
            'new_values' => $new,
            'ip_address' => $request->ip(),
            'description' => $action,
        ]);
    }
}
