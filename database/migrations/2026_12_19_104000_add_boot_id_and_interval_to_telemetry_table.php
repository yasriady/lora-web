<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('telemetry', function (Blueprint $table): void {
            $table->unsignedInteger('boot_id')->nullable();
            $table->unsignedInteger('interval')->nullable();
            $table->index(['gateway_id', 'node_id', 'boot_id', 'timestamp'], 'telemetry_session_time_idx');
        });
    }

    public function down(): void
    {
        Schema::table('telemetry', function (Blueprint $table): void {
            $table->dropIndex('telemetry_session_time_idx');
            $table->dropColumn(['boot_id', 'interval']);
        });
    }
};
