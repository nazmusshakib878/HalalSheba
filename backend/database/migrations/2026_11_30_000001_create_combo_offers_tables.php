<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('combo_offers', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            $table->unsignedBigInteger('price');
            $table->boolean('active')->default(false);
            $table->timestamps();
            $table->index(['active', 'id']);
        });

        Schema::create('combo_offer_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('combo_offer_id')->constrained()->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('quantity');
            $table->timestamps();
            $table->unique(['combo_offer_id', 'variant_id']);
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->unsignedBigInteger('combo_offer_id')->nullable();
            $table->string('combo_offer_name')->nullable();
        });
    }

    public function down(): void {
        Schema::table('order_items', function (Blueprint $table) {
            $table->dropColumn(['combo_offer_id', 'combo_offer_name']);
        });
        Schema::dropIfExists('combo_offer_items');
        Schema::dropIfExists('combo_offers');
    }
};
