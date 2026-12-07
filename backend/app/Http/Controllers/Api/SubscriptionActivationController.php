<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Subscription;
use App\Services\SubscriptionActivationService;
use Illuminate\Http\JsonResponse;

class SubscriptionActivationController extends Controller
{
    public function __invoke(
        Subscription $subscription,
        SubscriptionActivationService $activationService
    ): JsonResponse {

        return response()->json([
            'data' => $activationService->inspect(
                $subscription->id
            ),
        ]);
    }
}
