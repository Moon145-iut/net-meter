<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Radius\RadiusGroupService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;

class RadiusGroupController extends Controller
{
    public function __construct(
        private RadiusGroupService $groupService
    ) {
    }

    public function index(): JsonResponse
    {
        try {
            $groups = $this->groupService->getGroups();

            return response()->json([
                'data' => $groups,
                'total' => $groups->count(),
            ]);

        } catch (\Exception $exception) {

            Log::error(
                'Failed to retrieve RADIUS groups',
                [
                    'exception' => get_class($exception),
                ]
            );

            return response()->json([
                'message' =>
                    'Unable to retrieve RADIUS groups.',
            ], 503);
        }
    }
}