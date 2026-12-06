<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Radius\RadiusSessionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class RadiusSessionController extends Controller
{
    public function __construct(
        private RadiusSessionService $sessionService
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        return $this->listSessions($request);
    }

    public function active(Request $request): JsonResponse
    {
        return $this->listSessions($request, 'active');
    }

    private function listSessions(
        Request $request,
        ?string $forcedStatus = null
    ): JsonResponse {

        $validated = $request->validate([
            'username' => [
                'nullable',
                'string',
                'max:100',
            ],

            'status' => [
                'nullable',
                'in:active,completed',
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
            $sessions = $this->sessionService
                ->getSessions(
                    $validated['username'] ?? null,
                    $forcedStatus
                        ?? $validated['status']
                        ?? null,
                    (int) ($validated['per_page'] ?? 15)
                );

            return response()->json($sessions);

        } catch (\Exception $exception) {

            Log::error(
                'Failed to retrieve RADIUS sessions',
                [
                    'exception' => get_class($exception),
                ]
            );

            return response()->json([
                'message' =>
                    'Unable to retrieve network sessions.',
            ], 503);
        }
    }

    public function statistics(): JsonResponse
    {
        try {
            $statistics = $this->sessionService
                ->getStatistics();

            return response()->json([
                'data' => $statistics,
            ]);

        } catch (\Exception $exception) {

            Log::error(
                'Failed to retrieve RADIUS statistics',
                [
                    'exception' => get_class($exception),
                ]
            );

            return response()->json([
                'message' =>
                    'Unable to retrieve network statistics.',
            ], 503);
        }
    }
}