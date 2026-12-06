<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('roles', function (Blueprint $table) {

            $table->id();

            $table->string('name', 100);

            $table->string('slug', 100)->unique();

            $table->text('description')->nullable();

            $table->timestamps();
        });


        Schema::create('permissions', function (Blueprint $table) {

            $table->id();

            $table->string('name', 100);

            $table->string('slug', 100)->unique();

            $table->string('module', 100);

            $table->text('description')->nullable();

            $table->timestamps();

            $table->index('module');
        });


        Schema::create('role_user', function (Blueprint $table) {

            $table->foreignId('user_id')
                ->constrained('users')
                ->cascadeOnDelete();

            $table->foreignId('role_id')
                ->constrained('roles')
                ->cascadeOnDelete();

            $table->primary([
                'user_id',
                'role_id',
            ]);

            $table->timestamps();
        });


        Schema::create('permission_role', function (Blueprint $table) {

            $table->foreignId('permission_id')
                ->constrained('permissions')
                ->cascadeOnDelete();

            $table->foreignId('role_id')
                ->constrained('roles')
                ->cascadeOnDelete();

            $table->primary([
                'permission_id',
                'role_id',
            ]);

            $table->timestamps();
        });


        Schema::create('audit_logs', function (Blueprint $table) {

            $table->id();

            $table->foreignId('user_id')
                ->nullable()
                ->constrained('users')
                ->restrictOnDelete();

            $table->string('action', 100);

            $table->string('entity_type', 100)
                ->nullable();

            $table->unsignedBigInteger('entity_id')
                ->nullable();

            $table->json('old_values')
                ->nullable();

            $table->json('new_values')
                ->nullable();

            $table->string('ip_address', 45)
                ->nullable();

            $table->text('user_agent')
                ->nullable();

            $table->text('description')
                ->nullable();

            $table->timestamp('created_at')
                ->useCurrent();

            $table->index([
                'entity_type',
                'entity_id',
            ]);

            $table->index([
                'action',
                'created_at',
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('permission_role');
        Schema::dropIfExists('role_user');
        Schema::dropIfExists('permissions');
        Schema::dropIfExists('roles');
    }
};