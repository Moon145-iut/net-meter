<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Services\InvoiceBalanceService;
use Illuminate\Http\JsonResponse;

class InvoiceBalanceController extends Controller
{
    public function __invoke(
        Invoice $invoice,
        InvoiceBalanceService $balanceService
    ): JsonResponse {

        return response()->json([
            'data' => $balanceService->calculate(
                $invoice->id
            ),
        ]);
    }
}
