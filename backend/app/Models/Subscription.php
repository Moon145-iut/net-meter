<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use App\Models\Concerns\GuardsSubscriptionLifecycle;

class Subscription extends Model
{
    use HasFactory;
    use GuardsSubscriptionLifecycle;

    protected $fillable = [
        'subscription_code',
        'customer_id',
        'internet_plan_id',
        'radius_username',
        'radius_group',
        'agreed_monthly_fee',
        'installation_fee',
        'currency',
        'billing_cycle',
        'start_date',
        'activation_date',
        'next_billing_date',
        'end_date',
        'status',
        'provisioning_status',
        'service_address',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'agreed_monthly_fee' => 'decimal:2',
            'installation_fee' => 'decimal:2',
            'start_date' => 'date',
            'activation_date' => 'date',
            'next_billing_date' => 'date',
            'end_date' => 'date',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class)
            ->withTrashed();
    }

    public function internetPlan(): BelongsTo
    {
        return $this->belongsTo(InternetPlan::class);
    }
    public function invoices(): HasMany
{
    return $this->hasMany(Invoice::class);
}
}