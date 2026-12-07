<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Additive support for the "Flexible Weight-Based Combo" offer type.
 *
 * - combo_offers gains a `type` discriminator ('fixed' for every existing
 *   offer, 'flexible_weight' for the new build-your-own weight combos), the
 *   target total weight, and the pricing method configuration. Existing rows
 *   keep working untouched: type defaults to 'fixed' and pricing_method to
 *   'item_total'.
 * - variants gains an optional explicit `weight_kg`. When it is null the
 *   weight is derived from the variant name (see App\Services\VariantWeight),
 *   which is how the catalog has always represented size ("১ কেজি", "1 Kg",
 *   "৫০০ গ্রাম"). The column is nullable and backwards-compatible: existing
 *   variants need no backfill.
 */
return new class extends Migration {
    public function up(): void {
        Schema::table('combo_offers', function (Blueprint $table) {
            $table->string('type')->default('fixed');
            $table->decimal('target_weight_kg', 8, 3)->nullable();
            $table->string('pricing_method')->default('item_total');
            $table->unsignedBigInteger('discount_value')->nullable();
        });

        Schema::table('variants', function (Blueprint $table) {
            $table->decimal('weight_kg', 8, 3)->nullable();
        });
    }

    public function down(): void {
        Schema::table('combo_offers', function (Blueprint $table) {
            $table->dropColumn(['type', 'target_weight_kg', 'pricing_method', 'discount_value']);
        });

        Schema::table('variants', function (Blueprint $table) {
            $table->dropColumn('weight_kg');
        });
    }
};
