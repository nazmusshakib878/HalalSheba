<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('variants', function (Blueprint $table) {
            $table->unsignedSmallInteger('free_delivery_min_quantity')->default(0);
        });

        // Preserve existing one-item free-delivery settings as a quantity rule.
        DB::table('variants')->where('free_delivery', true)->update(['free_delivery_min_quantity' => 1]);

        // The existing comb honey promotion is intended to start from two 1 kg packs.
        $productId = DB::table('products')->where('slug', 'chak-shoho-modhu')->value('id');
        if ($productId) {
            DB::table('variants')->where('product_id', $productId)->where(function ($query) {
                $query->where('name', 'like', '%1 Kg%')
                    ->orWhere('name', 'like', '%1 kg%');
            })->update(['free_delivery_min_quantity' => 2, 'updated_at' => now()]);
        }
    }

    public function down(): void {
        Schema::table('variants', function (Blueprint $table) {
            $table->dropColumn('free_delivery_min_quantity');
        });
    }
};
