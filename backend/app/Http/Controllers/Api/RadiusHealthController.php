<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class RadiusHealthController extends Controller
{
    public function index(): JsonResponse
    {
        try {
            DB::connection('radius')
                ->table('radacct')
                ->select('radacctid')
                ->first();

            return response()->json([
                'application' => 'NetOps ERP',
                'service' => 'RADIUS Database',
                'status' => 'healthy',
                'services' => [
                    'database' => 'connected',
                ],
            ], 200);

        } catch (\Exception $exception) {

            Log::warning(
                'RADIUS database health check failed',
                [
                    'exception' => get_class($exception),
                ]
            );

            return response()->json([
                'application' => 'NetOps ERP',
                'service' => 'RADIUS Database',
                'status' => 'degraded',
                'services' => [
                    'database' => 'disconnected',
                ],
            ], 503);
        }
    }
}