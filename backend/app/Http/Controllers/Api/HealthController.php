<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;

class HealthController extends Controller
{
    public function index(): JsonResponse
    {
        $database = false;
        $redis = false;

        try {
            DB::select('SELECT 1');
            $database = true;
        } catch (\Throwable $e) {
            report($e);
        }

        try {
            Redis::ping();
            $redis = true;
        } catch (\Throwable $e) {
            report($e);
        }

        $healthy = $database && $redis;

        return response()->json([
            'application' => 'NetOps ERP',
            'service' => 'Laravel Backend',
            'version' => '1.0.0',

            'status' => $healthy
                ? 'healthy'
                : 'degraded',

            'services' => [
                'database' => $database
                    ? 'connected'
                    : 'disconnected',

                'redis' => $redis
                    ? 'connected'
                    : 'disconnected',
            ],

        ], $healthy ? 200 : 503);
    }
}