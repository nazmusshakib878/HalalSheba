<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Advance (partial) payment on orders: with the 50% Pay option the customer
// pays half the order total now via bKash (Send Money + TrxID) and the rest
// on delivery. Stored in paisa like the other money columns; 0 means no
// advance (COD, or a full bKash payment recorded as the whole total).
// Nullable-guarded so this migration is safe to run on the live database.
return new class extends Migration {
    public function up(): void {
        Schema::table('orders', function (Blueprint $t) {
            if (!Schema::hasColumn('orders', 'advance_amount')) {
                $t->integer('advance_amount')->nullable()->default(0);
            }
        });
    }

    public function down(): void {
        Schema::table('orders', function (Blueprint $t) {
            $t->dropColumn(['advance_amount']);
        });
    }
};
