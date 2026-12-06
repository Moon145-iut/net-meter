<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\InternetPlan;
use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InternetPlanController extends Controller
{
    // List commercial internet plans.

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => 'nullable|string|max:100',
            'is_active' => 'sometimes|boolean',
            'page' => 'sometimes|integer|min:1',
            'per_page' => 'sometimes|integer|min:1|max:100',
        ]);

        $query = InternetPlan::query()
            ->withCount('subscriptions');

        $search = trim($validated['search'] ?? '');

        if ($search !== '') {

            $query->where(function ($subQuery) use ($search) {

                $subQuery
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%")
                    ->orWhere('radius_group', 'like', "%{$search}%");

            });
        }

        if (array_key_exists('is_active', $validated)) {

            $query->where(
                'is_active',
                (bool) $validated['is_active']
            );
        }

        $plans = $query
            ->orderBy('monthly_fee')
            ->orderBy('id')
            ->paginate($validated['per_page'] ?? 20)
            ->withQueryString();

        return response()->json($plans);
    }

    // Retrieve one commercial internet plan.

    public function show(
        InternetPlan $internetPlan
    ): JsonResponse {

        return response()->json([
            'data' => $internetPlan
                ->loadCount('subscriptions'),
        ]);
    }

    // Update commercial package information.

    public function update(
        Request $request,
        InternetPlan $internetPlan
    ): JsonResponse {

        $validated = $request->validate([

            'name' => [
                'sometimes',
                'required',
                'string',
                'max:100',
            ],

            'description' => [
                'sometimes',
                'nullable',
                'string',
                'max:5000',
            ],

            'monthly_fee' => [
                'sometimes',
                'required',
                'numeric',
                'decimal:0,2',
                'min:0',
                'max:9999999999.99',
            ],

            'installation_fee' => [
                'sometimes',
                'required',
                'numeric',
                'decimal:0,2',
                'min:0',
                'max:9999999999.99',
            ],

            'is_active' => [
                'sometimes',
                'required',
                'boolean',
            ],

        ]);

        $plan = DB::transaction(
            function () use (
                $request,
                $internetPlan,
                $validated
            ) {

                $record = InternetPlan::query()
                    ->whereKey($internetPlan->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $record->fill($validated);

                if ($record->isDirty()) {

                    $changes = $record->getDirty();

                    $oldValues = array_intersect_key(
                        $record->getOriginal(),
                        $changes
                    );

                    $record->save();

                    AuditLog::create([
                        'user_id' => $request->user()->id,

                        'action' => 'internet_plan.updated',

                        'entity_type' => 'InternetPlan',

                        'entity_id' => $record->id,

                        'old_values' => $oldValues,

                        'new_values' => $changes,

                        'ip_address' => $request->ip(),

                        'description' =>
                            'Commercial plan updated: ' .
                            $record->code,
                    ]);
                }

                return $record;
            }
        );

        return response()->json([
            'message' =>
                'Internet plan updated successfully.',

            'data' =>
                $plan->loadCount('subscriptions'),
        ]);
    }
}
