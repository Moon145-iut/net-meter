<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('revenueguard_scans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->date('as_of');
            $table->string('engine_version', 30);
            $table->unsignedInteger('total_findings');
            $table->unsignedInteger('critical');
            $table->unsignedInteger('high');
            $table->unsignedInteger('medium');
            $table->unsignedInteger('low');
            $table->unsignedBigInteger('risk_points');
            $table->json('result')->nullable();
            $table->timestamps();
        });

        Schema::create('revenueguard_findings', function (Blueprint $table) {
            $table->id();
            $table->char('fingerprint', 64)->unique();
            $table->string('code', 20);
            $table->enum('severity', [
                'critical',
                'high',
                'medium',
                'low',
            ]);
            $table->string('title', 255);
            $table->string('entity_type', 80);
            $table->string('entity_id', 191);
            $table->text('evidence');
            $table->text('recommendation');
            $table->decimal('amount', 18, 2)->nullable();
            $table->char('currency', 3)->nullable();
            $table->enum('status', [
                'open',
                'acknowledged',
                'resolved',
            ])->default('open');
            $table->unsignedBigInteger('occurrence_count')->default(1);
            $table->foreignId('first_scan_id')
                ->constrained('revenueguard_scans')
                ->restrictOnDelete();
            $table->foreignId('last_scan_id')
                ->constrained('revenueguard_scans')
                ->restrictOnDelete();
            $table->timestamp('first_seen_at');
            $table->timestamp('last_seen_at');
            $table->foreignId('reviewed_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->text('review_note')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'severity']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('revenueguard_findings');
        Schema::dropIfExists('revenueguard_scans');
    }
};
