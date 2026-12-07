<?php
namespace App\Http\Controllers;

use App\Services\Audit;
use App\Services\VariantWeight;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class ComboOfferController extends Controller {
    public function publicIndex() {
        return response()->json(self::publicOffers());
    }

    public function adminIndex() {
        return DB::table('combo_offers')->orderByDesc('id')->get()->map(fn($offer) => $this->adminOffer($offer->id))->values();
    }

    public function store(Request $request) {
        $data = $this->validated($request);
        $data = $this->assertValidComponents($data);

        $id = DB::transaction(function () use ($data) {
            $now = now();
            $id = DB::table('combo_offers')->insertGetId([
                'name' => $data['name'],
                'slug' => $this->uniqueSlug($data['name']),
                'description' => $data['description'] ?? null,
                'price' => $data['price'],
                'active' => $data['active'] ?? true,
                'image' => $data['image'] ?? null,
                'featured' => $data['featured'] ?? true,
                'free_delivery' => $data['free_delivery'] ?? false,
                'type' => $data['type'] ?? 'fixed',
                'target_weight_kg' => $data['target_weight_kg'] ?? null,
                'pricing_method' => $data['pricing_method'] ?? 'item_total',
                'discount_value' => $data['discount_value'] ?? null,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
            $this->replaceItems($id, $data['items']);
            Audit::record('combo_offer.create', 'combo_offer', $id, ['after' => $this->adminOffer($id)]);
            return $id;
        });

        CatalogController::clearCache();
        return response()->json($this->adminOffer($id), 201);
    }

    public function update(Request $request, int $id) {
        abort_unless(DB::table('combo_offers')->where('id', $id)->exists(), 404);
        $current = DB::table('combo_offers')->find($id);
        $request->merge(['free_delivery' => $request->has('free_delivery') ? $request->input('free_delivery') : (bool)$current->free_delivery]);
        // Keep the flexible-combo configuration on partial updates, the same
        // way free_delivery is preserved above.
        foreach (['type', 'target_weight_kg', 'pricing_method', 'discount_value'] as $field) {
            if (!$request->has($field)) $request->merge([$field => $current->$field ?? null]);
        }
        $data = $this->validated($request);
        $data = $this->assertValidComponents($data);

        DB::transaction(function () use ($data, $id) {
            $before = $this->adminOffer($id);
            $current = DB::table('combo_offers')->find($id);
            DB::table('combo_offers')->where('id', $id)->update([
                'name' => $data['name'],
                'slug' => $this->uniqueSlug($data['name'], $id),
                'description' => $data['description'] ?? null,
                'price' => $data['price'],
                'active' => $data['active'] ?? $current->active,
                'image' => array_key_exists('image', $data) ? $data['image'] : $current->image,
                'featured' => $data['featured'] ?? $current->featured,
                'free_delivery' => $data['free_delivery'] ?? $current->free_delivery,
                'type' => $data['type'] ?? ($current->type ?? 'fixed'),
                'target_weight_kg' => $data['target_weight_kg'] ?? ($current->target_weight_kg ?? null),
                'pricing_method' => $data['pricing_method'] ?? ($current->pricing_method ?? 'item_total'),
                'discount_value' => array_key_exists('discount_value', $data) ? $data['discount_value'] : ($current->discount_value ?? null),
                'updated_at' => now(),
            ]);
            $this->replaceItems($id, $data['items']);
            Audit::record('combo_offer.update', 'combo_offer', $id, ['before' => $before, 'after' => $this->adminOffer($id)]);
        });

        CatalogController::clearCache();
        return response()->json($this->adminOffer($id));
    }

    public function destroy(int $id) {
        abort_unless(DB::table('combo_offers')->where('id', $id)->exists(), 404);
        DB::transaction(function () use ($id) {
            $before = $this->adminOffer($id);
            DB::table('combo_offers')->where('id', $id)->delete();
            Audit::record('combo_offer.delete', 'combo_offer', $id, ['before' => $before]);
        });
        CatalogController::clearCache();
        return response()->json(['deleted' => true]);
    }

    public function toggleActive(int $id) {
        abort_unless(DB::table('combo_offers')->where('id', $id)->exists(), 404);
        $offer = DB::table('combo_offers')->find($id);
        $active = !(bool) $offer->active;
        DB::table('combo_offers')->where('id', $id)->update(['active' => $active, 'updated_at' => now()]);
        Audit::record('combo_offer.'.($active ? 'activate' : 'deactivate'), 'combo_offer', $id, ['active' => $active]);
        CatalogController::clearCache();
        return response()->json(['active' => $active]);
    }

    public static function publicOffers(): array {
        return DB::table('combo_offers')->where('active', true)->orderByDesc('id')->get()->map(function ($offer) {
            $savedItemCount = DB::table('combo_offer_items')->where('combo_offer_id', $offer->id)->count();
            $items = DB::table('combo_offer_items as ci')
                ->join('variants as v', 'v.id', '=', 'ci.variant_id')
                ->join('products as p', 'p.id', '=', 'v.product_id')
                ->where('ci.combo_offer_id', $offer->id)
                ->where('v.active', true)->where('p.active', true)->whereNull('p.deleted_at')
                ->select('ci.quantity', 'v.id as variant_id', 'v.product_id', 'v.name as variant_name', 'v.sku', 'v.price', 'v.physical', 'v.reserved', 'v.free_delivery_min_quantity', 'v.weight_kg', 'v.image as variant_image', 'p.name as product_name', 'p.images')
                ->get();

            if (($offer->type ?? 'fixed') === 'flexible_weight') {
                return self::publicFlexibleOffer($offer, $items, $savedItemCount);
            }

            if ($savedItemCount < 1 || $items->count() !== $savedItemCount) return null;
            $regularPrice = $items->sum(fn($item) => (int)$item->price * (int)$item->quantity);
            return [
                'id' => (int)$offer->id,
                'name' => $offer->name,
                'slug' => $offer->slug,
                'description' => $offer->description ?? '',
                'price' => (int)$offer->price / 100,
                'regularPrice' => $regularPrice / 100,
                'image' => $offer->image ?: ($items->first()->variant_image ?: (json_decode($items->first()->images ?? '[]', true)[0] ?? '/icon.png')),
                'active' => (bool)$offer->active,
                'featured' => (bool)$offer->featured,
                'freeDelivery' => (bool)$offer->free_delivery || $items->contains(fn($item) => (int)$item->free_delivery_min_quantity > 0 && (int)$item->quantity >= (int)$item->free_delivery_min_quantity),
                'inStock' => $regularPrice >= (int)$offer->price && $items->every(fn($item) => max(0, (int)$item->physical - (int)$item->reserved) >= (int)$item->quantity),
                'items' => $items->map(fn($item) => [
                    'variantId' => (int)$item->variant_id,
                    'productId' => (int)$item->product_id,
                    'productName' => $item->product_name,
                    'variantName' => $item->variant_name,
                    'quantity' => (int)$item->quantity,
                    'price' => (int)$item->price / 100,
                    'freeDelivery' => (int)$item->free_delivery_min_quantity > 0 && (int)$item->quantity >= (int)$item->free_delivery_min_quantity,
                    'freeDeliveryMinQuantity' => (int)$item->free_delivery_min_quantity,
                    'available' => max(0, (int)$item->physical - (int)$item->reserved),
                ])->values()->all(),
            ];
        })->filter()->values()->all();
    }

    /**
     * Public payload for a flexible weight-based combo. The saved combo items
     * are the ELIGIBLE variants (their stored quantity is meaningless and is
     * normalised to 1): customers choose the quantities themselves. Inactive
     * or weight-less variants are simply left out of the picker instead of
     * hiding the whole offer the way a broken fixed bundle is hidden.
     */
    private static function publicFlexibleOffer(object $offer, $items, int $savedItemCount): ?array {
        if ($savedItemCount < 1 || $items->isEmpty()) return null;

        // products.out_of_stock exists in production (added by a direct
        // ALTER) but not in the repo migrations; read it only when present.
        $outOfStockByProduct = [];
        if (Schema::hasColumn('products', 'out_of_stock')) {
            $outOfStockByProduct = DB::table('products')
                ->whereIn('id', $items->pluck('product_id')->unique()->all())
                ->pluck('out_of_stock', 'id')->all();
        }

        $eligible = $items->map(function ($item) use ($outOfStockByProduct) {
            $weightKg = VariantWeight::resolveKg((object)['name' => $item->variant_name, 'weight_kg' => $item->weight_kg ?? null]);
            if ($weightKg === null) return null;
            $available = !empty($outOfStockByProduct[(int)$item->product_id])
                ? 0
                : max(0, (int)$item->physical - (int)$item->reserved);
            return [
                'variantId' => (int)$item->variant_id,
                'productId' => (int)$item->product_id,
                'productName' => $item->product_name,
                'variantName' => $item->variant_name,
                'quantity' => 1,
                'price' => (int)$item->price / 100,
                'weightKg' => $weightKg,
                'available' => $available,
                'inStock' => $available > 0,
                'freeDelivery' => false,
                'freeDeliveryMinQuantity' => 0,
            ];
        })->filter()->values();
        if ($eligible->isEmpty()) return null;

        $pricingMethod = $offer->pricing_method ?? 'item_total';
        $first = $items->first();
        return [
            'id' => (int)$offer->id,
            'name' => $offer->name,
            'slug' => $offer->slug,
            'description' => $offer->description ?? '',
            'type' => 'flexible_weight',
            'targetWeightKg' => (float)($offer->target_weight_kg ?? 3),
            'pricingMethod' => $pricingMethod,
            // For fixed_price, `price` is the combo price in taka. For the
            // discount methods, discountValue is taka (amount) or a percent.
            'price' => $pricingMethod === 'fixed_price' ? (int)$offer->price / 100 : 0,
            'discountValue' => $pricingMethod === 'discount_amount'
                ? (int)($offer->discount_value ?? 0) / 100
                : (int)($offer->discount_value ?? 0),
            'regularPrice' => 0,
            'image' => $offer->image ?: ($first->variant_image ?: (json_decode($first->images ?? '[]', true)[0] ?? '/icon.png')),
            'active' => (bool)$offer->active,
            'featured' => (bool)$offer->featured,
            'freeDelivery' => (bool)$offer->free_delivery,
            'inStock' => $eligible->contains(fn($item) => $item['available'] > 0),
            'items' => $eligible->all(),
        ];
    }

    private function validated(Request $request): array {
        $isFlexible = $request->input('type', 'fixed') === 'flexible_weight';
        return $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string|max:2000',
            // A price may be omitted for a regular-price bundle. Zero makes the bundle free.
            'price' => 'nullable|integer|min:0',
            'active' => 'sometimes|boolean',
            'image' => 'sometimes|nullable|string|max:2048',
            'featured' => 'sometimes|boolean',
            'free_delivery' => 'sometimes|boolean',
            'type' => 'sometimes|in:fixed,flexible_weight',
            'target_weight_kg' => $isFlexible ? 'required|numeric|min:0.001|max:1000' : 'nullable|numeric|min:0.001|max:1000',
            'pricing_method' => 'sometimes|in:item_total,fixed_price,discount_amount,discount_percent',
            'discount_value' => 'nullable|integer|min:0',
            'items' => 'required|array|min:1|max:20',
            'items.*.variant_id' => 'required|integer|distinct|exists:variants,id',
            // Flexible offers store eligible variants, not fixed quantities:
            // their quantity is optional here and normalised to 1 on save.
            'items.*.quantity' => $isFlexible ? 'nullable|integer|min:1|max:100' : 'required|integer|min:1|max:100',
        ]);
    }

    private function assertValidComponents(array $data): array {
        // A free-delivery bundle may omit its price and use the regular item total.
        $data['price'] ??= null;
        $data['type'] = $data['type'] ?? 'fixed';
        $variantIds = collect($data['items'])->pluck('variant_id')->map(fn($id) => (int)$id)->all();
        $variants = DB::table('variants as v')
            ->join('products as p', 'p.id', '=', 'v.product_id')
            ->whereIn('v.id', $variantIds)->where('v.active', true)->where('p.active', true)->whereNull('p.deleted_at')
            ->select('v.id', 'v.price', 'v.name', 'v.weight_kg')->get()->keyBy('id');
        abort_unless($variants->count() === count($variantIds), 422, 'Every combo item must be an active product variant.');

        if ($data['type'] === 'flexible_weight') {
            // Every eligible variant needs a server-known weight, otherwise
            // the 3 KG total could never be verified for it.
            foreach ($variantIds as $variantId) {
                abort_unless(VariantWeight::resolveKg($variants[$variantId]) !== null, 422, 'Every eligible variant needs a known weight. Set the variant weight (KG) or use a variant name that states its weight, e.g. "1 KG".');
            }
            $data['items'] = array_map(fn($item) => ['variant_id' => (int)$item['variant_id'], 'quantity' => 1], $data['items']);
            $data['target_weight_kg'] = (float)$data['target_weight_kg'];
            $data['pricing_method'] = $data['pricing_method'] ?? 'item_total';
            switch ($data['pricing_method']) {
                case 'fixed_price':
                    abort_unless($data['price'] !== null, 422, 'A fixed combo price is required for the fixed-price method.');
                    $data['discount_value'] = null;
                    break;
                case 'discount_amount':
                    abort_unless(($data['discount_value'] ?? null) !== null, 422, 'A discount amount is required for the discount-amount method.');
                    $data['price'] = 0;
                    break;
                case 'discount_percent':
                    abort_unless(($data['discount_value'] ?? null) !== null && (int)$data['discount_value'] >= 1 && (int)$data['discount_value'] <= 100, 422, 'A discount percentage between 1 and 100 is required for the discount-percentage method.');
                    $data['price'] = 0;
                    break;
                default: // item_total
                    $data['price'] = 0;
                    $data['discount_value'] = null;
            }
            return $data;
        }

        $currentTotal = collect($data['items'])->sum(fn($item) => (int)$variants[$item['variant_id']]->price * (int)$item['quantity']);
        // Leaving the price blank keeps the bundle at its current item total.
        if ($data['price'] === null) $data['price'] = $currentTotal;
        abort_if((int)$data['price'] > $currentTotal, 422, 'Combo price must be lower than or equal to the current item total.');
        $data['pricing_method'] = 'item_total';
        $data['target_weight_kg'] = null;
        $data['discount_value'] = null;
        return $data;
    }

    private function replaceItems(int $id, array $items): void {
        DB::table('combo_offer_items')->where('combo_offer_id', $id)->delete();
        $now = now();
        DB::table('combo_offer_items')->insert(array_map(fn($item) => [
            'combo_offer_id' => $id,
            'variant_id' => $item['variant_id'],
            'quantity' => $item['quantity'],
            'created_at' => $now,
            'updated_at' => $now,
        ], $items));
    }

    private function adminOffer(int $id): array {
        $offer = DB::table('combo_offers')->find($id);
        abort_unless($offer, 404);
        $offer->active = (bool)$offer->active;
        $offer->featured = (bool)$offer->featured;
        $offer->free_delivery = (bool)$offer->free_delivery;
        $offer->type = $offer->type ?? 'fixed';
        $offer->target_weight_kg = isset($offer->target_weight_kg) ? (float)$offer->target_weight_kg : null;
        $offer->pricing_method = $offer->pricing_method ?? 'item_total';
        $offer->discount_value = isset($offer->discount_value) ? (int)$offer->discount_value : null;
        $offer->items = DB::table('combo_offer_items as ci')
            ->join('variants as v', 'v.id', '=', 'ci.variant_id')
            ->join('products as p', 'p.id', '=', 'v.product_id')
            ->where('ci.combo_offer_id', $id)
            ->select('ci.variant_id', 'ci.quantity', 'v.product_id', 'v.name as variant_name', 'v.sku', 'v.price', 'v.weight_kg', 'p.name as product_name')
            ->get()->map(function ($item) {
                // The resolved server-side weight (explicit column or parsed
                // from the variant name) so the admin form can show it.
                $item->weight_kg = VariantWeight::resolveKg((object)['name' => $item->variant_name, 'weight_kg' => $item->weight_kg ?? null]);
                return $item;
            })->values();
        return (array)$offer;
    }

    private function uniqueSlug(string $name, ?int $ignoreId = null): string {
        $base = Str::slug($name) ?: 'combo-offer';
        $slug = $base;
        $suffix = 2;
        while (DB::table('combo_offers')->where('slug', $slug)->when($ignoreId, fn($query) => $query->where('id', '!=', $ignoreId))->exists()) {
            $slug = $base.'-'.$suffix++;
        }
        return $slug;
    }
}
