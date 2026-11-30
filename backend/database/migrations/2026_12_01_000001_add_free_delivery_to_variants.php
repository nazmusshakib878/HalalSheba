<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('variants', function (Blueprint $table) {
            $table->boolean('free_delivery')->default(false);
        });

        // Launch the requested promotion for the existing 1 kg comb-honey size.
        $productId = DB::table('products')->where('slug', 'chak-shoho-modhu')->value('id');

        if ($productId) {
            DB::table('variants')
                ->where('product_id', $productId)
                ->where(function ($query) {
                    $query->where('name', 'like', '%১ কেজি%')
                        ->orWhere('name', 'like', '%1 Kg%');
                })
                ->update(['free_delivery' => true, 'updated_at' => now()]);
        }
    }

    public function down(): void {
        Schema::table('variants', function (Blueprint $table) {
            $table->dropColumn('free_delivery');
        });
    }
};
