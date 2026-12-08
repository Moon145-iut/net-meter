<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InventoryMovement extends Model
{
    protected $fillable = [
        'inventory_asset_id',
        'user_id',
        'action',
        'previous_status',
        'new_status',
        'previous_customer_id',
        'new_customer_id',
        'reason',
    ];

    public function asset(): BelongsTo
    {
        return $this->belongsTo(
            InventoryAsset::class,
            'inventory_asset_id'
        );
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function previousCustomer(): BelongsTo
    {
        return $this->belongsTo(
            Customer::class,
            'previous_customer_id'
        )->withTrashed();
    }

    public function newCustomer(): BelongsTo
    {
        return $this->belongsTo(
            Customer::class,
            'new_customer_id'
        )->withTrashed();
    }
}