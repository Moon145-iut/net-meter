<?php

namespace Tests\Unit;

use App\Http\Requests\SubscriptionLifecycleRequest;
use Illuminate\Support\Facades\Validator;
use Tests\TestCase;

class SubscriptionLifecycleRequestTest extends TestCase
{
    public function test_activation_requires_a_printable_password(): void
    {
        $rules = (new SubscriptionLifecycleRequest())->rules();

        $this->assertTrue(Validator::make([
            'action' => 'activate',
            'password' => 'PrintablePass123!',
        ], $rules)->passes());

        $this->assertFalse(Validator::make([
            'action' => 'activate',
            'password' => 'Password with spaces',
        ], $rules)->passes());
    }

    public function test_other_lifecycle_actions_require_a_reason(): void
    {
        $rules = (new SubscriptionLifecycleRequest())->rules();

        $this->assertFalse(Validator::make([
            'action' => 'suspend',
        ], $rules)->passes());

        $this->assertFalse(Validator::make([
            'action' => 'suspend',
            'reason' => 'Administrative suspension',
            'password' => 'ShouldNotBeAccepted123!',
        ], $rules)->passes());
    }
}
