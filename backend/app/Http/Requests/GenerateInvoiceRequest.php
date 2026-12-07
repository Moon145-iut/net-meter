<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class GenerateInvoiceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission(
            'invoices.manage'
        ) ?? false;
    }

    public function rules(): array
    {
        return [
            'subscription_id' => [
                'required',
                'integer',
                'exists:subscriptions,id',
            ],

            'due_date' => [
                'required',
                'date_format:Y-m-d',
                'after_or_equal:today',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'subscription_id.required' =>
                'Please select a subscription.',

            'subscription_id.exists' =>
                'The selected subscription does not exist.',

            'due_date.required' =>
                'Please select a payment due date.',

            'due_date.after_or_equal' =>
                'The due date cannot be in the past.',
        ];
    }
}