<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Customer;
use App\Models\InventoryAsset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class InventoryController extends Controller
{
    private const CATEGORIES = [
        'router',
        'onu',
        'olt',
        'switch',
        'cable',
        'accessory',
        'other',
    ];

    private const STATUSES = [
        'available',
        'assigned',
        'damaged',
        'retired',
    ];

    public function index(Request $request): JsonResponse
    {
        $data = $request->validate([
            'search' => 'nullable|string|max:150',

            'category' => [
                'nullable',
                Rule::in(self::CATEGORIES),
            ],

            'status' => [
                'nullable',
                Rule::in(self::STATUSES),
            ],

            'page' => 'sometimes|integer|min:1',
        ]);

        $query = InventoryAsset::query()
            ->with('customer:id,full_name');

        $search = trim($data['search'] ?? '');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                foreach ([
                    'asset_code',
                    'name',
                    'serial_number',
                    'brand',
                    'model',
                ] as $field) {
                    $q->orWhere(
                        $field,
                        'like',
                        "%{$search}%"
                    );
                }
            });
        }

        foreach (['category', 'status'] as $field) {
            if (!empty($data[$field])) {
                $query->where($field, $data[$field]);
            }
        }

        $statistics = InventoryAsset::query()
            ->selectRaw(
                'status, COUNT(*) AS total,
                 COALESCE(SUM(purchase_price), 0) AS value'
            )
            ->groupBy('status')
            ->get()
            ->keyBy('status');

        $summary = [
            'total' => (int) $statistics->sum('total'),
        ];

        $valuation = [];

        foreach (self::STATUSES as $status) {
            $summary[$status] =
                (int) ($statistics[$status]->total ?? 0);

            $valuation[$status] =
                (string) ($statistics[$status]->value ?? '0.00');
        }

        return response()->json([
            ...$query->latest('id')
                ->paginate(15)
                ->withQueryString()
                ->toArray(),

            'summary' => $summary,
            'valuation' => $valuation,
            'currency' => 'BDT',

            'can_manage' => $request->user()
                ->hasPermission('inventory.manage'),
        ]);
    }

    public function customers(Request $request): JsonResponse
    {
        $data = $request->validate([
            'search' => 'nullable|string|max:150',
        ]);

        $search = trim($data['search'] ?? '');

        $customers = Customer::query()
            ->where('status', 'active')
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($q) use ($search) {
                    $q->where(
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
            ->get([
                'id',
                'full_name',
                'customer_code',
            ]);

        return response()->json([
            'data' => $customers,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:200',

            'category' => [
                'required',
                Rule::in(self::CATEGORIES),
            ],

            'brand' => 'nullable|string|max:100',
            'model' => 'nullable|string|max:100',

            'serial_number' => [
                'nullable',
                'string',
                'max:150',
                Rule::unique(
                    'inventory_assets',
                    'serial_number'
                ),
            ],

            'purchase_price' => [
                'nullable',
                'numeric',
                'min:0',
                'max:9999999999.99',
                'regex:/^\d{1,10}(\.\d{1,2})?$/D',
            ],

            'purchase_date' =>
                'nullable|date_format:Y-m-d|before_or_equal:today',

            'notes' => 'nullable|string|max:5000',
        ]);

        $asset = DB::transaction(function () use (
            $request,
            $data
        ) {
            $asset = InventoryAsset::create([
                ...$data,

                'asset_code' =>
                    'AST-' . strtoupper(Str::random(16)),

                'status' => 'available',

                'created_by' => $request->user()->id,
            ]);

            $this->recordMovement(
                $request,
                $asset,
                'received',
                null,
                null,
                'Equipment received into inventory.'
            );

            return $asset;
        }, 3);

        return response()->json([
            'message' => 'Equipment added successfully.',
            'data' => $asset,
        ], 201);
    }

    public function show(InventoryAsset $asset): JsonResponse
    {
        return response()->json([
            'data' => $asset->load([
                'customer:id,full_name',
                'creator:id,name',

                'movements' => fn ($query) =>
                    $query->with([
                        'user:id,name',
                        'previousCustomer:id,full_name',
                        'newCustomer:id,full_name',
                    ])->latest('id'),
            ]),
        ]);
    }

    public function transition(
        Request $request,
        InventoryAsset $asset
    ): JsonResponse {
        $data = $request->validate([
            'action' => [
                'required',
                Rule::in([
                    'issue',
                    'return',
                    'damage',
                    'repair',
                    'retire',
                ]),
            ],

            'customer_id' => [
                'required_if:action,issue',
                'prohibited_unless:action,issue',
                'nullable',
                'integer',
                Rule::exists('customers', 'id')
                    ->whereNull('deleted_at'),
            ],

            'condition' => [
                'required_if:action,return',
                'prohibited_unless:action,return',
                'nullable',
                Rule::in(['available', 'damaged']),
            ],

            'reason' => 'required|string|max:2000',
        ]);

        $record = DB::transaction(function () use (
            $request,
            $asset,
            $data
        ) {
            $record = InventoryAsset::query()
                ->lockForUpdate()
                ->findOrFail($asset->id);

            $oldStatus = $record->status;
            $oldCustomer = $record->customer_id;

            switch ($data['action']) {
                case 'issue':
                    $this->requireStatus(
                        $record,
                        ['available']
                    );

                    $customer = Customer::query()
                        ->lockForUpdate()
                        ->find($data['customer_id']);

                    if (
                        !$customer ||
                        $customer->status !== 'active'
                    ) {
                        throw ValidationException::withMessages([
                            'customer_id' =>
                                'Select an active customer.',
                        ]);
                    }

                    $record->customer_id = $customer->id;
                    $record->status = 'assigned';
                    $movement = 'issued';
                    break;

                case 'return':
                    $this->requireStatus(
                        $record,
                        ['assigned']
                    );

                    $record->customer_id = null;
                    $record->status = $data['condition'];
                    $movement = 'returned';
                    break;

                case 'damage':
                    $this->requireStatus(
                        $record,
                        ['available']
                    );

                    $record->status = 'damaged';
                    $movement = 'damaged';
                    break;

                case 'repair':
                    $this->requireStatus(
                        $record,
                        ['damaged']
                    );

                    $record->status = 'available';
                    $movement = 'repaired';
                    break;

                case 'retire':
                    $this->requireStatus(
                        $record,
                        ['available', 'damaged']
                    );

                    $record->status = 'retired';
                    $movement = 'retired';
                    break;
            }

            $record->saveOrFail();

            $this->recordMovement(
                $request,
                $record,
                $movement,
                $oldStatus,
                $oldCustomer,
                $data['reason']
            );

            return $record;
        }, 3);

        return response()->json([
            'message' => 'Equipment operation completed.',
            'data' => $record->load(
                'customer:id,full_name'
            ),
        ]);
    }

    private function requireStatus(
        InventoryAsset $asset,
        array $allowed
    ): void {
        if (!in_array($asset->status, $allowed, true)) {
            throw ValidationException::withMessages([
                'status' =>
                    'Operation is not allowed for this equipment status.',
            ]);
        }
    }

    private function recordMovement(
        Request $request,
        InventoryAsset $asset,
        string $action,
        ?string $oldStatus,
        ?int $oldCustomer,
        string $reason
    ): void {
        $movement = $asset->movements()->create([
            'user_id' => $request->user()->id,
            'action' => $action,
            'previous_status' => $oldStatus,
            'new_status' => $asset->status,

            'previous_customer_id' => $oldCustomer,

            'new_customer_id' => $asset->customer_id,

            'reason' => $reason,
        ]);

        AuditLog::create([
            'user_id' => $request->user()->id,

            'action' => 'inventory.' . $action,

            'entity_type' => 'InventoryAsset',
            'entity_id' => $asset->id,

            'old_values' => $oldStatus === null
                ? null
                : [
                    'status' => $oldStatus,
                    'customer_id' => $oldCustomer,
                ],

            'new_values' => [
                'status' => $asset->status,
                'customer_id' => $asset->customer_id,
                'movement_id' => $movement->id,
            ],

            'ip_address' => $request->ip(),

            'description' =>
                $action . ' — ' . $asset->asset_code,
        ]);
    }
}