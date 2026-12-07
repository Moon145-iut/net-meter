<?php

namespace App\Http\Requests;

class UpdateCustomerRequest extends StoreCustomerRequest
{
    public function rules(): array
    {
        $rules = parent::rules();

        foreach ($rules as $field => $fieldRules) {

            if (!in_array('sometimes', $fieldRules, true)) {
                array_unshift(
                    $fieldRules,
                    'sometimes'
                );
            }

            $rules[$field] = $fieldRules;
        }

        return $rules;
    }
}
