<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class InternetPlan extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'name',
        'description',
        'download_mbps',
        'upload_mbps',
        'monthly_fee',
        'installation_fee',
        'currency',
        'radius_group',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'download_mbps' => 'integer',
            'upload_mbps' => 'integer',
            'monthly_fee' => 'decimal:2',
            'installation_fee' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }
}