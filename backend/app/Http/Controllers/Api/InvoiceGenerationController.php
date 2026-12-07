<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\GenerateInvoiceRequest;
use App\Models\Subscription;
use App\Services\InitialInvoiceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InvoiceGenerationController extends Controller
{
    // Retrieve subscriptions eligible for initial billing.

    public function eligible(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'page' => 'sometimes|integer|min:1',
            'per_page' => 'sometimes|integer|min:1|max:100',
        ]);

        $subscriptions = Subscription::query()
            ->whereIn('status', ['pending', 'active'])
            ->whereDoesntHave('invoices')
            ->whereHas('customer', function ($query) {
                $query->whereNull('deleted_at')
                    ->where('status', 'active');
            })
            ->with([
                'customer:id,customer_code,full_name',
                'internetPlan:id,code,name,download_mbps',
            ])
            ->orderByDesc('id')
            ->paginate($validated['per_page'] ?? 50);

        return response()->json($subscriptions);
    }

    public function __invoke(
        GenerateInvoiceRequest $request,
        InitialInvoiceService $invoiceService
    ): JsonResponse {

        $validated = $request->validated();

        $invoice = $invoiceService->generate(

            subscriptionId:
                (int) $validated['subscription_id'],

            dueDate:
                $validated['due_date'],

            userId:
                $request->user()->id,

            ipAddress:
                $request->ip()
        );

        return response()->json([

            'message' =>
                'Invoice generated successfully.',

            'data' => $invoice,

        ], 201);
    }
}