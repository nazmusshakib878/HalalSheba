<?php
namespace App\Http\Controllers;

use App\Services\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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
                ->select('ci.quantity', 'v.id as variant_id', 'v.product_id', 'v.name as variant_name', 'v.sku', 'v.price', 'v.physical', 'v.reserved', 'v.free_delivery_min_quantity', 'v.image as variant_image', 'p.name as product_name', 'p.images')
                ->get();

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

    private function validated(Request $request): array {
        return $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string|max:2000',
            // A price may be omitted for a regular-price bundle. Zero makes the bundle free.
            'price' => 'nullable|integer|min:0',
            'active' => 'sometimes|boolean',
            'image' => 'sometimes|nullable|string|max:2048',
            'featured' => 'sometimes|boolean',
            'free_delivery' => 'sometimes|boolean',
            'items' => 'required|array|min:1|max:20',
            'items.*.variant_id' => 'required|integer|distinct|exists:variants,id',
            'items.*.quantity' => 'required|integer|min:1|max:100',
        ]);
    }

    private function assertValidComponents(array $data): array {
        // A free-delivery bundle may omit its price and use the regular item total.
        $data['price'] ??= null;
        $variantIds = collect($data['items'])->pluck('variant_id')->map(fn($id) => (int)$id)->all();
        $variants = DB::table('variants as v')
            ->join('products as p', 'p.id', '=', 'v.product_id')
            ->whereIn('v.id', $variantIds)->where('v.active', true)->where('p.active', true)->whereNull('p.deleted_at')
            ->select('v.id', 'v.price')->get()->keyBy('id');
        abort_unless($variants->count() === count($variantIds), 422, 'Every combo item must be an active product variant.');
        $currentTotal = collect($data['items'])->sum(fn($item) => (int)$variants[$item['variant_id']]->price * (int)$item['quantity']);
        // Leaving the price blank keeps the bundle at its current item total.
        if ($data['price'] === null) $data['price'] = $currentTotal;
        abort_if((int)$data['price'] > $currentTotal, 422, 'Combo price must be lower than or equal to the current item total.');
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
        $offer->items = DB::table('combo_offer_items as ci')
            ->join('variants as v', 'v.id', '=', 'ci.variant_id')
            ->join('products as p', 'p.id', '=', 'v.product_id')
            ->where('ci.combo_offer_id', $id)
            ->select('ci.variant_id', 'ci.quantity', 'v.product_id', 'v.name as variant_name', 'v.sku', 'v.price', 'p.name as product_name')
            ->get()->values();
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
