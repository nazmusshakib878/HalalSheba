"use client";

import Link from "next/link";
import type { Product } from "@/data/catalog";
import { ProductCard } from "@/components/ProductCard";

export function ComboOffersSection({ products }: { products: Product[] }) {
  const offers = products.filter((product) =>
    product.inStock && product.tags?.some((tag) => tag.toLowerCase() === "combo-offer")
  );

  if (!offers.length) return null;

  return (
    <section className="store-combo-offers mx-auto max-w-[1320px] px-3 sm:px-6 pb-9 sm:pb-12">
      <div className="store-combo-heading">
        <div>
          <p className="store-eyebrow">LIMITED TIME · BUNDLE & SAVE</p>
          <h2>কম্বো অফার</h2>
          <p>একসাথে পছন্দের পণ্য নিন, সাশ্রয়ী দামে।</p>
        </div>
        <Link href="/collections/all-products">সব অফার দেখুন <span aria-hidden="true">↗</span></Link>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
        {offers.slice(0, 8).map((product) => <ProductCard key={product.id} product={product} />)}
      </div>
    </section>
  );
}
