<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePaymentRequest;
use App\Services\PaymentService;
use Illuminate\Http\JsonResponse;

class PaymentRecordingController extends Controller
{
    public function __invoke(
        StorePaymentRequest $request,
        PaymentService $paymentService
    ): JsonResponse {

        $result = $paymentService->record(
            data: $request->validated(),

            userId: $request->user()->id,

            ipAddress: $request->ip(),

            userAgent: $request->userAgent()
        );

        return response()->json([

            'message' =>
                'Payment recorded successfully.',

            'data' => $result['payment'],

            'balance' => $result['balance'],

        ], 201);
    }
}
