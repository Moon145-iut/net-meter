<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission(
            'payments.record'
        ) ?? false;
    }

    public function rules(): array
    {
        return [
            'invoice_id' => [
                'required',
                'integer',
                'exists:invoices,id',
            ],

            'amount' => [
                'required',
                'numeric',
                'decimal:0,2',
                'min:0.01',
                'max:9999999999.99',
            ],

            'payment_method' => [
                'required',
                Rule::in([
                    'cash',
                    'bkash',
                    'nagad',
                    'rocket',
                    'bank_transfer',
                    'card',
                    'other',
                ]),
            ],

            'transaction_reference' => [
                'required',
                'string',
                'max:150',
            ],

            'notes' => [
                'nullable',
                'string',
                'max:2000',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'invoice_id.required' =>
                'Please select an invoice.',

            'amount.required' =>
                'Please enter the payment amount.',

            'amount.min' =>
                'Payment amount must be greater than zero.',

            'payment_method.in' =>
                'Invalid payment method.',

            'transaction_reference.required' =>
                'A transaction reference is required.',
        ];
    }
}
