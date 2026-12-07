<?php
namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Flexible "3 KG Jaggery Free Delivery Combo" (combo_offers.type =
 * 'flexible_weight'). Customers pick any eligible variants totalling
 * exactly the target weight; the server re-derives eligibility, weights,
 * prices, stock and the delivery rule from the database.
 */
class FlexibleComboTest extends TestCase {
    use RefreshDatabase;

    private int $jhola;      // Jhola Gur "1 KG" — ৳400
    private int $jholaHalf;  // Jhola Gur "৫০০ গ্রাম" — ৳220 (Bengali name, 0.5 KG)
    private int $gol;        // Gol Patali "1 KG" — ৳450
    private int $foil;       // Foil Patali "১ কেজি" — ৳500 (Bengali name)
    private int $family;     // Patali "Family Pack" — weight only via weight_kg = 1.5
    private int $honey;      // Not a jaggery: never eligible

    protected function setUp(): void {
        parent::setUp();
        $category = DB::table('categories')->insertGetId(['name' => 'Gur', 'slug' => 'gur']);
        $mk = function (string $product, string $slug, string $variant, string $sku, int $price, int $physical = 10, ?float $weightKg = null) use ($category) {
            $productId = DB::table('products')->insertGetId(['name' => $product, 'slug' => $slug, 'category_id' => $category]);
            return DB::table('variants')->insertGetId([
                'product_id' => $productId, 'name' => $variant, 'sku' => $sku,
                'price' => $price, 'regular_price' => $price, 'physical' => $physical, 'weight_kg' => $weightKg,
            ]);
        };
        $this->jhola = $mk('Khajurer Jhola Gur', 'jhola-gur', '1 KG', 'JHOLA-1KG', 40000);
        $this->jholaHalf = $mk('Khajurer Jhola Gur', 'jhola-gur-half', '৫০০ গ্রাম', 'JHOLA-500G', 22000);
        $this->gol = $mk('Khajurer Gol Patali Gur', 'gol-patali-gur', '1 KG', 'GOL-1KG', 45000);
        $this->foil = $mk('Khajurer Foil Patali Gur', 'foil-patali-gur', '১ কেজি', 'FOIL-1KG', 50000);
        $this->family = $mk('Khajurer Patali Gur', 'patali-family', 'Family Pack', 'PAT-FAMILY', 60000, 5, 1.5);
        $this->honey = $mk('Sundarban Honey', 'honey', '500g', 'HONEY-500', 30000);
        DB::table('settings')->insert(['key' => 'delivery', 'value' => json_encode(['dhaka' => 5000, 'outside' => 10000])]);
    }

