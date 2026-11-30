<?php
namespace Tests\Feature;
use Tests\TestCase;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use App\Models\User;
use App\Services\{InventoryService,OrderService};
class CommerceTest extends TestCase {
    use RefreshDatabase;
    private function fixture():array {
        $cat=DB::table('categories')->insertGetId(['name'=>'Oil','slug'=>'oil']);
        $p=DB::table('products')->insertGetId(['name'=>'Mustard oil','slug'=>'mustard-oil','category_id'=>$cat]);
        $v=DB::table('variants')->insertGetId(['product_id'=>$p,'name'=>'1L','sku'=>'OIL-1','price'=>33000,'cost'=>20000,'physical'=>20]);
        return [$p,$v,$cat];
    }
    private function order(int $v):array {return ['idempotency_key'=>(string)Str::uuid(),'name'=>'Test buyer','phone'=>'01712345678','address'=>'Test address','district'=>'Dhaka','payment_method'=>'cod','items'=>[['variant_id'=>$v,'quantity'=>3]]];}
    public function test_private_endpoints_require_authentication():void {
        foreach(['products','inventory','orders','reports','settings','staff','audit','manage/customers'] as $path) $this->getJson('/api/admin/'.$path)->assertUnauthorized();
    }
    public function test_staff_cannot_change_settings_or_manage_admins():void {
        $user=User::factory()->create(['role'=>'admin']);$this->actingAs($user);
        $this->putJson('/api/admin/settings/delivery',['dhaka'=>5000,'outside'=>10000])->assertForbidden();
        $this->getJson('/api/admin/staff')->assertForbidden();
    }
    public function test_public_catalog_never_exposes_private_values():void {
        $this->fixture();$response=$this->getJson('/api/catalog')->assertOk();
        $product=$response->json('products.0');$this->assertArrayNotHasKey('cost',$product);$this->assertArrayNotHasKey('legacy',$product);
        $variant=$product['variants'][0];$this->assertArrayNotHasKey('cost',$variant);$this->assertArrayNotHasKey('physical',$variant);$this->assertEquals(330,$variant['price']);
    }
    public function test_restock_adds_and_cannot_reduce_below_reserved():void {
        [, $v]=$this->fixture();$service=app(InventoryService::class);
        $service->adjust($v,['type'=>'add','quantity'=>30,'reason'=>'Stock received']);
        $this->assertDatabaseHas('variants',['id'=>$v,'physical'=>50,'received'=>30]);
        DB::table('variants')->where('id',$v)->update(['reserved'=>10]);
        $this->actingAs(User::factory()->create());
        $this->postJson('/api/admin/inventory/'.$v,['type'=>'reduce','quantity'=>45,'reason'=>'Invalid decrease'])->assertUnprocessable();
        $this->assertDatabaseHas('variants',['id'=>$v,'physical'=>50]);
    }
    public function test_order_is_authoritative_idempotent_and_releases_on_cancellation():void {
        [, $v]=$this->fixture();DB::table('settings')->insert(['key'=>'delivery','value'=>json_encode(['dhaka'=>6000,'outside'=>12000])]);$payload=$this->order($v);$payload['total']=1;$payload['items'][0]['price']=1;
        $first=$this->postJson('/api/orders',$payload)->assertOk();
        $this->assertEquals(105000,$first->json('total'));
        $this->postJson('/api/orders',$payload)->assertOk()->assertJsonPath('reference',$first->json('reference'));
        $this->assertDatabaseCount('orders',1);$this->assertDatabaseHas('variants',['id'=>$v,'reserved'=>3,'physical'=>20]);
        $o=DB::table('orders')->first();$s=app(OrderService::class);$s->transition($o->id,['status'=>'cancelled','reason'=>'Customer cancelled']);
        $s->transition($o->id,['status'=>'cancelled','reason'=>'Duplicate action']);
        $this->assertDatabaseHas('variants',['id'=>$v,'reserved'=>0,'physical'=>20]);
    }
    public function test_shipment_consumes_once_return_restores_once():void {
        [, $v]=$this->fixture();$s=app(OrderService::class);$o=$s->create($this->order($v));
        foreach(['confirmed','processing','packed','shipped','shipped'] as $status) $s->transition($o->id,['status'=>$status,'reason'=>'Verified operation']);
        $this->assertDatabaseHas('variants',['id'=>$v,'physical'=>17,'reserved'=>0,'sold'=>3]);
        foreach(['returned','returned'] as $status)$s->transition($o->id,['status'=>$status,'reason'=>'Goods received back']);
        $this->assertDatabaseHas('variants',['id'=>$v,'physical'=>20,'reserved'=>0,'sold'=>0]);
    }
    public function test_overselling_and_inactive_products_are_rejected():void {
        [$p,$v]=$this->fixture();$d=$this->order($v);$d['items'][0]['quantity']=21;
        $this->postJson('/api/orders',$d)->assertUnprocessable();$this->assertDatabaseCount('orders',0);
        DB::table('products')->where('id',$p)->update(['deleted_at'=>now()]);$d['items'][0]['quantity']=1;
        $this->postJson('/api/orders',$d)->assertUnprocessable();$this->getJson('/api/catalog')->assertJsonCount(0,'products');
    }
    public function test_product_create_price_edit_archive_restore_and_duplicate():void {
        [,$v,$cat]=$this->fixture();$this->actingAs(User::factory()->create());
        $data=['name'=>'Honey','slug'=>'honey','category_id'=>$cat,'features'=>['Pure'],'images'=>[],'tags'=>[], 'active'=>true,'variants'=>[['name'=>'1kg','sku'=>'HONEY-1','price'=>60000,'cost'=>40000,'low_stock_threshold'=>5]]];
        $created=$this->postJson('/api/admin/products',$data)->assertOk();$id=$created->json('id');
        $data['variants'][0]['id']=$created->json('variants.0.id');$data['variants'][0]['price']=65000;
        $this->putJson('/api/admin/products/'.$id,$data)->assertOk()->assertJsonPath('variants.0.price',65000);
        $this->postJson('/api/admin/products/'.$id.'/action',['action'=>'archive'])->assertOk();
        $this->assertNotNull(DB::table('products')->where('id',$id)->value('deleted_at'));
        $this->postJson('/api/admin/products/'.$id.'/action',['action'=>'restore'])->assertOk();
        $this->assertDatabaseHas('products',['id'=>$id,'active'=>false,'deleted_at'=>null]);
        $this->postJson('/api/admin/products/'.$id.'/action',['action'=>'duplicate'])->assertOk()->assertJsonPath('variants.0.physical',0);
    }
    public function test_admin_can_configure_free_delivery_quantity_for_one_variant_and_catalog_exposes_it():void {
        [,$v,$cat]=$this->fixture();$this->actingAs(User::factory()->create());
        $data=['name'=>'Comb Honey','slug'=>'comb-honey','category_id'=>$cat,'features'=>[],'images'=>[],'tags'=>[],'active'=>true,'variants'=>[
            ['name'=>'500g','sku'=>'COMB-HONEY-500','price'=>35000,'cost'=>20000,'low_stock_threshold'=>5,'free_delivery'=>false],
            ['name'=>'1kg','sku'=>'COMB-HONEY-1KG','price'=>65000,'cost'=>40000,'low_stock_threshold'=>5,'free_delivery'=>false,'free_delivery_min_quantity'=>2],
        ]];
        $saved=$this->postJson('/api/admin/products',$data)->assertOk();
        $this->assertFalse($saved->json('variants.0.free_delivery'));
        $this->assertSame(2,$saved->json('variants.1.free_delivery_min_quantity'));
        $catalog=$this->getJson('/api/catalog')->assertOk();
        $product=collect($catalog->json('products'))->firstWhere('name','Comb Honey');
        $this->assertFalse($product['variants'][0]['freeDelivery']);
        $this->assertTrue($product['variants'][1]['freeDelivery']);
        $this->assertSame(2,$product['variants'][1]['freeDeliveryMinQuantity']);
    }

