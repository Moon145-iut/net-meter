<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {

            $table->id();

            $table->string('payment_number', 40)
                ->unique();

            $table->foreignId('invoice_id')
                ->constrained('invoices')
                ->restrictOnDelete();

            $table->decimal('amount', 12, 2);

            $table->string('currency', 3)
                ->default('BDT');

            $table->enum('payment_method', [
                'cash',
                'bkash',
                'nagad',
                'rocket',
                'bank_transfer',
                'card',
                'other',
            ]);

            $table->string('transaction_reference', 150)
                ->nullable();

            $table->enum('status', [
                'pending',
                'completed',
                'failed',
                'cancelled',
            ])->default('pending');

            $table->dateTime('paid_at')
                ->nullable();

            $table->foreignId('received_by')
                ->nullable()
                ->constrained('users')
                ->restrictOnDelete();

            $table->text('notes')
                ->nullable();

            $table->timestamps();

            $table->unique([
                'payment_method',
                'transaction_reference',
            ]);

            $table->index([
                'invoice_id',
                'status',
            ]);

            $table->index([
                'status',
                'paid_at',
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};