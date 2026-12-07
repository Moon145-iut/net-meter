<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InvoiceController extends Controller
{
    private const RELATIONSHIPS = [
        'subscription:id,subscription_code,customer_id,internet_plan_id',
        'subscription.customer:id,customer_code,full_name,phone',
        'subscription.internetPlan:id,code,name',
    ];

    // List, search and filter invoices.

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => 'nullable|string|max:150',

            'status' =>
                'nullable|in:draft,issued,void',

            'page' =>
                'sometimes|integer|min:1',

            'per_page' =>
                'sometimes|integer|min:1|max:100',
        ]);

        $query = Invoice::query()
            ->with(self::RELATIONSHIPS)
            ->withCount('items');

        $search = trim($validated['search'] ?? '');

        if ($search !== '') {

            $query->where(function ($q) use ($search) {

                $q->where(
                    'invoice_number',
                    'like',
                    "%{$search}%"
                )

                ->orWhereHas(
                    'subscription',
                    function ($subscriptionQuery) use ($search) {

                        $subscriptionQuery->where(
                            'subscription_code',
                            'like',
                            "%{$search}%"
                        );
                    }
                )

                ->orWhereHas(
                    'subscription.customer',
                    function ($customerQuery) use ($search) {

                        $customerQuery
                            ->where(
                                'full_name',
                                'like',
                                "%{$search}%"
                            )
                            ->orWhere(
                                'customer_code',
                                'like',
                                "%{$search}%"
                            )
                            ->orWhere(
                                'phone',
                                'like',
                                "%{$search}%"
                            );
                    }
                );
            });
        }

        if (!empty($validated['status'])) {

            $query->where(
                'status',
                $validated['status']
            );
        }

        $invoices = $query
            ->orderByDesc('id')
            ->paginate($validated['per_page'] ?? 15)
            ->withQueryString();

        // Global statistics.

        $counts = Invoice::query()
            ->selectRaw('status, COUNT(*) AS total')
            ->groupBy('status')
            ->pluck('total', 'status');

        // Keep financial totals separated by currency.

        $issuedAmounts = Invoice::query()
            ->where('status', 'issued')
            ->selectRaw(
                'currency, SUM(total_amount) AS amount'
            )
            ->groupBy('currency')
            ->orderBy('currency')
            ->get();

        return response()->json([

            ...$invoices->toArray(),

            'summary' => [

                'total' => (int) $counts->sum(),

                'draft' =>
                    (int) ($counts['draft'] ?? 0),

                'issued' =>
                    (int) ($counts['issued'] ?? 0),

                'void' =>
                    (int) ($counts['void'] ?? 0),

                'issued_amounts' => $issuedAmounts,
            ],
        ]);
    }


    // Retrieve complete invoice details.

    public function show(Invoice $invoice): JsonResponse
    {
        return response()->json([

            'data' => $invoice->load([

                ...self::RELATIONSHIPS,

                'items' => function ($query) {
                    $query->orderBy('id');
                },

            ])->loadCount('items'),

        ]);
    }
}