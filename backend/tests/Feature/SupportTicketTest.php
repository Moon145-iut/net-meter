<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Permission;
use App\Models\Role;
use App\Models\SupportTicket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SupportTicketTest extends TestCase
{
    use RefreshDatabase;

    private User $manager;
    private User $supportAgent;
    private User $viewer;
    private User $unauthorized;
    private Customer $customer;
    private int $userSequence = 0;

    protected function setUp(): void
    {
        parent::setUp();

        $view = Permission::create([
            'name' => 'View tickets',
            'slug' => 'tickets.view',
            'module' => 'tickets',
        ]);
        $manage = Permission::create([
            'name' => 'Manage tickets',
            'slug' => 'tickets.manage',
            'module' => 'tickets',
        ]);

        $managerRole = $this->createRole(
            'ticket_manager',
            [$view, $manage]
        );
        $supportRole = $this->createRole(
            'ticket_support',
            [$manage]
        );
        $viewerRole = $this->createRole(
            'ticket_viewer',
            [$view]
        );

        $this->manager = $this->createUser();
        $this->manager->roles()->attach($managerRole);

        $this->supportAgent = $this->createUser();
        $this->supportAgent->roles()->attach($supportRole);

        $this->viewer = $this->createUser();
        $this->viewer->roles()->attach($viewerRole);

        $this->unauthorized = $this->createUser();

        $this->customer = Customer::create([
            'customer_code' => 'CUS-TICKET-1',
            'full_name' => 'Ticket Test Customer',
            'phone' => '01700000000',
            'address' => 'Test address',
            'status' => 'active',
        ]);
    }

    public function test_view_only_users_can_read_but_cannot_create_tickets(): void
    {
        $this->actingAs($this->viewer);

        $this->getJson('/api/tickets')
            ->assertOk()
            ->assertJsonPath('can_manage', false);

        $this->postJson('/api/tickets', $this->ticketData())
            ->assertForbidden();
    }

    public function test_ticket_creation_rejects_an_unauthorized_assignee(): void
    {
        $this->actingAs($this->manager);

        $this->postJson('/api/tickets', $this->ticketData([
            'assigned_to' => $this->unauthorized->id,
        ]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('assigned_to');

        $this->assertDatabaseCount('support_tickets', 0);
    }

    public function test_ticket_workflow_preserves_resolution_history_and_locks_closed_tickets(): void
    {
        $this->actingAs($this->manager);

        $unassigned = SupportTicket::create([
            ...$this->ticketData(),
            'ticket_code' => 'TKT-UNASSIGNED',
            'created_by' => $this->manager->id,
            'status' => 'open',
        ]);

        $this->postJson(
            "/api/tickets/{$unassigned->id}/transition",
            ['status' => 'in_progress']
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('assigned_to');

        $created = $this->postJson('/api/tickets', $this->ticketData([
            'assigned_to' => $this->supportAgent->id,
        ]))
            ->assertCreated()
            ->assertJsonPath('data.status', 'open')
            ->assertJsonPath(
                'data.assignee.id',
                $this->supportAgent->id
            );

        $ticketId = $created->json('data.id');

        $this->postJson(
            "/api/tickets/{$ticketId}/transition",
            ['status' => 'closed']
        )->assertUnprocessable();

        $this->postJson(
            "/api/tickets/{$ticketId}/transition",
            ['status' => 'in_progress']
        )
            ->assertOk()
            ->assertJsonPath('data.status', 'in_progress');

        $this->postJson(
            "/api/tickets/{$ticketId}/transition",
            ['status' => 'resolved']
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('resolution');

        $this->postJson(
            "/api/tickets/{$ticketId}/notes",
            ['message' => 'Connection diagnostics completed.']
        )->assertCreated();

        $this->postJson(
            "/api/tickets/{$ticketId}/transition",
            [
                'status' => 'resolved',
                'resolution' => 'Replaced a faulty connector.',
            ]
        )
            ->assertOk()
            ->assertJsonPath('data.status', 'resolved');

        $this->postJson(
            "/api/tickets/{$ticketId}/transition",
            ['status' => 'in_progress']
        )
            ->assertOk()
            ->assertJsonPath('data.status', 'in_progress')
            ->assertJsonPath('data.resolution', null);

        $this->assertDatabaseHas('support_ticket_notes', [
            'support_ticket_id' => $ticketId,
            'message' => 'Resolution: Replaced a faulty connector.',
        ]);

        $this->postJson(
            "/api/tickets/{$ticketId}/transition",
            [
                'status' => 'resolved',
                'resolution' => 'Replaced the connector and verified service.',
            ]
        )->assertOk();

        $this->postJson(
            "/api/tickets/{$ticketId}/transition",
            ['status' => 'closed']
        )
            ->assertOk()
            ->assertJsonPath('data.status', 'closed');

        $this->patchJson(
            "/api/tickets/{$ticketId}",
            ['priority' => 'urgent']
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->postJson(
            "/api/tickets/{$ticketId}/notes",
            ['message' => 'Attempted post-closure note.']
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->assertDatabaseHas('support_tickets', [
            'id' => $ticketId,
            'status' => 'closed',
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'entity_type' => 'SupportTicket',
            'entity_id' => $ticketId,
            'action' => 'ticket.closed',
        ]);
    }

    private function createRole(
        string $slug,
        array $permissions
    ): Role {
        $role = Role::create([
            'name' => ucwords(str_replace('_', ' ', $slug)),
            'slug' => $slug,
        ]);
        $role->permissions()->sync(
            array_map(
                fn (Permission $permission) => $permission->id,
                $permissions
            )
        );

        return $role;
    }

    private function ticketData(array $overrides = []): array
    {
        return array_merge([
            'customer_id' => $this->customer->id,
            'subject' => 'Intermittent connection',
            'description' => 'Customer reports intermittent connectivity.',
            'category' => 'connectivity',
            'priority' => 'high',
        ], $overrides);
    }

    private function createUser(): User
    {
        $this->userSequence++;

        return User::create([
            'name' => 'Ticket Test User',
            'email' => "ticket-user-{$this->userSequence}@example.test",
            'password' => Hash::make('password'),
        ]);
    }
}
