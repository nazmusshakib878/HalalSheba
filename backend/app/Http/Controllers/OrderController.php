<?php
namespace App\Http\Controllers;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Services\OrderService;
class OrderController extends Controller {
    public function index(Request $r) {
        $orders = DB::table('orders')->join('customers','customers.id','=','orders.customer_id')
            ->select('orders.*','customers.name','customers.phone')->orderByDesc('orders.id')->limit(500)->get();

        return $orders->map(function($o) {
            $eval = \App\Services\FraudService::evaluate($o, (object)['name' => $o->name, 'phone' => $o->phone]);
            $o->fraud_risk = $eval['risk_level'];
            $o->fraud_score = $eval['risk_score'];
            $o->fraud_reasons = $eval['reasons'];
            return $o;
        });
    }
    public function detail(int $id) {
        $o = DB::table('orders')->find($id); abort_unless($o, 404);
        $cust = DB::table('customers')->find($o->customer_id);
        $eval = \App\Services\FraudService::evaluate($o, $cust);
        $items = DB::table('order_items')->where('order_id', $id)->get();

        // Combo metadata for the admin order view, keyed by combo_offer_id.
        // For flexible weight-based combos this carries the total weight and
        // the free-delivery reason so the breakdown can be shown next to the
        // component rows (which stay plain order_items, as with fixed combos).
        $combos = [];
        $comboIds = $items->pluck('combo_offer_id')->filter()->unique()->values()->all();
        if ($comboIds) {
            $variantWeights = DB::table('variants')->whereIn('id', $items->pluck('variant_id')->unique()->all())
                ->select('id', 'name', 'weight_kg')->get()->keyBy('id');
            foreach (DB::table('combo_offers')->whereIn('id', $comboIds)->get() as $offer) {
                $comboItems = $items->where('combo_offer_id', $offer->id);
                $meta = [
                    'id' => (int)$offer->id,
                    'name' => $offer->name,
                    'type' => $offer->type ?? 'fixed',
                    'free_delivery' => (bool)($offer->free_delivery ?? false),
                    'subtotal' => (int)$comboItems->sum(fn($item) => (int)$item->price * (int)$item->quantity),
                ];
                if (($offer->type ?? 'fixed') === 'flexible_weight') {
                    $totalWeight = 0.0;
                    foreach ($comboItems as $item) {
                        $variant = $variantWeights[$item->variant_id] ?? null;
                        $weightKg = $variant
                            ? \App\Services\VariantWeight::resolveKg($variant)
                            : \App\Services\VariantWeight::parseKg((string)$item->variant);
                        if ($weightKg !== null) $totalWeight += $weightKg * (int)$item->quantity;
                    }
                    $targetWeight = (float)($offer->target_weight_kg ?? 3);
                    $meta['target_weight_kg'] = $targetWeight;
                    $meta['total_weight_kg'] = round($totalWeight, 3);
                    $meta['free_delivery_reason'] = ((bool)$offer->free_delivery && (int)$o->delivery_charge === 0)
                        ? 'Free delivery — '.\App\Services\VariantWeight::formatKg($targetWeight).' KG jaggery combo completed.'
                        : null;
                }
                $combos[(int)$offer->id] = $meta;
            }
        }

        return [
            'order' => $o,
            'customer' => $cust,
            'items' => $items,
            'combos' => $combos,
            'history' => DB::table('audit_logs')->where('entity', 'order')->where('entity_id', $id)->orderByDesc('id')->get(),
            'fraud' => $eval,
        ];
    }
    public function create(Request $r,OrderService $service) {
        try {
            $d=$r->validate(['idempotency_key'=>'required|uuid','name'=>'required|string|max:255','phone'=>'required|regex:/^\+?[0-9]{10,15}$/',
                'email'=>'nullable|email','address'=>'required|string|max:2000','district'=>'required|string|max:100',
                'order_for'=>'nullable|in:self,someone-else',
                'recipient_name'=>'required_if:order_for,someone-else|nullable|string|max:255',
                'recipient_phone'=>'required_if:order_for,someone-else|nullable|regex:/^\+?[0-9]{10,15}$/',
                'note'=>'nullable|string|max:2000','payment_method'=>'required|in:cod,bkash',
                'bkash_sender_number'=>'nullable|string|max:20','bkash_trxid'=>'required_if:payment_method,bkash|nullable|string|max:100',
                'advance_amount'=>'nullable|integer|min:0',
                'source'=>'nullable|in:phone,whatsapp,manual,web',
                'coupon'=>'nullable|string|max:100','items'=>'required|array|min:1|max:100','items.*.variant_id'=>'nullable|integer',
                'items.*.combo_offer_id'=>'nullable|integer','items.*.quantity'=>'required|integer|min:1|max:10000',
                'items.*.flexible_combo_offer_id'=>'nullable|integer','items.*.selections'=>'nullable|array|max:20',
                'items.*.selections.*.variant_id'=>'nullable|integer','items.*.selections.*.quantity'=>'nullable|integer|min:1|max:100']);

            foreach ($d['items'] as $item) {
                $kinds = (isset($item['variant_id']) ? 1 : 0) + (isset($item['combo_offer_id']) ? 1 : 0) + (isset($item['flexible_combo_offer_id']) ? 1 : 0);
                abort_unless($kinds === 1, 422, 'Each order line must contain exactly one product variant or combo offer.');
            }

            // Validate against fake repeating numbers or insufficient courier address
            $cleanP = preg_replace('/[^0-9]/', '', $d['phone']);
            if (str_starts_with($cleanP, '880')) $cleanP = '0' . substr($cleanP, 3);
            abort_if(preg_match('/^01[3-9](\d)\1{7}$/', $cleanP) || in_array($cleanP, ['01700000000', '01711111111', '01800000000', '01900000000']), 422, 'অনুগ্রহ করে আপনার সঠিক ও সচল মোবাইল নম্বর দিন (ভুয়া নম্বর গ্রহণযোগ্য নয়)।');
            abort_if(strlen(trim(preg_replace('/[\s,.-]/', '', $d['address']))) < 8 || preg_match('/^(asdf|dsadv|test|demo|none|null)$/i', trim($d['address'])), 422, 'কুরিয়ার ডেলিভারির জন্য সম্পূর্ণ ঠিকানা লিখুন (যেমন: বাড়ি/রোড/এলাকা/গ্রাম/থানা)।');
            $o=$service->create($d,$r->is('api/admin/*'),$r->is('api/quote'));
            return ['reference'=>$o->reference,'status'=>$o->status,'subtotal'=>$o->subtotal,'discount'=>$o->discount,'combo_discount'=>$o->combo_discount ?? 0,'gross_subtotal'=>$o->gross_subtotal ?? $o->subtotal,'delivery_charge'=>$o->delivery_charge,'total'=>$o->total,'advance_amount'=>$o->advance_amount ?? 0,'created_at'=>$o->created_at];
        } catch (\Illuminate\Validation\ValidationException $ve) {
            throw $ve;
        } catch (\Symfony\Component\HttpKernel\Exception\HttpException $he) {
            return response()->json(['message' => $he->getMessage()], $he->getStatusCode());
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('Order creation failed: '.$e->getMessage(), ['trace' => $e->getTraceAsString()]);
            return response()->json(['message' => $e->getMessage() ?: 'Server Error'], 422);
        }
    }
    public function update(Request $r,int $id,OrderService $service) {
        $d=$r->validate(['status'=>'required|in:'.implode(',',OrderService::STATUSES),'reason'=>'nullable|string|max:2000',
            'payment_status'=>'nullable|in:paid,unpaid','courier'=>'nullable|string|max:255','tracking_number'=>'nullable|string|max:255','delivery_cost'=>'nullable|integer|min:0']);
        if (empty($d['reason'])) {
            $d['reason'] = 'Status updated by Admin';
        }
        return $service->transition($id,$d);
    }
    public function track(Request $r) {
        $r->validate([
            'phone' => 'nullable|string',
            'reference' => 'nullable|string',
        ]);

        // Public tracking requires BOTH the checkout phone number and the
        // order reference. A phone-only lookup would expose every order
        // placed with that number, so never search with just one of them.
        if (empty(trim($r->phone ?? '')) || empty(trim($r->reference ?? ''))) {
            return response()->json(['message' => 'অনুগ্রহ করে মোবাইল নম্বর এবং অর্ডার রেফারেন্স দুটোই লিখুন।'], 422);
        }

        $rawPhone = trim($r->phone);
        $cleanPhone = preg_replace('/[^0-9]/', '', $rawPhone);
        $phone10 = strlen($cleanPhone) >= 10 ? substr($cleanPhone, -10) : $cleanPhone;

        $ref = trim($r->reference);
        $numericId = preg_replace('/[^0-9]/', '', $ref);

        $order = DB::table('orders')->join('customers', 'customers.id', '=', 'orders.customer_id')
        ->where(function($q) use ($rawPhone, $cleanPhone, $phone10) {
            $q->where('customers.phone', $rawPhone)
              ->orWhere('customers.phone', $cleanPhone);
            if (!empty($phone10)) {
                $q->orWhere('customers.phone', 'like', "%{$phone10}");
            }
        })
        ->where(function($q) use ($ref, $numericId) {
            $q->where('orders.reference', $ref);
            if (!empty($numericId)) {
                $q->orWhere('orders.id', (int)$numericId);
            }
        })
        ->select(
            'orders.id',
            'orders.reference',
            'orders.status',
            'orders.subtotal',
            'orders.delivery_charge',
            'orders.discount',
            'orders.total',
            'orders.payment_method',
            'orders.payment_status',
            'orders.advance_amount',
            'orders.order_for',
            'orders.recipient_name',
            'orders.recipient_phone',
            'orders.address',
            'orders.district',
            'orders.courier',
            'orders.tracking_number',
            'orders.created_at',
            'customers.name as customer_name',
            'customers.phone as customer_phone'
        )->orderByDesc('orders.id')->first();

        abort_if(!$order, 404, 'দেওয়া তথ্যের সঙ্গে কোনো অর্ডার মেলেনি।');

        $order->items = DB::table('order_items')->where('order_id', $order->id)->get();

        return response()->json([
            'orders' => [$order],
            'count' => 1,
            'id' => $order->id,
            'reference' => $order->reference,
            'status' => $order->status,
            'courier' => $order->courier,
            'tracking_number' => $order->tracking_number,
            'subtotal' => $order->subtotal,
            'delivery_charge' => $order->delivery_charge,
            'total' => $order->total,
            'address' => $order->address,
            'district' => $order->district,
            'created_at' => $order->created_at,
            'customer_name' => $order->customer_name,
            'customer_phone' => $order->customer_phone,
            'items' => $order->items,
        ]);
    }
}
