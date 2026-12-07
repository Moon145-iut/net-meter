<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PaymentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => 'nullable|string|max:150',
            'status' => 'nullable|string|max:30',
            'page' => 'sometimes|integer|min:1',
            'per_page' => 'sometimes|integer|min:1|max:100',
        ]);

        $query = DB::table('payments as p')
            ->join('invoices as i', 'i.id', '=', 'p.invoice_id')
            ->join('subscriptions as s', 's.id', '=', 'i.subscription_id')
            ->join('customers as c', 'c.id', '=', 's.customer_id')
            ->select([
                'p.id',
                'p.payment_number',
                'p.invoice_id',
                'p.amount',
                'p.currency',
                'p.payment_method',
                'p.transaction_reference',
                'p.status',
                'p.paid_at',
                'p.received_by',
                'i.invoice_number',
                'c.full_name as customer_name',
                'c.customer_code',
                's.subscription_code',
            ]);

        $search = trim($validated['search'] ?? '');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where(
                    'i.invoice_number',
                    'like',
                    "%{$search}%"
                )->orWhere(
                    'c.full_name',
                    'like',
                    "%{$search}%"
                )->orWhere(
                    'c.customer_code',
                    'like',
                    "%{$search}%"
                )->orWhere(
                    's.subscription_code',
                    'like',
                    "%{$search}%"
                );
            });
        }

        if (!empty($validated['status'])) {
            $query->where(
                'p.status',
                $validated['status']
            );
        }

        $payments = $query
            ->orderByDesc('p.id')
            ->paginate($validated['per_page'] ?? 15)
            ->withQueryString();

        $counts = DB::table('payments')
            ->selectRaw('status, COUNT(*) AS total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $total = (int) $counts->sum();
        $completed = (int) ($counts['completed'] ?? 0);

        return response()->json([
            ...$payments->toArray(),

            'summary' => [
                'total' => $total,
                'completed' => $completed,
                'other' => $total - $completed,
            ],

            'statuses' => $counts->keys()->values(),
        ]);
    }
}
