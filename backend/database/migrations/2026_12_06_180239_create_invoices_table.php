<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoices', function (Blueprint $table) {

            $table->id();

            $table->string('invoice_number', 40)
                ->unique();

            $table->foreignId('subscription_id')
                ->constrained('subscriptions')
                ->restrictOnDelete();

            $table->date('billing_period_start');

            $table->date('billing_period_end');

            $table->date('issue_date')
                ->nullable();

            $table->date('due_date')
                ->nullable();

            $table->decimal('subtotal', 12, 2)
                ->default(0);

            $table->decimal('discount_amount', 12, 2)
                ->default(0);

            $table->decimal('total_amount', 12, 2)
                ->default(0);

            $table->string('currency', 3)
                ->default('BDT');

            $table->enum('status', [
                'draft',
                'issued',
                'void',
            ])->default('draft');

            $table->text('notes')
                ->nullable();

            $table->timestamps();

            $table->unique([
                'subscription_id',
                'billing_period_start',
            ]);

            $table->index([
                'status',
                'due_date',
            ]);
        });


        Schema::create('invoice_items', function (Blueprint $table) {

            $table->id();

            $table->foreignId('invoice_id')
                ->constrained('invoices')
                ->restrictOnDelete();

            $table->enum('item_type', [
                'subscription',
                'installation',
                'equipment',
                'service',
                'other',
            ]);

            $table->string('description', 255);

            $table->unsignedInteger('quantity')
                ->default(1);

            $table->decimal('unit_price', 12, 2);

            $table->decimal('amount', 12, 2);

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoice_items');
        Schema::dropIfExists('invoices');
    }
};