    private function flexibleOffer(array $overrides = []): int {
        $id = DB::table('combo_offers')->insertGetId(array_merge([
            'name' => 'Choose Any 3 KG Jaggery', 'slug' => 'choose-any-3kg-jaggery-' . Str::random(6),
            'description' => 'Mix any jaggery up to 3 KG', 'price' => 0, 'active' => true,
            'free_delivery' => true, 'type' => 'flexible_weight', 'target_weight_kg' => 3,
            'pricing_method' => 'item_total', 'discount_value' => null,
            'created_at' => now(), 'updated_at' => now(),
        ], $overrides));
        foreach ([$this->jhola, $this->jholaHalf, $this->gol, $this->foil, $this->family] as $variantId) {
            DB::table('combo_offer_items')->insert([
                'combo_offer_id' => $id, 'variant_id' => $variantId, 'quantity' => 1,
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }
        return $id;
    }

    private function payload(int $offerId, array $selections, array $extraItems = [], array $extra = []): array {
        return array_merge([
            'idempotency_key' => (string)Str::uuid(), 'name' => 'Combo buyer', 'phone' => '01712345678',
            'address' => 'House 4, Road 5, Dhanmondi', 'district' => 'Dhaka', 'payment_method' => 'cod',
            'items' => array_merge(
                [['flexible_combo_offer_id' => $offerId, 'quantity' => 1, 'selections' => $selections]],
                $extraItems
            ),
        ], $extra);
    }

    private function sel(int $variantId, int $quantity): array {
        return ['variant_id' => $variantId, 'quantity' => $quantity];
    }

    // Case 1: same jaggery × 3 KG.
    public function test_same_jaggery_three_kg_gets_free_delivery(): void {
        $offerId = $this->flexibleOffer();
        $payload = $this->payload($offerId, [$this->sel($this->jhola, 3)]);

        $this->postJson('/api/quote', $payload)->assertOk()
            ->assertJsonPath('subtotal', 120000)->assertJsonPath('delivery_charge', 0)->assertJsonPath('total', 120000);
        $this->assertDatabaseCount('orders', 0);

        $this->postJson('/api/orders', $payload)->assertOk()
            ->assertJsonPath('subtotal', 120000)->assertJsonPath('delivery_charge', 0)->assertJsonPath('total', 120000);
    }

    // Case 2: 2 KG + 1 KG across two products.
    public function test_two_kg_plus_one_kg_combination_gets_free_delivery(): void {
        $offerId = $this->flexibleOffer();
        $this->postJson('/api/quote', $this->payload($offerId, [$this->sel($this->jhola, 2), $this->sel($this->gol, 1)]))
            ->assertOk()->assertJsonPath('subtotal', 125000)
            ->assertJsonPath('delivery_charge', 0)->assertJsonPath('total', 125000);
    }

    // Case 3: three different products × 1 KG (one with a Bengali variant name).
    public function test_three_products_one_kg_each_gets_free_delivery(): void {
        $offerId = $this->flexibleOffer();
        $this->postJson('/api/quote', $this->payload($offerId, [
            $this->sel($this->jhola, 1), $this->sel($this->gol, 1), $this->sel($this->foil, 1),
        ]))->assertOk()->assertJsonPath('subtotal', 135000)
            ->assertJsonPath('delivery_charge', 0)->assertJsonPath('total', 135000);
    }

    // Fractional weights (0.5 KG units) and the explicit weight_kg column.
    public function test_fractional_and_column_weights_can_complete_the_target(): void {
        $offerId = $this->flexibleOffer();
        $this->postJson('/api/quote', $this->payload($offerId, [$this->sel($this->jholaHalf, 2), $this->sel($this->jhola, 2)]))
            ->assertOk()->assertJsonPath('delivery_charge', 0);
        $this->postJson('/api/quote', $this->payload($offerId, [$this->sel($this->family, 2)]))
            ->assertOk()->assertJsonPath('subtotal', 120000)->assertJsonPath('delivery_charge', 0);
    }

    // Case 4: below 3 KG is rejected for quote and order.
    public function test_below_target_weight_is_rejected(): void {
        $offerId = $this->flexibleOffer();
        $payload = $this->payload($offerId, [$this->sel($this->jhola, 2)]);
        $this->postJson('/api/quote', $payload)->assertUnprocessable()
            ->assertJsonPath('message', 'Please select exactly 3 KG of jaggery to unlock free delivery.');
        $this->postJson('/api/orders', $payload)->assertUnprocessable();
        $this->assertDatabaseCount('orders', 0);
    }

    // Case 5: above 3 KG is rejected.
    public function test_above_target_weight_is_rejected(): void {
        $offerId = $this->flexibleOffer();
        $this->postJson('/api/quote', $this->payload($offerId, [$this->sel($this->jhola, 4)]))
            ->assertUnprocessable()->assertJsonPath('message', 'The combo cannot exceed 3 KG.');
        $this->postJson('/api/quote', $this->payload($offerId, [$this->sel($this->jhola, 2), $this->sel($this->gol, 2)]))
            ->assertUnprocessable();
        $this->assertDatabaseCount('orders', 0);
    }

    // Case 6: an eligible variant without stock cannot be ordered.
    public function test_out_of_stock_eligible_variant_is_rejected(): void {
        $offerId = $this->flexibleOffer();
        DB::table('variants')->where('id', $this->gol)->update(['physical' => 0]);
        $payload = $this->payload($offerId, [$this->sel($this->jhola, 2), $this->sel($this->gol, 1)]);
        $this->postJson('/api/quote', $payload)->assertUnprocessable();
        $this->postJson('/api/orders', $payload)->assertUnprocessable();
        $this->assertDatabaseCount('orders', 0);

        // A deactivated eligible variant is rejected as well.
        DB::table('variants')->where('id', $this->gol)->update(['physical' => 10, 'active' => false]);
        $this->postJson('/api/quote', $payload)->assertUnprocessable();
    }

    // Case 7: a variant that is not on the eligible list is rejected server-side.
    public function test_ineligible_variant_tampering_is_rejected(): void {
        $offerId = $this->flexibleOffer();
        $payload = $this->payload($offerId, [$this->sel($this->jhola, 2), $this->sel($this->honey, 1)]);
        $this->postJson('/api/quote', $payload)->assertUnprocessable();
        $this->postJson('/api/orders', $payload)->assertUnprocessable();
        $this->assertDatabaseCount('orders', 0);
    }

    // Case 8: prices sent by the client are ignored; the server recomputes.
    public function test_client_supplied_prices_are_ignored(): void {
        $offerId = $this->flexibleOffer();
        $payload = $this->payload($offerId, [
            ['variant_id' => $this->jhola, 'quantity' => 2, 'price' => 1],
            ['variant_id' => $this->gol, 'quantity' => 1, 'price' => 1],
        ], [], ['delivery_charge' => 999999]);
        $payload['items'][0]['price'] = 1;
        $this->postJson('/api/quote', $payload)->assertOk()
            ->assertJsonPath('subtotal', 125000)->assertJsonPath('total', 125000);
        $this->postJson('/api/orders', $payload)->assertOk()
            ->assertJsonPath('subtotal', 125000)->assertJsonPath('total', 125000);
        $this->assertDatabaseHas('order_items', ['variant_id' => $this->jhola, 'price' => 40000]);
    }

    // Case 9 + 13: a mixed order keeps the standard delivery fee for the
    // non-combo items; the combo is not charged twice and the whole order
    // is not silently made free.
    public function test_mixed_order_charges_standard_delivery_for_non_combo_items(): void {
        $offerId = $this->flexibleOffer();
        $payload = $this->payload($offerId, [$this->sel($this->jhola, 2), $this->sel($this->gol, 1)],
            [['variant_id' => $this->honey, 'quantity' => 1]]);
        $this->postJson('/api/quote', $payload)->assertOk()
            ->assertJsonPath('subtotal', 155000)->assertJsonPath('delivery_charge', 5000)
            ->assertJsonPath('total', 160000);
        $this->postJson('/api/orders', $payload)->assertOk()
            ->assertJsonPath('delivery_charge', 5000)->assertJsonPath('total', 160000);
    }

    // Case 13 (combo-only): delivery is ৳0 and the total is the item total.
    public function test_combo_only_order_has_zero_delivery(): void {
        $offerId = $this->flexibleOffer();
        $order = $this->postJson('/api/orders', $this->payload($offerId, [$this->sel($this->foil, 3)]))
            ->assertOk()->assertJsonPath('delivery_charge', 0);
        $this->assertDatabaseHas('orders', ['reference' => $order->json('reference'), 'delivery_charge' => 0, 'total' => 150000]);
    }

    // Case 15: stock is reserved for every selected variant separately.
    public function test_stock_is_reserved_for_each_selected_variant(): void {
        $offerId = $this->flexibleOffer();
        $order = $this->postJson('/api/orders', $this->payload($offerId, [$this->sel($this->jhola, 2), $this->sel($this->gol, 1)]))
            ->assertOk();
        $orderId = DB::table('orders')->where('reference', $order->json('reference'))->value('id');
        $this->assertDatabaseHas('variants', ['id' => $this->jhola, 'reserved' => 2]);
        $this->assertDatabaseHas('variants', ['id' => $this->gol, 'reserved' => 1]);
        $this->assertDatabaseHas('order_items', ['order_id' => $orderId, 'variant_id' => $this->jhola, 'quantity' => 2, 'combo_offer_id' => $offerId, 'combo_offer_name' => 'Choose Any 3 KG Jaggery']);
        $this->assertDatabaseHas('order_items', ['order_id' => $orderId, 'variant_id' => $this->gol, 'quantity' => 1, 'combo_offer_id' => $offerId]);
    }

    // An inactive flexible offer cannot be ordered.
    public function test_inactive_flexible_offer_is_rejected(): void {
        $offerId = $this->flexibleOffer(['active' => false]);
        $this->postJson('/api/quote', $this->payload($offerId, [$this->sel($this->jhola, 3)]))->assertUnprocessable();
        $this->assertDatabaseCount('orders', 0);
    }

    // A flexible offer id sent through the fixed-combo field (and vice
    // versa) must not validate: the two types stay separate.
    public function test_flexible_offer_cannot_be_ordered_as_a_fixed_combo(): void {
        $offerId = $this->flexibleOffer();
        $payload = $this->payload($offerId, [$this->sel($this->jhola, 3)]);
        $payload['items'] = [['combo_offer_id' => $offerId, 'quantity' => 1]];
        $this->postJson('/api/quote', $payload)->assertUnprocessable();
    }

    // Pricing methods: fixed price, discount amount, discount percent.
    public function test_pricing_methods_are_applied_server_side(): void {
        $fixed = $this->flexibleOffer(['pricing_method' => 'fixed_price', 'price' => 100000]);
        $this->postJson('/api/quote', $this->payload($fixed, [$this->sel($this->jhola, 1), $this->sel($this->gol, 1), $this->sel($this->foil, 1)]))
            ->assertOk()->assertJsonPath('subtotal', 100000)->assertJsonPath('combo_discount', 35000)
            ->assertJsonPath('delivery_charge', 0)->assertJsonPath('total', 100000);

        $percent = $this->flexibleOffer(['pricing_method' => 'discount_percent', 'discount_value' => 10]);
        $this->postJson('/api/quote', $this->payload($percent, [$this->sel($this->jhola, 3)]))
            ->assertOk()->assertJsonPath('subtotal', 108000)->assertJsonPath('combo_discount', 12000)
            ->assertJsonPath('total', 108000);

        $amount = $this->flexibleOffer(['pricing_method' => 'discount_amount', 'discount_value' => 20000]);
        $this->postJson('/api/quote', $this->payload($amount, [$this->sel($this->jhola, 3)]))
            ->assertOk()->assertJsonPath('subtotal', 100000)->assertJsonPath('combo_discount', 20000)
            ->assertJsonPath('total', 100000);
    }

    // Admin: create a flexible offer, see resolved weights, public payload.
    public function test_admin_can_create_flexible_offer_and_public_payload_lists_weights(): void {
        $this->actingAs(User::factory()->create());
        $created = $this->postJson('/api/admin/combo-offers', [
            'name' => 'Choose Any 3 KG Jaggery', 'description' => 'Build your own',
            'type' => 'flexible_weight', 'target_weight_kg' => 3, 'pricing_method' => 'item_total',
            'active' => true, 'free_delivery' => true,
            'items' => [['variant_id' => $this->jhola], ['variant_id' => $this->gol], ['variant_id' => $this->foil]],
        ])->assertCreated()->assertJsonPath('type', 'flexible_weight')
            ->assertJsonPath('target_weight_kg', 3)
            ->assertJsonPath('items.0.weight_kg', 1);
        $id = $created->json('id');
        $this->assertDatabaseHas('combo_offers', ['id' => $id, 'type' => 'flexible_weight', 'price' => 0]);

        $public = collect($this->getJson('/api/combo-offers')->assertOk()->json());
        $offer = $public->firstWhere('id', $id);
        $this->assertNotNull($offer);
        $this->assertSame('flexible_weight', $offer['type']);
        $this->assertEquals(3, $offer['targetWeightKg']);
        $this->assertTrue($offer['freeDelivery']);
        $this->assertEquals(1, collect($offer['items'])->firstWhere('variantId', $this->jhola)['weightKg']);
    }

    // Admin: an eligible variant with no determinable weight is rejected.
    public function test_admin_cannot_make_weightless_variant_eligible(): void {
        $this->actingAs(User::factory()->create());
        $productId = DB::table('products')->insertGetId(['name' => 'Mystery Gur', 'slug' => 'mystery-gur', 'category_id' => DB::table('categories')->value('id')]);
        $weightless = DB::table('variants')->insertGetId(['product_id' => $productId, 'name' => 'Standard', 'sku' => 'MYS-STD', 'price' => 10000, 'physical' => 5]);
        $this->postJson('/api/admin/combo-offers', [
            'name' => 'Bad flexible combo', 'type' => 'flexible_weight', 'target_weight_kg' => 3,
            'items' => [['variant_id' => $weightless]],
        ])->assertUnprocessable();
        $this->assertDatabaseCount('combo_offers', 0);
    }

    // Case 14 (API side): the admin order detail carries the combo
    // breakdown — total weight and the free-delivery reason.
    public function test_admin_order_detail_shows_flexible_combo_breakdown(): void {
        $offerId = $this->flexibleOffer();
        $order = $this->postJson('/api/orders', $this->payload($offerId, [$this->sel($this->jhola, 2), $this->sel($this->gol, 1)]))
            ->assertOk();
        $orderId = DB::table('orders')->where('reference', $order->json('reference'))->value('id');

        $this->actingAs(User::factory()->create());
        $this->getJson('/api/admin/orders/' . $orderId)->assertOk()
            ->assertJsonPath('combos.' . $offerId . '.type', 'flexible_weight')
            ->assertJsonPath('combos.' . $offerId . '.name', 'Choose Any 3 KG Jaggery')
            ->assertJsonPath('combos.' . $offerId . '.total_weight_kg', 3)
            ->assertJsonPath('combos.' . $offerId . '.free_delivery_reason', 'Free delivery — 3 KG jaggery combo completed.');
    }
}
