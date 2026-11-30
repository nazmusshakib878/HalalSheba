<?php
namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class ComboOfferTest extends TestCase {
    use RefreshDatabase;

    private function variants(): array {
        $category = DB::table('categories')->insertGetId(['name'=>'Food','slug'=>'food']);
        $first = DB::table('products')->insertGetId(['name'=>'Honey','slug'=>'honey','category_id'=>$category]);
        $second = DB::table('products')->insertGetId(['name'=>'Ghee','slug'=>'ghee','category_id'=>$category]);
        $honey = DB::table('variants')->insertGetId(['product_id'=>$first,'name'=>'500g','sku'=>'HONEY-500','price'=>50000,'regular_price'=>60000,'physical'=>8]);
        $ghee = DB::table('variants')->insertGetId(['product_id'=>$second,'name'=>'250g','sku'=>'GHEE-250','price'=>40000,'regular_price'=>45000,'physical'=>6]);
        return [$honey,$ghee];
    }

    private function combo(int $honey, int $ghee, int $price = 75000, bool $active = true): int {
        $id = DB::table('combo_offers')->insertGetId([
            'name'=>'Honey & Ghee Set','slug'=>'honey-ghee-set','description'=>'Everyday essentials',
            'price'=>$price,'active'=>$active,'created_at'=>now(),'updated_at'=>now(),
        ]);
        DB::table('combo_offer_items')->insert([
            ['combo_offer_id'=>$id,'variant_id'=>$honey,'quantity'=>1,'created_at'=>now(),'updated_at'=>now()],
            ['combo_offer_id'=>$id,'variant_id'=>$ghee,'quantity'=>2,'created_at'=>now(),'updated_at'=>now()],
        ]);
        return $id;
    }

    private function comboOrder(int $comboId): array {
        return ['idempotency_key'=>(string)\Illuminate\Support\Str::uuid(),'name'=>'Combo buyer','phone'=>'01712345678',
            'address'=>'House 4, Road 5, Dhanmondi','district'=>'Dhaka','payment_method'=>'cod',
            'items'=>[['combo_offer_id'=>$comboId,'quantity'=>1,'price'=>1]]];
    }

    public function test_admin_combo_offer_routes_require_authentication(): void {
        $this->getJson('/api/admin/combo-offers')->assertUnauthorized();
        $this->postJson('/api/admin/combo-offers',[])->assertUnauthorized();
        $this->deleteJson('/api/admin/combo-offers/1')->assertUnauthorized();
    }

    public function test_admin_can_delete_combo_offer_without_losing_order_history(): void {
        [$honey,$ghee] = $this->variants();
        $comboId = $this->combo($honey, $ghee);
        $customerId = DB::table('customers')->insertGetId(['name'=>'Combo buyer','phone'=>'01712345678','address'=>'House 4','created_at'=>now(),'updated_at'=>now()]);
        DB::table('order_items')->insert([
            'order_id'=>DB::table('orders')->insertGetId(['reference'=>\Illuminate\Support\Str::uuid(),'idempotency_key'=>\Illuminate\Support\Str::uuid(),'customer_id'=>$customerId,'address'=>'House 4','district'=>'Dhaka','subtotal'=>75000,'total'=>75000,'created_at'=>now(),'updated_at'=>now()]),
            'variant_id'=>$honey,'name'=>'Honey','variant'=>'500g','sku'=>'HONEY-500','quantity'=>1,'price'=>50000,'cost'=>25000,'combo_offer_id'=>$comboId,'combo_offer_name'=>'Honey & Ghee Set','created_at'=>now(),'updated_at'=>now(),
        ]);
        $this->actingAs(User::factory()->create());

        $this->deleteJson('/api/admin/combo-offers/'.$comboId)->assertOk()->assertJsonPath('deleted', true);

        $this->assertDatabaseHas('combo_offers', ['id'=>$comboId,'active'=>0]);
        $this->assertDatabaseHas('order_items', ['combo_offer_id'=>$comboId,'combo_offer_name'=>'Honey & Ghee Set']);
        $this->getJson('/api/combo-offers')->assertOk()->assertExactJson([]);
    }

    public function test_admin_cannot_delete_missing_combo_offer(): void {
        $this->actingAs(User::factory()->create());
        $this->deleteJson('/api/admin/combo-offers/999')->assertNotFound();
    }

    public function test_admin_can_save_valid_bundle_and_public_catalog_only_returns_active_offers(): void {
        [$honey,$ghee] = $this->variants();
        $this->actingAs(User::factory()->create());
        $payload = ['name'=>'Honey & Ghee Set','description'=>'Everyday essentials','price'=>75000,'active'=>true,'items'=>[
            ['variant_id'=>$honey,'quantity'=>1],['variant_id'=>$ghee,'quantity'=>2],
        ]];

        $created = $this->postJson('/api/admin/combo-offers',$payload)->assertCreated()
            ->assertJsonPath('name','Honey & Ghee Set')->assertJsonPath('price',75000)
            ->assertJsonPath('items.1.quantity',2);
        $id = $created->json('id');
        $this->assertDatabaseHas('combo_offers',['id'=>$id,'price'=>75000,'active'=>1]);
        $this->getJson('/api/catalog')->assertOk()
            ->assertJsonPath('comboOffers.0.id',$id)
            ->assertJsonPath('comboOffers.0.price',750)
            ->assertJsonPath('comboOffers.0.regularPrice',1300);

        $this->putJson('/api/admin/combo-offers/'.$id,[...$payload,'active'=>false])->assertOk();
        $this->getJson('/api/combo-offers')->assertOk()->assertExactJson([]);
    }

    public function test_new_combo_defaults_to_live_featured_and_uses_uploaded_campaign_image(): void {
        [$honey,$ghee] = $this->variants();
        $this->actingAs(User::factory()->create());
        $image = '/api/media/products/combo-campaign.webp';
        $created = $this->postJson('/api/admin/combo-offers', [
            'name'=>'Honey & Ghee Campaign','price'=>75000,'image'=>$image,
            'items'=>[['variant_id'=>$honey,'quantity'=>1],['variant_id'=>$ghee,'quantity'=>2]],
        ])->assertCreated()->assertJsonPath('active',true)->assertJsonPath('featured',true)->assertJsonPath('image',$image);

        $this->getJson('/api/catalog')->assertOk()
            ->assertJsonPath('comboOffers.0.id',$created->json('id'))
            ->assertJsonPath('comboOffers.0.active',true)
            ->assertJsonPath('comboOffers.0.featured',true)
            ->assertJsonPath('comboOffers.0.image',$image);
    }

    public function test_admin_can_upload_combo_campaign_image_through_the_existing_media_endpoint(): void {
        Storage::fake('public');
        $this->actingAs(User::factory()->create());

        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cP9sAAAAASUVORK5CYII=');
        $response = $this->post('/api/admin/images', ['image'=>UploadedFile::fake()->createWithContent('campaign.png', $png)])->assertOk();
        $url = $response->json('url');
        $this->assertStringStartsWith('/api/media/products/', $url);
        Storage::disk('public')->assertExists('products/'.basename($url));
    }

    public function test_combo_offer_rejects_one_component_duplicate_variants_and_price_above_current_value(): void {
        [$honey,$ghee] = $this->variants();
        $this->actingAs(User::factory()->create());
        $base = ['name'=>'Invalid bundle','price'=>80000,'active'=>true];

        $this->postJson('/api/admin/combo-offers',[...$base,'items'=>[['variant_id'=>$honey,'quantity'=>1]]])->assertUnprocessable();
        $this->postJson('/api/admin/combo-offers',[...$base,'items'=>[['variant_id'=>$honey,'quantity'=>1],['variant_id'=>$honey,'quantity'=>2]]])->assertUnprocessable();
        $this->postJson('/api/admin/combo-offers',[...$base,'price'=>130001,'items'=>[['variant_id'=>$honey,'quantity'=>1],['variant_id'=>$ghee,'quantity'=>2]]])->assertUnprocessable();
        $this->assertDatabaseCount('combo_offers',0);
    }

    public function test_combo_offer_requires_a_price_when_free_delivery_is_not_selected(): void {
        [$honey,$ghee] = $this->variants();
        $this->actingAs(User::factory()->create());

        $this->postJson('/api/admin/combo-offers',[
            'name'=>'Unpriced bundle','items'=>[
                ['variant_id'=>$honey,'quantity'=>1],['variant_id'=>$ghee,'quantity'=>1],
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors('price');

        $this->assertDatabaseCount('combo_offers',0);
    }

    public function test_combo_quote_and_order_use_server_price_and_reserve_every_component(): void {
        [$honey,$ghee] = $this->variants();
        $comboId = $this->combo($honey,$ghee);
        DB::table('settings')->insert(['key'=>'delivery','value'=>json_encode(['dhaka'=>5000,'outside'=>10000])]);
        $payload = $this->comboOrder($comboId);

        $this->postJson('/api/quote',$payload)->assertOk()
            ->assertJsonPath('subtotal',75000)->assertJsonPath('combo_discount',55000)
            ->assertJsonPath('discount',0)->assertJsonPath('delivery_charge',5000)->assertJsonPath('total',80000);
        $this->assertDatabaseHas('variants',['id'=>$honey,'reserved'=>0]);
        $this->assertDatabaseCount('orders',0);

        $order = $this->postJson('/api/orders',$payload)->assertOk()
            ->assertJsonPath('subtotal',130000)->assertJsonPath('discount',55000)->assertJsonPath('total',80000);
        $this->assertDatabaseHas('variants',['id'=>$honey,'reserved'=>1]);
        $this->assertDatabaseHas('variants',['id'=>$ghee,'reserved'=>2]);
        $this->assertDatabaseHas('order_items',['order_id'=>DB::table('orders')->where('reference',$order->json('reference'))->value('id'),'variant_id'=>$honey,'quantity'=>1,'combo_offer_id'=>$comboId,'combo_offer_name'=>'Honey & Ghee Set']);
        $this->assertDatabaseHas('order_items',['variant_id'=>$ghee,'quantity'=>2,'combo_offer_id'=>$comboId]);
    }

    public function test_combo_can_waive_delivery_without_discounting_the_items(): void {
        [$honey,$ghee] = $this->variants();
        DB::table('settings')->insert(['key'=>'delivery','value'=>json_encode(['dhaka'=>5000,'outside'=>10000])]);
        $this->actingAs(User::factory()->create());
        $payload = ['name'=>'Honey & Ghee Free Delivery','active'=>true,'featured'=>false,'free_delivery'=>true,'items'=>[
            ['variant_id'=>$honey,'quantity'=>1],['variant_id'=>$ghee,'quantity'=>2],
        ]];
        $saved = $this->postJson('/api/admin/combo-offers',$payload)->assertCreated()
            ->assertJsonPath('free_delivery',true)->assertJsonPath('price',130000);
        $comboId = $saved->json('id');
        $this->getJson('/api/combo-offers')->assertOk()
            ->assertJsonPath('0.freeDelivery',true)
            ->assertJsonPath('0.price',1300)
            ->assertJsonPath('0.regularPrice',1300);

        $this->postJson('/api/quote',$this->comboOrder($comboId))->assertOk()
            ->assertJsonPath('combo_discount',0)->assertJsonPath('discount',0)
            ->assertJsonPath('delivery_charge',0)->assertJsonPath('total',130000);
    }

    public function test_combo_quote_rejects_disabled_offer_insufficient_stock_and_price_that_is_no_longer_discounted(): void {
        [$honey,$ghee] = $this->variants();
        $comboId = $this->combo($honey,$ghee);
        $payload = $this->comboOrder($comboId);

        DB::table('variants')->where('id',$ghee)->update(['physical'=>1]);
        $this->postJson('/api/quote',$payload)->assertUnprocessable();
        DB::table('variants')->where('id',$ghee)->update(['physical'=>6]);
        DB::table('combo_offers')->where('id',$comboId)->update(['active'=>false]);
        $this->postJson('/api/quote',$payload)->assertUnprocessable();
        DB::table('combo_offers')->where('id',$comboId)->update(['active'=>true]);
        DB::table('variants')->where('id',$honey)->update(['price'=>20000]);
        DB::table('variants')->where('id',$ghee)->update(['price'=>20000]);
        $this->postJson('/api/quote',$payload)->assertUnprocessable();
        $this->assertDatabaseCount('orders',0);
    }

    public function test_combo_is_not_listed_or_orderable_when_any_saved_component_is_disabled(): void {
        [$honey,$ghee] = $this->variants();
        $category = DB::table('products')->where('id', DB::table('variants')->where('id',$ghee)->value('product_id'))->value('category_id');
        $thirdProduct = DB::table('products')->insertGetId(['name'=>'Tea','slug'=>'tea','category_id'=>$category]);
        $tea = DB::table('variants')->insertGetId(['product_id'=>$thirdProduct,'name'=>'100g','sku'=>'TEA-100','price'=>20000,'physical'=>5]);
        $comboId = $this->combo($honey,$ghee);
        DB::table('combo_offer_items')->insert(['combo_offer_id'=>$comboId,'variant_id'=>$tea,'quantity'=>1,'created_at'=>now(),'updated_at'=>now()]);
        DB::table('variants')->where('id',$tea)->update(['active'=>false]);

        $this->getJson('/api/combo-offers')->assertOk()->assertExactJson([]);
        $this->postJson('/api/quote',$this->comboOrder($comboId))->assertUnprocessable();
        $this->assertDatabaseCount('orders',0);
    }
}
