<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => [
                'required',
                'email',
                'max:255',
            ],

            'password' => [
                'required',
                'string',
                'max:255',
            ],
        ]);

        $authenticated = Auth::guard('web')->attempt([
            'email' => $validated['email'],
            'password' => $validated['password'],
        ]);

        if (!$authenticated) {
            return response()->json([
                'message' => 'Invalid email or password.',
            ], 401);
        }

        // Prevent session fixation attacks.
        $request->session()->regenerate();

        $user = Auth::guard('web')->user();

        return response()->json([
            'message' => 'Login successful.',
            'user' => $this->userData($user),
        ]);
    }


    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->userData($request->user()),
        ]);
    }


    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();

        $request->session()->invalidate();

        $request->session()->regenerateToken();

        return response()->json([
            'message' => 'Logout successful.',
        ]);
    }


    private function userData(User $user): array
    {
        return [
            'id' => $user->id,

            'name' => $user->name,

            'email' => $user->email,

            'roles' => $user->roles()
                ->orderBy('roles.slug')
                ->pluck('roles.slug')
                ->all(),

            'permissions' => $user->permissionSlugs(),
        ];
    }
}