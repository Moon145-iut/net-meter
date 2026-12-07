<?php

namespace Tests\Unit;

use App\Models\Subscription;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class SubscriptionLifecycleGuardTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();
            $table->string('subscription_code')->nullable();
            $table->unsignedBigInteger('customer_id')->nullable();
            $table->unsignedBigInteger('internet_plan_id')->nullable();
            $table->string('radius_username')->nullable();
            $table->string('radius_group')->nullable();
            $table->decimal('agreed_monthly_fee', 12, 2)->nullable();
            $table->decimal('installation_fee', 12, 2)->nullable();
            $table->string('currency')->nullable();
            $table->string('billing_cycle')->nullable();
            $table->date('start_date')->nullable();
            $table->date('activation_date')->nullable();
            $table->date('next_billing_date')->nullable();
            $table->date('end_date')->nullable();
            $table->string('status')->nullable();
            $table->string('provisioning_status')->nullable();
            $table->string('service_address')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    protected function tearDown(): void
    {
        Schema::dropIfExists('subscriptions');

        parent::tearDown();
    }

    public function test_regular_model_updates_cannot_change_lifecycle_state(): void
    {
        $subscription = $this->makePendingSubscription();
        $subscription->status = 'active';

        $this->expectException(ValidationException::class);

        $subscription->save();
    }

    public function test_trusted_lifecycle_writes_can_change_lifecycle_state(): void
    {
        $subscription = $this->makePendingSubscription();
        $subscription->status = 'active';

        Subscription::trustedLifecycleWrite(
            fn () => $subscription->saveOrFail()
        );

        $this->assertSame(
            'active',
            $subscription->fresh()->status
        );
    }

    public function test_pending_subscription_agreements_remain_editable(): void
    {
        $subscription = $this->makePendingSubscription();
        $subscription->start_date = '2026-01-01';
        $subscription->saveOrFail();

        $this->assertSame(
            '2026-01-01',
            $subscription->fresh()->start_date->toDateString()
        );
    }

    private function makePendingSubscription(): Subscription
    {
        return Subscription::create([
            'subscription_code' => 'SUB-TEST',
            'customer_id' => 1,
            'internet_plan_id' => 1,
            'radius_username' => 'subscriber_test',
            'radius_group' => 'NETOPS_TEST',
            'status' => 'pending',
            'provisioning_status' => 'pending',
            'start_date' => '2025-01-01',
        ]);
    }
}
