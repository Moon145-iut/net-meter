<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Customer;
use App\Models\SupportTicket;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class SupportTicketController extends Controller
{
    private const RELATIONS = [
        'customer:id,full_name',
        'assignee:id,name',
        'creator:id,name',
    ];

    private const STATUSES = [
        'open',
        'in_progress',
        'resolved',
        'closed',
    ];

    private const PRIORITIES = [
        'low',
        'medium',
        'high',
        'urgent',
    ];

    private const CATEGORIES = [
        'connectivity',
        'speed',
        'billing',
        'installation',
        'equipment',
        'other',
    ];

    public function index(Request $request): JsonResponse
    {
        $data = $request->validate([
            'search' => 'nullable|string|max:150',
            'status' => ['nullable', Rule::in(self::STATUSES)],
            'priority' => ['nullable', Rule::in(self::PRIORITIES)],
            'page' => 'sometimes|integer|min:1',
        ]);

        $query = SupportTicket::query()
            ->with(self::RELATIONS);

        $search = trim($data['search'] ?? '');

        if ($search !== '') {
            $query->where(function ($builder) use ($search) {
                $builder->where(
                    'ticket_code',
                    'like',
                    "%{$search}%"
                )->orWhere(
                    'subject',
                    'like',
                    "%{$search}%"
                )->orWhereHas(
                    'customer',
                    fn ($customer) => $customer->where(
                        'full_name',
                        'like',
                        "%{$search}%"
                    )
                );
            });
        }

        foreach (['status', 'priority'] as $field) {
            if (!empty($data[$field])) {
                $query->where($field, $data[$field]);
            }
        }

        $counts = SupportTicket::query()
            ->selectRaw('status, COUNT(*) AS total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return response()->json([
            ...$query->latest('id')->paginate(15)->toArray(),
            'summary' => [
                'open' => (int) ($counts['open'] ?? 0),
                'in_progress' => (int) ($counts['in_progress'] ?? 0),
                'resolved' => (int) ($counts['resolved'] ?? 0),
                'closed' => (int) ($counts['closed'] ?? 0),
            ],
            'can_manage' => $request->user()
                ->hasPermission('tickets.manage'),
        ]);
    }

    public function options(Request $request): JsonResponse
    {
        $data = $request->validate([
            'search' => 'nullable|string|max:150',
        ]);

        $search = trim($data['search'] ?? '');

        $customers = Customer::query()
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($builder) use ($search) {
                    $builder->where(
                        'full_name',
                        'like',
                        "%{$search}%"
                    )->orWhere(
                        'customer_code',
                        'like',
                        "%{$search}%"
                    );
                });
            })
            ->orderBy('full_name')
            ->limit(50)
            ->get(['id', 'full_name', 'customer_code']);

        $staff = User::query()
            ->whereHas(
                'roles.permissions',
                fn ($query) => $query->where(
                    'permissions.slug',
                    'tickets.manage'
                )
            )
            ->orderBy('name')
            ->get(['id', 'name']);

        return response()->json([
            'customers' => $customers,
            'staff' => $staff,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'customer_id' => [
                'required',
                'integer',
                Rule::exists('customers', 'id')
                    ->whereNull('deleted_at'),
            ],
            'subject' => 'required|string|max:200',
            'description' => 'required|string|max:5000',
            'category' => ['required', Rule::in(self::CATEGORIES)],
            'priority' => ['required', Rule::in(self::PRIORITIES)],
            'assigned_to' => 'nullable|integer|exists:users,id',
        ]);

        $this->validateAssignee($data['assigned_to'] ?? null);

        $ticket = DB::transaction(function () use ($request, $data) {
            $ticket = SupportTicket::create([
                ...$data,
                'ticket_code' => 'TKT-' . strtoupper(Str::random(16)),
                'created_by' => $request->user()->id,
                'status' => 'open',
            ]);

            $this->audit(
                $request,
                $ticket,
                'ticket.created',
                null,
                ['status' => 'open']
            );

            return $ticket;
        });

        return response()->json([
            'message' => 'Support ticket created.',
            'data' => $ticket->load(self::RELATIONS),
        ], 201);
    }

    public function show(SupportTicket $ticket): JsonResponse
    {
        return response()->json([
            'data' => $ticket->load([
                ...self::RELATIONS,
                'notes' => fn ($query) => $query
                    ->with('user:id,name')
                    ->orderBy('id'),
            ]),
        ]);
    }

    public function update(
        Request $request,
        SupportTicket $ticket
    ): JsonResponse {
        $data = $request->validate([
            'assigned_to' => 'sometimes|nullable|integer|exists:users,id',
            'priority' => [
                'sometimes',
                'required',
                Rule::in(self::PRIORITIES),
            ],
        ]);

        if (array_key_exists('assigned_to', $data)) {
            $this->validateAssignee($data['assigned_to']);
        }

        $record = DB::transaction(function () use (
            $ticket,
            $request,
            $data
        ) {
            $record = SupportTicket::query()
                ->lockForUpdate()
                ->findOrFail($ticket->id);

            $this->ensureNotClosed($record);

            $old = $record->only(['assigned_to', 'priority']);
            $record->fill($data);

            if (
                $record->status === 'in_progress'
                && !$record->assigned_to
            ) {
                throw ValidationException::withMessages([
                    'assigned_to' =>
                        'In-progress tickets require an assignee.',
                ]);
            }

            if ($record->isDirty()) {
                $record->saveOrFail();

                $this->audit(
                    $request,
                    $record,
                    'ticket.updated',
                    $old,
                    $record->only(['assigned_to', 'priority'])
                );
            }

            return $record;
        });

        return response()->json([
            'message' => 'Ticket updated.',
            'data' => $record->load(self::RELATIONS),
        ]);
    }

    public function transition(
        Request $request,
        SupportTicket $ticket
    ): JsonResponse {
        $data = $request->validate([
            'status' => ['required', Rule::in(self::STATUSES)],
            'resolution' =>
                'required_if:status,resolved|nullable|string|max:5000',
        ]);

        $record = DB::transaction(function () use (
            $request,
            $ticket,
            $data
        ) {
            $record = SupportTicket::query()
                ->lockForUpdate()
                ->findOrFail($ticket->id);

            $allowed = [
                'open' => ['in_progress'],
                'in_progress' => ['resolved'],
                'resolved' => ['closed', 'in_progress'],
                'closed' => [],
            ];

            $oldStatus = $record->status;
            $newStatus = $data['status'];

            if (!in_array(
                $newStatus,
                $allowed[$oldStatus] ?? [],
                true
            )) {
                throw ValidationException::withMessages([
                    'status' => 'Invalid ticket status transition.',
                ]);
            }

            if ($newStatus === 'in_progress') {
                if (!$record->assigned_to) {
                    throw ValidationException::withMessages([
                        'assigned_to' =>
                            'Assign a support agent before proceeding.',
                    ]);
                }

                $this->validateAssignee($record->assigned_to);
                $record->resolution = null;
                $record->resolved_at = null;
            }

            if ($newStatus === 'resolved') {
                $record->resolution = $data['resolution'];
                $record->resolved_at = now();
                $record->notes()->create([
                    'user_id' => $request->user()->id,
                    'message' => 'Resolution: ' . $data['resolution'],
                ]);
            }

            if ($newStatus === 'closed') {
                $record->closed_at = now();
            }

            $record->status = $newStatus;
            $record->saveOrFail();

            $this->audit(
                $request,
                $record,
                'ticket.' . $newStatus,
                ['status' => $oldStatus],
                ['status' => $newStatus]
            );

            return $record;
        });

        return response()->json([
            'message' => 'Ticket status updated.',
            'data' => $record->load(self::RELATIONS),
        ]);
    }

    public function addNote(
        Request $request,
        SupportTicket $ticket
    ): JsonResponse {
        $data = $request->validate([
            'message' => 'required|string|max:5000',
        ]);

        DB::transaction(function () use ($request, $ticket, $data) {
            $record = SupportTicket::query()
                ->lockForUpdate()
                ->findOrFail($ticket->id);

            $this->ensureNotClosed($record);

            $note = $record->notes()->create([
                'user_id' => $request->user()->id,
                'message' => $data['message'],
            ]);

            $this->audit(
                $request,
                $record,
                'ticket.note_added',
                null,
                ['note_id' => $note->id]
            );
        });

        return response()->json([
            'message' => 'Support note added.',
        ], 201);
    }

    private function ensureNotClosed(SupportTicket $ticket): void
    {
        if ($ticket->status === 'closed') {
            throw ValidationException::withMessages([
                'status' => 'Closed tickets cannot be modified.',
            ]);
        }
    }

    private function validateAssignee(int|string|null $id): void
    {
        if ($id === null) {
            return;
        }

        $authorized = User::query()
            ->whereKey($id)
            ->whereHas(
                'roles.permissions',
                fn ($query) => $query->where(
                    'permissions.slug',
                    'tickets.manage'
                )
            )
            ->exists();

        if (!$authorized) {
            throw ValidationException::withMessages([
                'assigned_to' =>
                    'Select an authorized support staff member.',
            ]);
        }
    }

    private function audit(
        Request $request,
        SupportTicket $ticket,
        string $action,
        ?array $old,
        array $new
    ): void {
        AuditLog::create([
            'user_id' => $request->user()->id,
            'action' => $action,
            'entity_type' => 'SupportTicket',
            'entity_id' => $ticket->id,
            'old_values' => $old,
            'new_values' => $new,
            'ip_address' => $request->ip(),
            'description' => $action . ' — ' . $ticket->ticket_code,
        ]);
    }
}
