<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Radius\RadiusAccountService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class RadiusAccountController extends Controller
{
    public function __construct(
        private RadiusAccountService $accountService
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => [
                'nullable',
                'string',
                'max:100',
            ],

            'per_page' => [
                'nullable',
                'integer',
                'min:1',
                'max:100',
            ],

            'page' => [
                'nullable',
                'integer',
                'min:1',
            ],
        ]);

        try {
            $accounts = $this->accountService
                ->getAccounts(
                    $validated['search'] ?? null,
                    (int) ($validated['per_page'] ?? 15)
                );

            return response()->json($accounts);

        } catch (\Exception $exception) {

            Log::error(
                'Failed to retrieve RADIUS accounts',
                [
                    'exception' => get_class($exception),
                ]
            );

            return response()->json([
                'message' => 'Unable to retrieve RADIUS accounts.',
            ], 503);
        }
    }
}