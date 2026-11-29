<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;
use Illuminate\Database\Schema\Blueprint;

// "Order For" (Customer Information section): the order is for the customer
// themselves ("self") or for someone else ("someone-else"), in which case
// the recipient's name + phone are stored as proper columns instead of
// being folded into the free-text note.
// Nullable-guarded so this migration is safe to run on the live database.
return new class extends Migration {
    public function up(): void {
        Schema::table('orders', function (Blueprint $t) {
            if (!Schema::hasColumn('orders', 'order_for')) {
                $t->string('order_for')->nullable()->default('self');
            }
            if (!Schema::hasColumn('orders', 'recipient_name')) {
                $t->string('recipient_name')->nullable();
            }
            if (!Schema::hasColumn('orders', 'recipient_phone')) {
                $t->string('recipient_phone')->nullable();
            }
        });
    }

    public function down(): void {
        Schema::table('orders', function (Blueprint $t) {
            $t->dropColumn(['order_for', 'recipient_name', 'recipient_phone']);
        });
    }
};
