<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SubscriptionLifecycleRequest extends FormRequest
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
            'action' => [
                'required',
                Rule::in([
                    'activate',
                    'suspend',
                    'reactivate',
                    'cancel',
                ]),
            ],
            'password' => [
                'required_if:action,activate',
                'prohibited_unless:action,activate',
                'nullable',
                'string',
                'min:16',
                'max:64',
                'regex:/^[!-~]+$/D',
            ],
            'reason' => [
                'required_unless:action,activate',
                'nullable',
                'string',
                'max:500',
            ],
        ];
    }
}
