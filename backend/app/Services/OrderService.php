<?php
namespace App\Services;
use Illuminate\Support\Facades\DB;
use App\Models\User;

class OrderService {
    public const STATUSES = [
        'new','pending','confirmed','processing','packed',
        'shipped','out_for_delivery','delivered','cancelled','returned','refunded'
    ];

    public function create(array $d, bool $isAdmin = false, bool $isQuote = false): object {
        if (!$isQuote && !empty($d['idempotency_key'])) {
            $existing = DB::table('orders')->where('idempotency_key', $d['idempotency_key'])->first();
            if ($existing) return $existing;
        }
        $subtotal = 0;
        $payableSubtotal = 0;
        $comboDiscount = 0;
        $items = [];
        foreach ($d['items'] as $item) {
            $qty = (int)$item['quantity'];
            abort_unless($qty > 0, 422, 'Quantity must be positive.');

            if (isset($item['flexible_combo_offer_id'])) {
                // Flexible weight-based combo: the customer picked the
                // components, so EVERYTHING is re-derived and re-validated
                // here from server-side data — eligibility, weights, prices
                // and stock all come from the database, never the client.
                // One cart line is exactly one combo (quantity must be 1).
                abort_unless($qty === 1, 422, 'A flexible combo is ordered one combo per line. Please add the combo again for another set.');
                $combo = DB::table('combo_offers')->where('id', $item['flexible_combo_offer_id'])->where('active', true)
                    ->where('type', 'flexible_weight')->first();
                abort_unless($combo, 422, 'Combo offer is no longer available. Please refresh your cart.');
                $targetWeight = (float)($combo->target_weight_kg ?? 3);
                $targetLabel = VariantWeight::formatKg($targetWeight);

                $selections = $item['selections'] ?? null;
                abort_unless(is_array($selections) && count($selections) >= 1 && count($selections) <= 20, 422, 'Please choose the products for your combo.');
                $selectedQuantities = [];
                foreach ($selections as $selection) {
                    $variantId = (int)($selection['variant_id'] ?? 0);
                    $selectionQty = (int)($selection['quantity'] ?? 0);
                    abort_unless($variantId > 0 && $selectionQty >= 1 && $selectionQty <= 100, 422, 'Invalid combo selection quantity.');
                    abort_unless(!isset($selectedQuantities[$variantId]), 422, 'Each combo product can only be selected once.');
                    $selectedQuantities[$variantId] = $selectionQty;
                }

                $eligibleIds = DB::table('combo_offer_items')->where('combo_offer_id', $combo->id)->pluck('variant_id')
                    ->map(fn($id) => (int)$id)->all();
                foreach (array_keys($selectedQuantities) as $variantId) {
                    abort_unless(in_array($variantId, $eligibleIds, true), 422, 'A selected product is not part of this combo offer.');
                }

                $hasOutOfStockColumn = \Illuminate\Support\Facades\Schema::hasColumn('products', 'out_of_stock');
                $variants = DB::table('variants as v')
                    ->join('products as p', 'p.id', '=', 'v.product_id')
                    ->whereIn('v.id', array_keys($selectedQuantities))
                    ->where('v.active', true)->where('p.active', true)->whereNull('p.deleted_at')
                    ->select('v.*', 'p.name as product_name', 'p.slug as product_slug')
                    ->when($hasOutOfStockColumn, fn($query) => $query->addSelect('p.out_of_stock as product_out_of_stock'))
                    ->get()->keyBy('id');
                abort_unless($variants->count() === count($selectedQuantities), 422, 'A selected product is no longer available.');

                $totalWeight = 0.0;
                $componentTotal = 0;
                $componentItems = [];
                foreach ($selectedQuantities as $variantId => $selectionQty) {
                    $v = $variants[$variantId];
                    abort_if(!empty($v->product_out_of_stock), 422, 'This product is out of stock.');
                    $weightKg = VariantWeight::resolveKg($v);
                    abort_unless($weightKg !== null, 422, 'A selected product has no known weight and cannot be used in this combo.');
                    $totalWeight += $weightKg * $selectionQty;
                    $componentTotal += (int)$v->price * $selectionQty;
                    $componentItems[] = ['variant' => $v, 'quantity' => $selectionQty];
                }
                if (!VariantWeight::equals($totalWeight, $targetWeight)) {
                    abort_if($totalWeight < $targetWeight, 422, "Please select exactly {$targetLabel} KG of jaggery to unlock free delivery.");
                    abort_if($totalWeight > $targetWeight, 422, "The combo cannot exceed {$targetLabel} KG.");
                }

                // Pricing is recomputed from database prices; any price the
                // client sent is ignored.
                $payable = match ($combo->pricing_method ?? 'item_total') {
                    'fixed_price' => (int)$combo->price,
                    'discount_amount' => max(0, $componentTotal - (int)($combo->discount_value ?? 0)),
                    'discount_percent' => $componentTotal - (int)round($componentTotal * min(100, max(0, (int)($combo->discount_value ?? 0))) / 100),
                    default => $componentTotal,
                };
                abort_if($payable > $componentTotal, 422, 'Combo prices have changed. Please refresh your cart.');
                $subtotal += $componentTotal;
                $payableSubtotal += $payable;
                $comboDiscount += $componentTotal - $payable;
                foreach ($componentItems as $componentItem) {
                    $items[] = [
                        'variant' => $componentItem['variant'],
                        'quantity' => $componentItem['quantity'],
                        'combo_offer_id' => (int)$combo->id,
                        'combo_offer_name' => $combo->name,
                        'combo_offer_updated_at' => $combo->updated_at,
                        // Deliberately NOT combo_free_delivery: that flag makes
                        // the WHOLE order free under the fixed-combo rule. A
                        // flexible combo only frees its own delivery (see the
                        // delivery calculation below).
                        'combo_free_delivery' => false,
                        'flexible_combo' => true,
                        'flexible_free_delivery' => (bool)$combo->free_delivery,
                        'combo_total_weight_kg' => $totalWeight,
                        'combo_target_weight_kg' => $targetWeight,
                    ];
                }
                continue;
            }

            if (isset($item['combo_offer_id'])) {
                // Only fixed bundles may be ordered through this field; a
                // flexible weight-based offer sent here is rejected instead
                // of being treated as a fixed bundle of its eligible items.
                $combo = DB::table('combo_offers')->where('id', $item['combo_offer_id'])->where('active', true)->where('type', 'fixed')->first();
                abort_unless($combo, 422, 'Combo offer is no longer available. Please refresh your cart.');
                $components = DB::table('combo_offer_items as ci')
                    ->join('variants as v', 'v.id', '=', 'ci.variant_id')
                    ->join('products as p', 'p.id', '=', 'v.product_id')
                    ->where('ci.combo_offer_id', $combo->id)
                    ->where('v.active', true)->where('p.active', true)->whereNull('p.deleted_at')
                    ->select('ci.quantity as component_quantity', 'v.*', 'p.name as product_name', 'p.slug as product_slug', 'p.legacy as product_legacy')
                    ->get();
                $savedComponentCount = DB::table('combo_offer_items')->where('combo_offer_id', $combo->id)->count();
                abort_unless($savedComponentCount >= 1 && $components->count() === $savedComponentCount, 422, 'Combo offer no longer has all required items.');
                $comboOutOfStock = DB::table('combo_offer_items as ci')
                    ->join('variants as v', 'v.id', '=', 'ci.variant_id')
                    ->join('products as p', 'p.id', '=', 'v.product_id')
                    ->where('ci.combo_offer_id', $combo->id)->where('p.out_of_stock', true)->exists();
                abort_if($comboOutOfStock, 422, 'This combo offer contains an out of stock product.');

                $componentTotal = 0;
                foreach ($components as $v) {
                    $componentQty = (int)$v->component_quantity * $qty;
                    $legacy = json_decode($v->product_legacy ?? '{}', true) ?: [];
                    $minimum = (int)($legacy['minimum_order_quantity'] ?? ($v->product_slug === 'satkhira-aam' ? 5 : 1));
                    abort_if($componentQty < $minimum, 422, "Minimum order quantity for {$v->name} is {$minimum}.");
                    $lineTotal = (int)$v->price * $componentQty;
                    $subtotal += $lineTotal;
                    $componentTotal += $lineTotal;
                    $items[] = [
                        'variant' => $v,
                        'quantity' => $componentQty,
                        'combo_offer_id' => (int)$combo->id,
                        'combo_offer_name' => $combo->name,
                        'combo_offer_updated_at' => $combo->updated_at,
                        'combo_free_delivery' => (bool)$combo->free_delivery,
                    ];
                }
                $comboPrice = (int)$combo->price * $qty;
                abort_if($comboPrice > $componentTotal, 422, 'Combo prices have changed. Please refresh your cart.');
                $payableSubtotal += $comboPrice;
                $comboDiscount += $componentTotal - $comboPrice;
                continue;
            }

            $v = DB::table('variants')->where('id', $item['variant_id'])->where('active', true)->first();
            if (!$v) {
                $v = DB::table('variants')->where('product_id', $item['variant_id'])->where('active', true)->first();
            }
            abort_unless($v, 422, 'Product variant unavailable.');
            $product = DB::table('products')->where('id', $v->product_id)->where('active', true)->whereNull('deleted_at')->first();
            abort_unless($product, 422, 'Product unavailable.');
            abort_if(!empty($product->out_of_stock), 422, 'This product is out of stock.');
            $legacy = json_decode($product->legacy ?? '{}', true) ?: [];
            $minimum = (int)($legacy['minimum_order_quantity'] ?? ($product->slug === 'satkhira-aam' ? 5 : 1));
            abort_if($qty < $minimum, 422, "Minimum order quantity for {$v->name} is {$minimum}.");
            $lineTotal = (int)$v->price * $qty;
            $subtotal += $lineTotal;
            $payableSubtotal += $lineTotal;
            $items[] = ['variant' => $v, 'quantity' => $qty, 'combo_offer_id' => null, 'combo_offer_name' => null, 'combo_free_delivery' => false];
        }

        // Calculate delivery charge from settings
        $deliverySettings = json_decode(DB::table('settings')->where('key', 'delivery')->value('value') ?? '{}', true);
        $dhakaFee = (int)($deliverySettings['dhaka'] ?? 0);
        $outsideFee = (int)($deliverySettings['outside'] ?? 0);
        $freeAbove = isset($deliverySettings['free_above']) && $deliverySettings['free_above'] !== null ? (int)$deliverySettings['free_above'] : null;

        $district = trim($d['district'] ?? 'Dhaka');
        $isDhaka = strcasecmp($district, 'Dhaka') === 0;
        $deliveryCharge = $deliverySettings['districts'][$district] ?? ($isDhaka ? $dhakaFee : $outsideFee);
        $variantQuantities = [];
        foreach ($items as $item) {
            $variantId = (int)$item['variant']->id;
            $variantQuantities[$variantId] = ($variantQuantities[$variantId] ?? 0) + (int)$item['quantity'];
        }
        $hasFreeDeliveryPromotion = collect($items)->contains(function ($item) use ($variantQuantities) {
            $minimum = (int)($item['variant']->free_delivery_min_quantity ?? 0);
            return !empty($item['combo_free_delivery']) || ($minimum > 0 && ($variantQuantities[(int)$item['variant']->id] ?? 0) >= $minimum);
        });

        if ($hasFreeDeliveryPromotion || ($freeAbove !== null && $freeAbove > 0 && $payableSubtotal >= $freeAbove)) {
            $deliveryCharge = 0;
        }

        // Flexible weight-based combo: a valid target-weight combo is never
        // charged delivery itself. Delivery in this store is one flat
        // per-order fee, so when the order contains ONLY flexible-combo
        // items the fee is waived entirely. In a mixed order the existing
        // flat fee above stands for the non-combo items and the combo adds
        // nothing on top of it — no duplicate delivery charge for the combo,
        // and the whole order is not made free just because a combo is in it.
        $flexibleComboFreesDelivery = collect($items)->contains(fn($item) => !empty($item['flexible_combo']) && !empty($item['flexible_free_delivery']));
        $hasNonFlexibleItem = collect($items)->contains(fn($item) => empty($item['flexible_combo']));
        if ($flexibleComboFreesDelivery && !$hasNonFlexibleItem) {
            $deliveryCharge = 0;
        }

        // Admin "Free Delivery Offer": free delivery when the order reaches a
        // taka threshold - either on the whole order (scope "any") or on the
        // total of one admin-selected product (scope "product").
        if ($deliveryCharge > 0 && !empty($deliverySettings['free_offer_enabled'])) {
            $offerAmount = (int)($deliverySettings['free_offer_amount'] ?? 0);
            if ($offerAmount > 0) {
                if (($deliverySettings['free_offer_scope'] ?? 'any') === 'product') {
                    $offerProductId = (int)($deliverySettings['free_offer_product_id'] ?? 0);
                    $offerProductTotal = 0;
                    foreach ($items as $item) {
                        if ((int)($item['variant']->product_id ?? 0) === $offerProductId) {
                            $offerProductTotal += (int)$item['variant']->price * (int)$item['quantity'];
                        }
                    }
                    if ($offerProductId > 0 && $offerProductTotal >= $offerAmount) {
                        $deliveryCharge = 0;
                    }
                } elseif ($payableSubtotal >= $offerAmount) {
                    $deliveryCharge = 0;
                }
            }
        }

        // Calculate discount from coupon if provided
        $discount = 0;
        $couponId = null;
        if (!empty($d['coupon'])) {
            $code = strtoupper(trim($d['coupon']));
            $coupon = DB::table('coupons')->where('code', $code)->where('active', true)->first();
            if ($coupon) {
                $expired = $coupon->expires_at && strtotime($coupon->expires_at) < time();
                $limitReached = $coupon->usage_limit !== null && $coupon->used >= $coupon->usage_limit;
                $minMet = $payableSubtotal >= ($coupon->minimum ?? 0);
                if (!$expired && !$limitReached && $minMet) {
                    $couponId = $coupon->id;
                    if ($coupon->type === 'free_delivery') {
                        $deliveryCharge = 0;
                    } elseif ($coupon->type === 'percent') {
                        $discount = (int)round($payableSubtotal * ($coupon->value / 100));
                    } elseif ($coupon->type === 'fixed') {
                        $discount = min($payableSubtotal, (int)$coupon->value);
                    }
                }
            }
        }

        $storedDiscount = $comboDiscount + $discount;
        $total = max(0, $payableSubtotal - $discount + $deliveryCharge);

        if ($isQuote && !$isAdmin) {
            $requestedByVariant = [];
            foreach ($items as $item) {
                $variantId = (int)$item['variant']->id;
                $requestedByVariant[$variantId] = ($requestedByVariant[$variantId] ?? 0) + (int)$item['quantity'];
            }
            foreach ($requestedByVariant as $variantId => $quantity) {
                $variant = DB::table('variants')->where('id', $variantId)->where('active', true)->first();
                abort_unless($variant, 422, 'Product variant unavailable.');
                abort_if(max(0, (int)$variant->physical - (int)$variant->reserved) < $quantity, 422, "Insufficient stock for {$variant->name}.");
            }
        }

        if ($isQuote) {
            return (object)[
                'reference' => (string)\Illuminate\Support\Str::uuid(),
                'status' => 'quote',
                'subtotal' => $payableSubtotal,
                'discount' => $discount,
                'combo_discount' => $comboDiscount,
                'gross_subtotal' => $subtotal,
                'delivery_charge' => $deliveryCharge,
                'total' => $total,
                'created_at' => now()->toIso8601String(),
            ];
        }

        $newOrder = DB::transaction(function() use ($d, $items, $subtotal, $storedDiscount, $deliveryCharge, $total, $couponId, $isAdmin) {
            $idempotencyKey = $d['idempotency_key'] ?? (string)\Illuminate\Support\Str::uuid();
            $existing = DB::table('orders')->where('idempotency_key', $idempotencyKey)->first();
            if ($existing) return $existing;
            $lockedItems = [];
            $lockedCombos = [];
            $lockedQuantities = [];
            foreach ($items as $i) {
                if (!empty($i['combo_offer_id']) && !isset($lockedCombos[$i['combo_offer_id']])) {
                    $combo = DB::table('combo_offers')->where('id', $i['combo_offer_id'])->lockForUpdate()->first();
                    abort_unless($combo && $combo->active && $combo->updated_at === $i['combo_offer_updated_at'], 422, 'Combo offer changed. Please refresh your cart.');
                    $lockedCombos[$i['combo_offer_id']] = true;
                }
                $v = DB::table('variants')->where('id', $i['variant']->id)->lockForUpdate()->first();
                abort_unless($v && $v->active, 422, 'Product variant unavailable.');
                abort_if((int)$v->price !== (int)$i['variant']->price, 422, 'Product prices changed. Please refresh your cart.');
                if (!$isAdmin) {
                    $available = max(0, (int)($v->physical - $v->reserved));
                    $requested = ($lockedQuantities[$v->id] ?? 0) + (int)$i['quantity'];
                    abort_if($available < $requested, 422, "Insufficient stock for {$v->name}.");
                    $lockedQuantities[$v->id] = $requested;
                }
                $lockedItems[] = [...$i, 'variant' => $v];
            }
            $items = $lockedItems;
            // Find or create customer
            $cust = DB::table('customers')->where('phone', $d['phone'])->first();
            if ($cust) {
                $cid = $cust->id;
                DB::table('customers')->where('id', $cid)->update([
                    'name' => $d['name'],
                    'address' => $d['address'],
                    'updated_at' => now(),
                ]);
            } else {
                $cid = DB::table('customers')->insertGetId([
                    'name' => $d['name'],
                    'phone' => $d['phone'],
                    'email' => $d['email'] ?? null,
                    'address' => $d['address'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            $reference = (string)\Illuminate\Support\Str::uuid();
            $oid = DB::table('orders')->insertGetId([
                'reference' => $reference,
                'idempotency_key' => $idempotencyKey,
                'customer_id' => $cid,
                'status' => 'new',
                'payment_status' => 'unpaid',
                'payment_method' => $d['payment_method'] ?? 'cod',
                'bkash_sender_number' => $d['bkash_sender_number'] ?? null,
                'bkash_trxid' => $d['bkash_trxid'] ?? null,
                'advance_amount' => min((int)($d['advance_amount'] ?? 0), $total),
                'source' => $d['source'] ?? 'web',
                'address' => $d['address'],
                'district' => $d['district'] ?? 'Dhaka',
                'order_for' => $d['order_for'] ?? 'self',
                'recipient_name' => $d['recipient_name'] ?? null,
                'recipient_phone' => $d['recipient_phone'] ?? null,
                'note' => $d['note'] ?? null,
                'subtotal' => $subtotal,
                'discount' => $storedDiscount,
                'delivery_charge' => $deliveryCharge,
                'delivery_cost' => 0,
                'total' => $total,
                'refunded_amount' => 0,
                'stock_state' => 'reserved',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            foreach ($items as $i) {
                $v = $i['variant'];
                $qty = $i['quantity'];
                $p = DB::table('products')->find($v->product_id);
                DB::table('variants')->where('id', $v->id)->increment('reserved', $qty);
                DB::table('order_items')->insert([
                    'order_id' => $oid,
                    'variant_id' => $v->id,
                    'name' => $p ? $p->name : $v->name,
                    'variant' => $v->name,
                    'sku' => $v->sku,
                    'quantity' => $qty,
                    'price' => $v->price,
                    'cost' => $v->cost ?? 0,
                    'combo_offer_id' => $i['combo_offer_id'] ?? null,
                    'combo_offer_name' => $i['combo_offer_name'] ?? null,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                app(InventoryService::class)->record($v, 0, 'reserve', "Reserved {$qty} units", $oid);
            }

            if ($couponId) {
                DB::table('coupons')->where('id', $couponId)->increment('used');
            }

            Audit::record('order.create', 'order', $oid);
            return DB::table('orders')->find($oid);
        }, 3);

        // Dispatch notification safely AFTER database transaction is fully committed
        try {
            $cust = DB::table('customers')->find($newOrder->customer_id ?? null);
            $oItems = DB::table('order_items')->where('order_id', $newOrder->id)->get()->toArray();
            $alertRes = NotificationService::sendNewOrderAlert($newOrder, $cust, $oItems);
        } catch (\Throwable $ne) {
            \Illuminate\Support\Facades\Log::warning("Order notification trigger error: " . $ne->getMessage());
        }

        return $newOrder;
    }

    public function place(array $d): object {
        return $this->create($d);
    }

    public function transition(int $id, array $d): object {
        return DB::transaction(function() use($id, $d) {
            $o = DB::table('orders')->lockForUpdate()->find($id);
            abort_unless($o, 404);
            $next = $d['status'];
            abort_unless(in_array($next, self::STATUSES), 422, 'Invalid order status.');
            $state = $o->stock_state;
            foreach (DB::table('order_items')->where('order_id', $id)->orderBy('variant_id')->get() as $item) {
                $v = DB::table('variants')->lockForUpdate()->find($item->variant_id);
                if (!$v) continue;
                $delta = 0;
                if (in_array($next, ['shipped', 'out_for_delivery', 'delivered']) && $o->stock_state === 'reserved') {
                    $delta = -$item->quantity;
                    $state = 'consumed';
                    DB::table('variants')->where('id', $v->id)->update([
                        'reserved' => max(0, $v->reserved - $item->quantity),
                        'physical' => max(0, $v->physical - $item->quantity),
                        'sold' => $v->sold + $item->quantity,
                    ]);
                } elseif ($next === 'cancelled' && $o->stock_state === 'reserved') {
                    $state = 'released';
                    DB::table('variants')->where('id', $v->id)->update([
                        'reserved' => max(0, $v->reserved - $item->quantity),
                    ]);
                } elseif ($next === 'returned' && $o->stock_state === 'consumed') {
                    $delta = $item->quantity;
                    $state = 'restored';
                    DB::table('variants')->where('id', $v->id)->update([
                        'physical' => $v->physical + $item->quantity,
                        'sold' => max(0, $v->sold - $item->quantity),
                    ]);
                }
                if ($state !== $o->stock_state) {
                    app(InventoryService::class)->record($v, $delta, $next, $d['reason'] ?? 'Status updated by Admin', $id);
                }
            }
            $update = ['status' => $next, 'stock_state' => $state, 'updated_at' => now()];
            foreach (['courier', 'tracking_number', 'delivery_cost'] as $key) {
                if (array_key_exists($key, $d)) $update[$key] = $d[$key];
            }
            if (isset($d['payment_status'])) {
                abort_unless(in_array($d['payment_status'], ['unpaid', 'paid']), 422);
                $update['payment_status'] = $d['payment_status'];
            }
            if ($next === 'refunded') {
                $update['payment_status'] = 'refunded';
                $update['refunded_amount'] = $o->total;
            }
            DB::table('orders')->where('id', $id)->update($update);
            if (($update['payment_status'] ?? null) === 'paid' && $o->payment_status !== 'paid') {
                DB::table('payments')->insert([
                    'order_id' => $id,
                    'user_id' => auth()->id(),
                    'type' => 'receipt',
                    'amount' => $o->total,
                    'method' => $o->payment_method,
                    'reference' => $d['reason'] ?? 'Cash on Delivery',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
            Audit::record('order.update', 'order', $id, ['status' => $next, 'reason' => $d['reason'] ?? null]);
            return DB::table('orders')->find($id);
        }, 3);
    }
}