    public function test_free_delivery_only_applies_when_order_contains_a_qualifying_variant():void {
        [$product,$freeVariant]=$this->fixture();
        $regularVariant=DB::table('variants')->insertGetId(['product_id'=>$product,'name'=>'500g','sku'=>'OIL-500','price'=>20000,'cost'=>12000,'physical'=>20]);
        DB::table('variants')->where('id',$freeVariant)->update(['free_delivery_min_quantity'=>1]);
        DB::table('settings')->insert(['key'=>'delivery','value'=>json_encode(['dhaka'=>6000,'outside'=>12000,'districts'=>['Dhaka'=>6000,'Satkhira'=>12000],'free_above'=>null])]);

        $regular=$this->order($regularVariant);$regular['items'][0]['quantity']=1;
        $this->postJson('/api/quote',$regular)->assertOk()->assertJsonPath('delivery_charge',6000);

        $qualified=$this->order($freeVariant);$qualified['items'][0]['quantity']=1;
        $qualified['district']='Satkhira';
        $this->postJson('/api/quote',$qualified)->assertOk()->assertJsonPath('delivery_charge',0);
        $qualified['items'][]=['variant_id'=>$regularVariant,'quantity'=>1];
        $this->postJson('/api/orders',$qualified)->assertOk()->assertJsonPath('delivery_charge',0)->assertJsonPath('total',53000);
    }

