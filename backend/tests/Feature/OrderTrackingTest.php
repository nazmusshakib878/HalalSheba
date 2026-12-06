<?php
namespace Tests\Feature;
use Tests\TestCase;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use App\Services\OrderService;

class OrderTrackingTest extends TestCase {
    use RefreshDatabase;

    private function fixture(): int {
        $cat = DB::table('categories')->insertGetId(['name' => 'Oil', 'slug' => 'oil']);
        $p = DB::table('products')->insertGetId(['name' => 'Mustard oil', 'slug' => 'mustard-oil', 'category_id' => $cat]);
        $v = DB::table('variants')->insertGetId(['product_id' => $p, 'name' => '1L', 'sku' => 'OIL-1', 'price' => 33000, 'cost' => 20000, 'physical' => 50]);
        DB::table('settings')->insert(['key' => 'delivery', 'value' => json_encode(['dhaka' => 6000, 'outside' => 12000])]);
        return $v;
    }

    private function placeOrder(int $variantId, string $phone): object {
        return app(OrderService::class)->create([
            'idempotency_key' => (string) Str::uuid(),
            'name' => 'Test buyer',
            'phone' => $phone,
            'address' => 'Test address, Dhaka',
            'district' => 'Dhaka',
            'payment_method' => 'cod',
            'items' => [['variant_id' => $variantId, 'quantity' => 1]],
        ]);
    }

    public function test_track_returns_only_the_order_matching_both_phone_and_reference(): void {
        $v = $this->fixture();
        $a = $this->placeOrder($v, '01712345678');
        $b = $this->placeOrder($v, '01712345678');
        $this->assertNotSame($a->reference, $b->reference);
        $this->assertDatabaseCount('orders', 2);

        $resA = $this->postJson('/api/track', ['phone' => '01712345678', 'reference' => $a->reference])->assertOk();
        $resA->assertJsonPath('count', 1)
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath('reference', $a->reference)
            ->assertJsonPath('orders.0.reference', $a->reference)
            ->assertJsonPath('orders.0.id', $a->id);
        $this->assertStringNotContainsString($b->reference, $resA->getContent());

        $resB = $this->postJson('/api/track', ['phone' => '01712345678', 'reference' => $b->reference])->assertOk();
        $resB->assertJsonPath('count', 1)
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath('reference', $b->reference)
            ->assertJsonPath('orders.0.reference', $b->reference)
            ->assertJsonPath('orders.0.id', $b->id);
        $this->assertStringNotContainsString($a->reference, $resB->getContent());
    }

    public function test_track_with_phone_only_returns_no_order_data(): void {
        $v = $this->fixture();
        $a = $this->placeOrder($v, '01712345678');
        $b = $this->placeOrder($v, '01712345678');

        $res = $this->postJson('/api/track', ['phone' => '01712345678'])->assertStatus(422);
        $this->assertArrayNotHasKey('orders', $res->json());
        $this->assertStringNotContainsString($a->reference, $res->getContent());
        $this->assertStringNotContainsString($b->reference, $res->getContent());
    }

    public function test_track_with_reference_only_returns_no_order_data(): void {
        $v = $this->fixture();
        $a = $this->placeOrder($v, '01712345678');

        $res = $this->postJson('/api/track', ['reference' => $a->reference])->assertStatus(422);
        $this->assertArrayNotHasKey('orders', $res->json());
    }

    public function test_track_with_no_fields_returns_no_order_data(): void {
        $res = $this->postJson('/api/track', [])->assertStatus(422);
        $this->assertArrayNotHasKey('orders', $res->json());
    }

    public function test_track_with_incorrect_reference_returns_not_found_and_no_order_data(): void {
        $v = $this->fixture();
        $a = $this->placeOrder($v, '01712345678');

        $res = $this->postJson('/api/track', ['phone' => '01712345678', 'reference' => 'not-a-real-reference'])->assertStatus(404);
        $this->assertArrayNotHasKey('orders', $res->json());
        $this->assertStringNotContainsString($a->reference, $res->getContent());
    }

    public function test_track_with_reference_paired_with_another_phone_returns_not_found(): void {
        $v = $this->fixture();
        $a = $this->placeOrder($v, '01712345678');
        $c = $this->placeOrder($v, '01812345678');

        // A's reference with C's phone: no order data.
        $res = $this->postJson('/api/track', ['phone' => '01812345678', 'reference' => $a->reference])->assertStatus(404);
        $this->assertArrayNotHasKey('orders', $res->json());
        $this->assertStringNotContainsString($a->reference, $res->getContent());
        $this->assertStringNotContainsString($c->reference, $res->getContent());

        // C's reference with A's phone: no order data.
        $res = $this->postJson('/api/track', ['phone' => '01712345678', 'reference' => $c->reference])->assertStatus(404);
        $this->assertArrayNotHasKey('orders', $res->json());
    }
}
