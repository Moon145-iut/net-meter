<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class EligiblePaymentController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => 'nullable|string|max:150',
            'page' => 'sometimes|integer|min:1',
            'per_page' => 'sometimes|integer|min:1|max:100',
        ]);

        // Calculate completed payments for each invoice.

        $completedPayments = DB::table('payments')
            ->where('status', 'completed')
            ->selectRaw(
                'invoice_id, SUM(amount) AS paid_amount'
            )
            ->groupBy('invoice_id');

        // Retrieve issued invoices with outstanding balances.

        $query = DB::table('invoices as i')

            ->join(
                'subscriptions as s',
                's.id',
                '=',
                'i.subscription_id'
            )

            ->join(
                'customers as c',
                'c.id',
                '=',
                's.customer_id'
            )

            ->leftJoinSub(
                $completedPayments,
                'p',
                function ($join) {
                    $join->on(
                        'p.invoice_id',
                        '=',
                        'i.id'
                    );
                }
            )

            ->where('i.status', 'issued')

            ->whereRaw(
                'i.total_amount > COALESCE(p.paid_amount, 0)'
            )

            ->select([
                'i.id',
                'i.invoice_number',
                'i.total_amount',
                'i.currency',
                'i.issue_date',
                'i.due_date',
                's.subscription_code',
                'c.full_name as customer_name',
                'c.customer_code',
            ])

            ->selectRaw(
                'COALESCE(p.paid_amount, 0) AS paid_amount'
            )

            ->selectRaw(
                'i.total_amount -
                 COALESCE(p.paid_amount, 0)
                 AS outstanding_amount'
            );

        // Search customer and invoice records.

        $search = trim($validated['search'] ?? '');

        if ($search !== '') {

            $query->where(function ($q) use ($search) {

                $q->where(
                    'i.invoice_number',
                    'like',
                    "%{$search}%"
                )

                ->orWhere(
                    'c.full_name',
                    'like',
                    "%{$search}%"
                )

                ->orWhere(
                    'c.customer_code',
                    'like',
                    "%{$search}%"
                )

                ->orWhere(
                    's.subscription_code',
                    'like',
                    "%{$search}%"
                );
            });
        }

        return response()->json(

            $query
                ->orderByDesc('i.id')
                ->paginate(
                    $validated['per_page'] ?? 15
                )
                ->withQueryString()

        );
    }
}