    public function test_variant_free_delivery_starts_at_configured_quantity_without_changing_product_price():void {
        [,$variant]=$this->fixture();
        DB::table('variants')->where('id',$variant)->update(['free_delivery_min_quantity'=>2]);
        DB::table('settings')->insert(['key'=>'delivery','value'=>json_encode(['dhaka'=>6000,'outside'=>12000])]);
        $one=$this->order($variant);$one['items'][0]['quantity']=1;
        $this->postJson('/api/quote',$one)->assertOk()->assertJsonPath('delivery_charge',6000)->assertJsonPath('discount',0)->assertJsonPath('total',39000);
        $two=$this->order($variant);$two['items'][0]['quantity']=2;
        $this->postJson('/api/quote',$two)->assertOk()->assertJsonPath('delivery_charge',0)->assertJsonPath('discount',0)->assertJsonPath('subtotal',66000)->assertJsonPath('total',66000);
        $this->postJson('/api/orders',$two)->assertOk()->assertJsonPath('delivery_charge',0)->assertJsonPath('discount',0)->assertJsonPath('total',66000);
        $split=$this->order($variant);$split['items']=[['variant_id'=>$variant,'quantity'=>1],['variant_id'=>$variant,'quantity'=>1]];
        $this->postJson('/api/quote',$split)->assertOk()->assertJsonPath('delivery_charge',0)->assertJsonPath('discount',0);
    }
    public function test_quote_does_not_consume_coupon_or_stock():void {
        [,$v]=$this->fixture();DB::table('coupons')->insert(['code'=>'SAVE10','type'=>'percent','value'=>10,'usage_limit'=>1]);
        $d=$this->order($v);$d['coupon']='SAVE10';$this->postJson('/api/quote',$d)->assertOk()->assertJsonPath('discount',9900);
        $this->assertDatabaseHas('coupons',['code'=>'SAVE10','used'=>0]);$this->assertDatabaseHas('variants',['id'=>$v,'reserved'=>0]);
    }

    public function test_delivery_quote_and_order_use_configured_district_rates_and_free_threshold():void {
        [, $v]=$this->fixture();
        DB::table('settings')->insert(['key'=>'delivery','value'=>json_encode(['dhaka'=>6000,'outside'=>12000,'districts'=>['Dhaka'=>6000,'Satkhira'=>12000],'free_above'=>null])]);
        $d=$this->order($v);$d['items'][0]['quantity']=1;
        $this->postJson('/api/quote',$d)->assertOk()->assertJsonPath('delivery_charge',6000);
        $d['district']='Satkhira';
        $this->postJson('/api/quote',$d)->assertOk()->assertJsonPath('delivery_charge',12000);
        DB::table('settings')->where('key','delivery')->update(['value'=>json_encode(['dhaka'=>6000,'outside'=>12000,'districts'=>['Dhaka'=>6000,'Satkhira'=>12000],'free_above'=>100000])]);
        $d['district']='Dhaka';$d['items'][0]['quantity']=1;
        $this->postJson('/api/quote',$d)->assertOk()->assertJsonPath('delivery_charge',6000);
        $d['items'][0]['quantity']=4;
        $this->postJson('/api/quote',$d)->assertOk()->assertJsonPath('delivery_charge',0);
        $d['district']='Satkhira';
        $this->postJson('/api/orders',$d)->assertOk()->assertJsonPath('delivery_charge',0);
    }

