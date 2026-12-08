<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inventory_assets', function (Blueprint $table) {
            $table->id();

            $table->string('asset_code', 40)->unique();
            $table->string('name', 200);

            $table->enum('category', [
                'router',
                'onu',
                'olt',
                'switch',
                'cable',
                'accessory',
                'other',
            ]);

            $table->string('brand', 100)->nullable();
            $table->string('model', 100)->nullable();

            $table->string('serial_number', 150)
                ->nullable()
                ->unique();

            $table->decimal('purchase_price', 12, 2)
                ->nullable();

            $table->date('purchase_date')->nullable();

            $table->enum('status', [
                'available',
                'assigned',
                'damaged',
                'retired',
            ])->default('available');

            $table->foreignId('customer_id')
                ->nullable()
                ->constrained('customers')
                ->restrictOnDelete();

            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            $table->text('notes')->nullable();

            $table->timestamps();

            $table->index(['category', 'status']);
        });

        Schema::create('inventory_movements', function (Blueprint $table) {
            $table->id();

            $table->foreignId('inventory_asset_id')
                ->constrained('inventory_assets')
                ->restrictOnDelete();

            $table->foreignId('user_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            $table->enum('action', [
                'received',
                'issued',
                'returned',
                'damaged',
                'repaired',
                'retired',
            ]);

            $table->string('previous_status', 30)
                ->nullable();

            $table->string('new_status', 30);

            $table->foreignId('previous_customer_id')
                ->nullable()
                ->constrained('customers')
                ->restrictOnDelete();

            $table->foreignId('new_customer_id')
                ->nullable()
                ->constrained('customers')
                ->restrictOnDelete();

            $table->text('reason');

            $table->timestamps();

            $table->index(['action', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_movements');

        Schema::dropIfExists('inventory_assets');
    }
};