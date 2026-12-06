<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\HealthController;

Route::get('/health', [HealthController::class, 'index']);

Route::get(
    '/radius/health',
    [\App\Http\Controllers\Api\RadiusHealthController::class, 'index']
);
Route::get(
    '/radius/accounts',
    [\App\Http\Controllers\Api\RadiusAccountController::class, 'index']
);
Route::get(
    '/radius/groups',
    [\App\Http\Controllers\Api\RadiusGroupController::class, 'index']
);
Route::middleware('auth:sanctum')
    ->get('/user', function (Request $request) {
        return $request->user();
    });