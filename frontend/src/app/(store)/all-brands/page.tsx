import Link from "next/link";
import { BRANDS } from "@/data/catalog";
import { SafeImage } from "@/components/SafeImage";

export default function AllBrandsPage() {
  return (
    <div className="store-all-brands mx-auto max-w-[1320px] px-3 sm:px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-[#222831]">Our Trusted Brands</h1>
        <nav className="text-xs text-gray-500">
          <Link href="/" className="hover:text-[#f48721]">
            Home
          </Link>{" "}
          &gt; <span className="text-[#222831] font-medium">All Brands</span>
        </nav>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        {BRANDS.map((brand) => (
          <Link
            key={brand.id}
            href={`/brand/${encodeURIComponent(brand.slug)}`}
            className="group relative rounded-2xl bg-gradient-to-br from-[#f8fbf7] via-white to-[#f3f6f0] border border-[#d9e4d8] p-6 flex flex-col items-center text-center shadow-[0_4px_14px_rgba(23,62,49,0.06)] hover:-translate-y-1 hover:border-[#c3a45e] hover:shadow-[0_12px_26px_rgba(23,62,49,0.12)] transition-all"
          >
            <span aria-hidden="true" className="pointer-events-none absolute inset-[5px] rounded-[12px] border border-[#d7b56d]/35" />
            <div className="h-24 flex items-center justify-center mb-3">
              <SafeImage
                src={brand.image}
                alt={brand.name}
                className="relative z-10 max-h-20 w-auto object-contain drop-shadow-[0_2px_5px_rgba(0,0,0,0.16)] group-hover:scale-105 transition-transform"
              />
            </div>
            <h2 className="relative z-10 font-bold text-[#173e31] group-hover:text-[#a76c2c]">
              {brand.name}
            </h2>
            <p className="relative z-10 text-xs text-gray-500 mt-1">{brand.tagline}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
