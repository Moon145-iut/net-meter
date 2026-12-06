<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\HealthController;

Route::get('/health', [HealthController::class, 'index']);

Route::middleware('auth:sanctum')
    ->get('/user', function (Request $request) {
        return $request->user();
    });