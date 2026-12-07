<?php

namespace App\Models\Concerns;

use Illuminate\Validation\ValidationException;

trait GuardsSubscriptionLifecycle
{
    private static bool $lifecycleWriteAllowed = false;

    public static function trustedLifecycleWrite(
        callable $callback
    ): mixed {
        $previous = static::$lifecycleWriteAllowed;
        static::$lifecycleWriteAllowed = true;

        try {
            return $callback();
        } finally {
            static::$lifecycleWriteAllowed = $previous;
        }
    }

    protected static function bootGuardsSubscriptionLifecycle(): void
    {
        static::creating(function ($subscription) {
            if (
                ($subscription->status ?? 'pending') !== 'pending'
                || ($subscription->provisioning_status ?? 'pending') !== 'pending'
                || $subscription->activation_date !== null
            ) {
                throw ValidationException::withMessages([
                    'status' => 'New subscriptions must start pending.',
                ]);
            }
        });

        static::updating(function ($subscription) {
            if (static::$lifecycleWriteAllowed) {
                return;
            }

            $alwaysProtectedFields = [
                'status',
                'provisioning_status',
                'activation_date',
                'next_billing_date',
                'radius_username',
                'radius_group',
            ];

            foreach ($alwaysProtectedFields as $field) {
                if ($subscription->isDirty($field)) {
                    throw ValidationException::withMessages([
                        $field =>
                            'This field requires a dedicated subscription operation.',
                    ]);
                }
            }

            if (
                $subscription->getOriginal('status') !== 'pending'
                || $subscription->getOriginal('provisioning_status') === 'provisioned'
            ) {
                foreach ([
                    'customer_id',
                    'internet_plan_id',
                    'subscription_code',
                    'start_date',
                    'end_date',
                    'billing_cycle',
                    'agreed_monthly_fee',
                    'installation_fee',
                    'currency',
                ] as $field) {
                    if ($subscription->isDirty($field)) {
                        throw ValidationException::withMessages([
                            $field =>
                                'This field requires a dedicated subscription operation.',
                        ]);
                    }
                }
            }
        });

        static::deleting(function () {
            throw ValidationException::withMessages([
                'subscription' =>
                    'Subscriptions must be terminated, not deleted.',
            ]);
        });
    }
}
