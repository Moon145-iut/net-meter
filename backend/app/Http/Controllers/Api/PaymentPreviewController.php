<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentPreviewController extends Controller
{
    public function __invoke(
        Request $request,
        PaymentService $paymentService
    ): JsonResponse {

        $validated = $request->validate([
            'invoice_id' => [
                'required',
                'integer',
                'exists:invoices,id',
            ],

            'amount' => [
                'required',
                'numeric',
                'decimal:0,2',
                'min:0.01',
                'max:9999999999.99',
            ],
        ]);

        $preview = $paymentService->preview(
            (int) $validated['invoice_id'],
            (string) $validated['amount']
        );

        return response()->json([
            'message' =>
                'Payment preview calculated successfully.',

            'data' => $preview,
        ]);
    }
}
