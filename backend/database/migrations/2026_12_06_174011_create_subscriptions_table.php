<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('subscriptions', function (Blueprint $table) {

            $table->id();

            $table->string('subscription_code', 30)
                ->unique();

            $table->foreignId('customer_id')
                ->constrained('customers')
                ->restrictOnDelete();

            $table->foreignId('internet_plan_id')
                ->constrained('internet_plans')
                ->restrictOnDelete();

            $table->string('radius_username', 64)
                ->unique();

            $table->string('radius_group', 64);

            $table->decimal('agreed_monthly_fee', 12, 2);

            $table->decimal('installation_fee', 12, 2)
                ->default(0);

            $table->string('currency', 3)
                ->default('BDT');

            $table->enum('billing_cycle', [
                'monthly',
                'quarterly',
                'yearly',
            ])->default('monthly');

            $table->date('start_date');

            $table->date('activation_date')
                ->nullable();

            $table->date('next_billing_date')
                ->nullable();

            $table->date('end_date')
                ->nullable();

            $table->enum('status', [
                'pending',
                'active',
                'suspended',
                'cancelled',
                'expired',
            ])->default('pending');

            $table->enum('provisioning_status', [
                'pending',
                'provisioned',
                'failed',
                'deprovisioned',
            ])->default('pending');

            $table->text('service_address');

            $table->text('notes')
                ->nullable();

            $table->timestamps();

            $table->index([
                'status',
                'next_billing_date',
            ]);

            $table->index('provisioning_status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('subscriptions');
    }
};