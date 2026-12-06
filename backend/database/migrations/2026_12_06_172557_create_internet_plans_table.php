<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('internet_plans', function (Blueprint $table) {

            $table->id();

            $table->string('code', 30)
                ->unique();

            $table->string('name', 100);

            $table->text('description')
                ->nullable();

            $table->unsignedInteger('download_mbps');

            $table->unsignedInteger('upload_mbps');

            $table->decimal('monthly_fee', 12, 2);

            $table->decimal('installation_fee', 12, 2)
                ->default(0);

            $table->string('currency', 3)
                ->default('BDT');

            $table->string('radius_group', 64)
                ->unique();

            $table->boolean('is_active')
                ->default(true);

            $table->timestamps();

            $table->index('is_active');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('internet_plans');
    }
};