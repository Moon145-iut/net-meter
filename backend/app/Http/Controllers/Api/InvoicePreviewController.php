<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Subscription;
use App\Services\InvoiceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InvoicePreviewController extends Controller
{
    public function __invoke(
        Request $request,
        InvoiceService $invoiceService
    ): JsonResponse {

        $validated = $request->validate([
            'subscription_id' => [
                'required',
                'integer',
                'exists:subscriptions,id',
            ],

            'include_installation' => [
                'sometimes',
                'boolean',
            ],
        ]);

        $subscription = Subscription::query()
            ->findOrFail(
                $validated['subscription_id']
            );

        $preview = $invoiceService->preview(
            $subscription,
            $request->boolean('include_installation')
        );

        return response()->json([
            'message' =>
                'Invoice preview calculated successfully.',

            'data' => $preview,
        ]);
    }
}