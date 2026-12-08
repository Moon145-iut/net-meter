<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Services\RevenueGuardSnapshotService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class RevenueGuardPersistenceTest extends TestCase
{
    use RefreshDatabase;

    private User $administrator;
    private User $viewer;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'revenueguard.enabled' => true,
            'revenueguard.token' => str_repeat('t', 32),
            'revenueguard.url' => 'http://revenueguard.test',
        ]);

        $view = Permission::create([
            'name' => 'View RevenueGuard',
            'slug' => 'revenueguard.view',
            'module' => 'revenueguard',
        ]);
        $manage = Permission::create([
            'name' => 'Manage RevenueGuard',
            'slug' => 'revenueguard.manage',
            'module' => 'revenueguard',
        ]);

        $adminRole = Role::create([
            'name' => 'RevenueGuard Administrator',
            'slug' => 'revenueguard_administrator',
        ]);
        $adminRole->permissions()->sync([$view->id, $manage->id]);

        $viewerRole = Role::create([
            'name' => 'RevenueGuard Viewer',
            'slug' => 'revenueguard_viewer',
        ]);
        $viewerRole->permissions()->sync([$view->id]);

        $this->administrator = $this->createUser(
            'revenueguard-admin@example.test',
            $adminRole
        );
        $this->viewer = $this->createUser(
            'revenueguard-viewer@example.test',
            $viewerRole
        );
    }

    public function test_view_permission_allows_history_but_not_management(): void
    {
        $this->getJson('/api/revenueguard/history')
            ->assertUnauthorized();

        $this->actingAs($this->viewer)
            ->getJson('/api/revenueguard/history')
            ->assertOk()
            ->assertJsonPath('can_manage', false)
            ->assertJsonPath('summary.total_scans', 0);

        $this->getJson('/api/revenueguard/findings')
            ->assertOk();

        $this->postJson('/api/revenueguard/scan')
            ->assertForbidden();

        $this->patchJson('/api/revenueguard/findings/1', [
            'status' => 'acknowledged',
            'note' => 'Review started.',
        ])->assertForbidden();
    }

    public function test_scan_persists_finding_report_and_audit_event(): void
    {
        $this->prepareScan();

        $response = $this->actingAs($this->administrator)
            ->postJson('/api/revenueguard/scan')
            ->assertOk()
            ->assertJsonPath('data.scan_id', 1)
            ->assertJsonPath('data.findings.0.status_at_scan', 'open')
            ->assertJsonPath('data.findings.0.occurrence_count', 1);

        $findingId = $response->json('data.findings.0.finding_id');

        $this->assertDatabaseCount('revenueguard_scans', 1);
        $this->assertDatabaseHas('revenueguard_findings', [
            'id' => $findingId,
            'code' => 'RG-006',
            'entity_type' => 'Invoice',
            'entity_id' => '42',
            'status' => 'open',
            'occurrence_count' => 1,
            'first_scan_id' => 1,
            'last_scan_id' => 1,
            'amount' => '700.00',
            'currency' => 'BDT',
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'revenueguard.scan_completed',
            'entity_type' => 'RevenueGuardScan',
            'entity_id' => 1,
        ]);

        $this->getJson('/api/revenueguard/history/1')
            ->assertOk()
            ->assertJsonPath('data.scan_id', 1)
            ->assertJsonPath('data.findings.0.finding_id', $findingId);

        Http::assertSent(fn ($request) =>
            $request->hasHeader(
                'X-RevenueGuard-Token',
                str_repeat('t', 32)
            )
        );
    }

    public function test_repeated_finding_keeps_identity_and_increments_occurrences(): void
    {
        $this->prepareScan(2);

        $first = $this->actingAs($this->administrator)
            ->postJson('/api/revenueguard/scan')
            ->assertOk();

        $second = $this->postJson('/api/revenueguard/scan')
            ->assertOk()
            ->assertJsonPath('data.findings.0.occurrence_count', 2);

        $firstId = $first->json('data.findings.0.finding_id');
        $secondId = $second->json('data.findings.0.finding_id');

        $this->assertSame($firstId, $secondId);
        $this->assertDatabaseCount('revenueguard_findings', 1);
        $this->assertDatabaseHas('revenueguard_findings', [
            'id' => $firstId,
            'occurrence_count' => 2,
            'first_scan_id' => 1,
            'last_scan_id' => 2,
            'status' => 'open',
        ]);
    }

    public function test_resolved_finding_reopens_on_recurrence_without_changing_old_report(): void
    {
        $this->prepareScan(2);

        $first = $this->actingAs($this->administrator)
            ->postJson('/api/revenueguard/scan')
            ->assertOk();
        $findingId = $first->json('data.findings.0.finding_id');

        $this->patchJson(
            "/api/revenueguard/findings/{$findingId}",
            [
                'status' => 'acknowledged',
                'note' => '',
            ]
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('note');

        $this->patchJson(
            "/api/revenueguard/findings/{$findingId}",
            [
                'status' => 'resolved',
                'note' => 'Resolution cannot skip acknowledgement.',
            ]
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->patchJson(
            "/api/revenueguard/findings/{$findingId}",
            [
                'status' => 'acknowledged',
                'note' => 'Reviewed and investigating.',
            ]
        )
            ->assertOk()
            ->assertJsonPath('data.status', 'acknowledged');

        $this->patchJson(
            "/api/revenueguard/findings/{$findingId}",
            [
                'status' => 'resolved',
                'note' => 'Corrective action completed.',
            ]
        )
            ->assertOk()
            ->assertJsonPath('data.status', 'resolved');

        $second = $this->postJson('/api/revenueguard/scan')
            ->assertOk()
            ->assertJsonPath('data.reopened_findings', 1)
            ->assertJsonPath('data.findings.0.status_at_scan', 'open')
            ->assertJsonPath('data.findings.0.occurrence_count', 2);

        $this->assertDatabaseHas('revenueguard_findings', [
            'id' => $findingId,
            'status' => 'open',
            'occurrence_count' => 2,
            'first_scan_id' => 1,
            'last_scan_id' => 2,
            'resolved_at' => null,
            'reviewed_by' => null,
            'review_note' => null,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'revenueguard.finding_reopened',
            'entity_type' => 'RevenueGuardFinding',
            'entity_id' => $findingId,
        ]);

        $this->getJson('/api/revenueguard/history/1')
            ->assertOk()
            ->assertJsonPath('data.findings.0.status_at_scan', 'open')
            ->assertJsonPath('data.findings.0.occurrence_count', 1);

        $this->assertSame(2, $second->json('data.scan_id'));
    }

    public function test_invalid_python_result_does_not_create_scan_history(): void
    {
        $this->mock(RevenueGuardSnapshotService::class)
            ->shouldReceive('build')
            ->once()
            ->andReturn([]);
        Http::fake(fn () => Http::response([
            'summary' => [],
            'findings' => [],
        ], 200));

        $this->actingAs($this->administrator)
            ->postJson('/api/revenueguard/scan')
            ->assertStatus(502);

        $this->assertDatabaseCount('revenueguard_scans', 0);
        $this->assertDatabaseCount('revenueguard_findings', 0);
        $this->assertDatabaseCount('audit_logs', 0);
    }

    public function test_concurrent_revenueguard_operation_returns_conflict(): void
    {
        $lock = Cache::store('file')
            ->lock('netops-revenueguard-operation', 300);
        $this->assertTrue($lock->get());

        try {
            $this->actingAs($this->administrator)
                ->postJson('/api/revenueguard/scan')
                ->assertConflict();
        } finally {
            $lock->release();
        }

        $this->assertDatabaseCount('revenueguard_scans', 0);
    }

    private function prepareScan(int $calls = 1): void
    {
        $this->mock(RevenueGuardSnapshotService::class)
            ->shouldReceive('build')
            ->times($calls)
            ->andReturn(array_fill(0, $calls, [
                'as_of' => '2026-12-08',
                'subscriptions' => [],
                'invoices' => [],
                'payments' => [],
                'radius_checks' => [],
                'radius_groups' => [],
                'radius_replies' => [],
                'inventory_assets' => [],
            ]));

        Http::fake(fn () => Http::response($this->scanResult(), 200));
    }

    private function scanResult(): array
    {
        return [
            'as_of' => '2026-12-08',
            'engine_version' => '1.0.0',
            'scanned_at' => '2026-12-08T00:00:00+00:00',
            'summary' => [
                'total_findings' => 1,
                'critical' => 0,
                'high' => 1,
                'medium' => 0,
                'low' => 0,
                'risk_points' => 5,
                'overdue_by_currency' => [
                    'BDT' => '700.00',
                ],
                'subscriptions_scanned' => 0,
                'invoices_scanned' => 1,
                'payments_scanned' => 1,
                'radius_accounts_scanned' => 0,
                'assets_scanned' => 0,
            ],
            'findings_by_rule' => [
                'RG-006' => 1,
            ],
            'findings' => [[
                'code' => 'RG-006',
                'severity' => 'high',
                'title' => 'Overdue invoice balance',
                'entity_type' => 'Invoice',
                'entity_id' => 42,
                'evidence' => 'Payment due date: 2026-11-30',
                'recommendation' => 'Review payment status.',
                'amount' => '700.00',
                'currency' => 'BDT',
            ]],
        ];
    }

    private function createUser(string $email, Role $role): User
    {
        $user = User::create([
            'name' => 'RevenueGuard Test User',
            'email' => $email,
            'password' => Hash::make('test-password'),
        ]);
        $user->roles()->attach($role);

        return $user;
    }
}
