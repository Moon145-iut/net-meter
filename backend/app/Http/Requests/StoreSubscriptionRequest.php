<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSubscriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission(
            'subscriptions.manage'
        ) ?? false;
    }

    public function rules(): array
    {
        return [
            'customer_id' => [
                'required',
                'integer',
                Rule::exists('customers', 'id')
                    ->whereNull('deleted_at')
                    ->where('status', 'active'),
            ],

            'internet_plan_id' => [
                'required',
                'integer',
                Rule::exists('internet_plans', 'id')
                    ->where('is_active', true),
            ],

            'billing_cycle' => [
                'required',
                Rule::in([
                    'monthly',
                    'quarterly',
                    'yearly',
                ]),
            ],

            'start_date' => [
                'required',
                'date_format:Y-m-d',
                'after_or_equal:today',
            ],

            'service_address' => [
                'nullable',
                'string',
                'max:2000',
            ],

            'notes' => [
                'nullable',
                'string',
                'max:5000',
            ],
        ];
    }
}