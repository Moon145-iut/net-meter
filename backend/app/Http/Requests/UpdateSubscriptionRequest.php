<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSubscriptionRequest extends FormRequest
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
            'billing_cycle' => [
                'sometimes',
                'required',
                Rule::in([
                    'monthly',
                    'quarterly',
                    'yearly',
                ]),
            ],

            'start_date' => [
                'sometimes',
                'required',
                'date_format:Y-m-d',
                'after_or_equal:today',
            ],

            'service_address' => [
                'sometimes',
                'required',
                'string',
                'max:2000',
            ],

            'notes' => [
                'sometimes',
                'nullable',
                'string',
                'max:5000',
            ],
        ];
    }
}