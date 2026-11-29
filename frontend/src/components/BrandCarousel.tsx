"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BRANDS } from "@/data/catalog";
import { SafeImage } from "@/components/SafeImage";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/Icons";

export function BrandCarousel() {
  const [perView, setPerView] = useState(3);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      if (w < 640) setPerView(1);
      else if (w < 1024) setPerView(2);
      else setPerView(3);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const maxIndex = Math.max(0, BRANDS.length - perView);
  const safeIndex = Math.min(index, maxIndex);
  const totalDots = Math.max(1, maxIndex + 1);

  return (
    <section className="mx-auto max-w-[1320px] px-3 sm:px-6 pb-11">
      <div className="flex items-center justify-between mb-6 border-b border-[#e7dfca] pb-3">
        <div className="relative">
          <h2 className="text-[20px] sm:text-[23px] font-black text-[#173e31] tracking-tight">
            Our Brands
          </h2>
          <span className="absolute left-0 -bottom-[13px] h-[3px] w-16 bg-[#b89550] rounded-full" />
        </div>
        <Link
          href="/all-brands"
          className="inline-flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wide text-[#174b39] hover:text-[#a76c2c] transition-colors"
        >
          <span>SEE ALL</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>

      <div className="relative group/brands">
        <button
          type="button"
          onClick={() => setIndex((i) => (i <= 0 ? maxIndex : i - 1))}
          aria-label="Previous brand"
          className="flex absolute -left-2 top-1/2 -translate-y-1/2 z-20 h-8 w-8 rounded-full bg-white border border-gray-200 text-[#222831] hover:bg-[#f48721] hover:text-white hover:border-[#f48721] items-center justify-center shadow-md lg:opacity-0 lg:group-hover/brands:opacity-100 transition-all cursor-pointer"
        >
          <ChevronLeftIcon className="h-4 w-4" />
        </button>

        <div className="overflow-hidden">
          <div
            className="flex transition-transform duration-500 ease-out"
            style={{
              transform: `translateX(-${(safeIndex * 100) / perView}%)`,
            }}
          >
            {BRANDS.map((brand) => (
              <div
                key={brand.id}
                style={{ width: `${100 / perView}%` }}
                className="shrink-0 px-2.5"
              >
                <Link
                  href={`/brand/${encodeURIComponent(brand.slug)}`}
                  className="group relative rounded-[16px] bg-gradient-to-br from-[#f8fbf7] via-white to-[#f3f6f0] border border-[#d9e4d8] p-6 h-[148px] flex items-center justify-center shadow-[0_4px_14px_rgba(23,62,49,0.06)] transition-all hover:-translate-y-1 hover:border-[#c3a45e] hover:shadow-[0_12px_26px_rgba(23,62,49,0.12)]"
                >
                  <span aria-hidden="true" className="pointer-events-none absolute inset-[5px] rounded-[12px] border border-[#d7b56d]/35" />
                  <SafeImage
                    src={brand.image}
                    alt={brand.name}
                    className="relative z-10 max-h-[96px] w-auto object-contain drop-shadow-[0_2px_5px_rgba(0,0,0,0.16)] transition-transform duration-300 group-hover:scale-105"
                  />
                </Link>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIndex((i) => (i >= maxIndex ? 0 : i + 1))}
          aria-label="Next brand"
          className="flex absolute -right-2 top-1/2 -translate-y-1/2 z-20 h-8 w-8 rounded-full bg-white border border-gray-200 text-[#222831] hover:bg-[#f48721] hover:text-white hover:border-[#f48721] items-center justify-center shadow-md lg:opacity-0 lg:group-hover/brands:opacity-100 transition-all cursor-pointer"
        >
          <ChevronRightIcon className="h-4 w-4" />
        </button>
      </div>

      {/* Orange Dot Indicators */}
      <div className="mt-5 flex items-center justify-center gap-2">
        {Array.from({ length: totalDots }).map((_, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setIndex(idx)}
            aria-label={`Brands slide ${idx + 1}`}
            className={`h-2.5 w-2.5 rounded-full transition-colors cursor-pointer ${
              idx === safeIndex
                ? "bg-[#174b39]"
                : "border border-[#b89550] bg-transparent hover:bg-[#b89550]/30"
            }`}
          />
        ))}
      </div>
    </section>
  );
}