    public function test_reservation_is_rechecked_under_variant_lock_and_retry_is_idempotent():void {
        [, $v]=$this->fixture();DB::table('variants')->where('id',$v)->update(['physical'=>1]);
        $d=$this->order($v);$d['items'][0]['quantity']=1;
        $this->postJson('/api/orders',$d)->assertOk();
        $d['idempotency_key']=(string)Str::uuid();
        $this->postJson('/api/orders',$d)->assertUnprocessable();
        $this->assertDatabaseCount('orders',1);
        $this->assertDatabaseHas('variants',['id'=>$v,'physical'=>1,'reserved'=>1]);
    }

    public function test_retry_with_same_idempotency_key_succeeds_even_when_order_reserved_last_stock():void {
        [, $v]=$this->fixture();DB::table('variants')->where('id',$v)->update(['physical'=>1]);
        $d=$this->order($v);$d['items'][0]['quantity']=1;
        $first=$this->postJson('/api/orders',$d)->assertOk();
        $this->postJson('/api/orders',$d)->assertOk()->assertJsonPath('reference',$first->json('reference'));
        $this->assertDatabaseCount('orders',1);
    }

    public function test_order_lines_keep_variant_unit_price_quantity_and_line_total():void {
        [$p,$v]=$this->fixture();DB::table('products')->where('id',$p)->update(['name'=>'চুইঝাল']);
        DB::table('variants')->where('id',$v)->update(['name'=>'চিকন','price'=>80000]);
        $d=$this->order($v);$d['items'][0]['quantity']=2;
        $o=app(OrderService::class)->create($d);
        $line=DB::table('order_items')->where('order_id',$o->id)->first();
        $this->assertSame('চিকন',$line->variant);$this->assertSame(80000,$line->price);$this->assertSame(2,$line->quantity);$this->assertSame(160000,$line->price*$line->quantity);
    }

    public function test_mango_minimum_quantity_is_enforced_for_customer_and_manual_orders():void {
        $cat=DB::table('categories')->insertGetId(['name'=>'Fruit','slug'=>'fruit']);
        $p=DB::table('products')->insertGetId(['name'=>'Mango','slug'=>'satkhira-aam','category_id'=>$cat]);
        $v=DB::table('variants')->insertGetId(['product_id'=>$p,'name'=>'1kg pack','sku'=>'MANGO-1','price'=>12000,'cost'=>0,'physical'=>20]);
        $d=$this->order($v);$d['items'][0]['quantity']=4;
        $this->postJson('/api/orders',$d)->assertUnprocessable();$this->assertDatabaseCount('orders',0);
        $this->actingAs(User::factory()->create());$d['idempotency_key']=(string)Str::uuid();
        $this->postJson('/api/admin/orders',$d)->assertUnprocessable();$this->assertDatabaseCount('orders',0);
        $d['items'][0]['quantity']=5;$d['idempotency_key']=(string)Str::uuid();
        $this->postJson('/api/orders',$d)->assertOk();
        $d['idempotency_key']=(string)Str::uuid();$this->postJson('/api/admin/orders',$d)->assertOk();
        $this->assertDatabaseCount('orders',2);
    }
    public function test_analytics_profit_breakdown_uses_same_paid_delivered_orders_and_marks_unknown_delivery_cost():void {
        [, $v]=$this->fixture();$d=$this->order($v);$d['items'][0]['quantity']=1;
        $o=app(OrderService::class)->create($d);
        DB::table('orders')->where('id',$o->id)->update(['status'=>'delivered','payment_status'=>'paid','delivery_cost'=>0,'refunded_amount'=>0]);
        $response=$this->actingAs(User::factory()->create())->getJson('/api/admin/reports?from='.now()->toDateString().'&to='.now()->toDateString())->assertOk();
        $response->assertJsonPath('revenue',33000)->assertJsonPath('cogs',20000)->assertJsonPath('gross_profit',13000)->assertJsonPath('delivery_fees_collected',0)->assertJsonPath('delivery_cost_unknown_orders',1)->assertJsonPath('estimated_net_profit',13000);
    }

}
