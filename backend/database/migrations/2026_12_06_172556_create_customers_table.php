<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table) {

            $table->id();

            $table->string('customer_code', 30)
                ->unique();

            $table->string('full_name', 150);

            $table->string('email', 150)
                ->nullable();

            $table->string('phone', 30);

            $table->string('alternate_phone', 30)
                ->nullable();

            $table->text('address');

            $table->string('area', 100)
                ->nullable();

            $table->string('city', 100)
                ->nullable();

            $table->enum('status', [
                'active',
                'inactive',
                'suspended',
            ])->default('active');

            $table->text('notes')
                ->nullable();

            $table->timestamps();

            $table->softDeletes();

            $table->index('phone');
            $table->index('full_name');
            $table->index(['status', 'area']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customers');
    }
};