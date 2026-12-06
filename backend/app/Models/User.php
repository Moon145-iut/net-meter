<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    public function roles(): BelongsToMany
{
    return $this->belongsToMany(Role::class)
        ->withTimestamps();
}


public function hasRole(string $slug): bool
{
    return $this->roles()
        ->where('roles.slug', $slug)
        ->exists();
}


public function hasPermission(string $slug): bool
{
    return $this->roles()
        ->whereHas('permissions', function ($query) use ($slug) {

            $query->where(
                'permissions.slug',
                $slug
            );

        })
        ->exists();
}


public function permissionSlugs(): array
{
    return $this->roles()
        ->with('permissions')
        ->get()
        ->flatMap(fn ($role) => $role->permissions)
        ->pluck('slug')
        ->unique()
        ->sort()
        ->values()
        ->all();
}


public function auditLogs(): HasMany
{
    return $this->hasMany(AuditLog::class);
}


public function receivedPayments(): HasMany
{
    return $this->hasMany(
        Payment::class,
        'received_by'
    );
}
}
