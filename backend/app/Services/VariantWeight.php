<?php
namespace App\Services;

/**
 * Resolves the weight (in kilograms) of a product variant from server-side
 * data only. The client never supplies weights.
 *
 * Resolution order:
 *  1. The explicit `variants.weight_kg` column, when an admin has set it.
 *  2. Parsed from the variant name — the way this catalog has always stored
 *     size. Names look like "১ কেজি", "1 Kg", "৫০০ গ্রাম", "500g", "2 KG".
 *     Bengali digits are normalised to Latin digits before parsing (the
 *     same name-based convention the 2026_12_01 free-delivery migration
 *     used when it matched variant names LIKE '%১ কেজি%' / '%1 Kg%').
 *
 * Returns null when no weight can be determined; callers must treat such a
 * variant as unusable inside a weight-based combo.
 */
class VariantWeight {
    private const BENGALI_DIGITS = [
        '০' => '0', '১' => '1', '২' => '2', '৩' => '3', '৪' => '4',
        '৫' => '5', '৬' => '6', '৭' => '7', '৮' => '8', '৯' => '9',
    ];

    public static function resolveKg(object $variant): ?float {
        $explicit = $variant->weight_kg ?? null;
        if ($explicit !== null && (float)$explicit > 0) {
            return (float)$explicit;
        }
        return self::parseKg((string)($variant->name ?? ''));
    }

    public static function parseKg(string $name): ?float {
        $text = strtr($name, self::BENGALI_DIGITS);
        $text = str_replace(['．', '।'], '.', $text);

        // Kilograms first so the "g" of "kg" is never read as grams.
        if (preg_match('/(\d+(?:\.\d+)?)\s*(?:কেজি|kg|kgs|kilo|kilogram|kilograms)/iu', $text, $m)) {
            $kg = (float)$m[1];
            return $kg > 0 ? $kg : null;
        }
        if (preg_match('/(\d+(?:\.\d+)?)\s*(?:গ্রাম|g|gm|gms|gram|grams)/iu', $text, $m)) {
            $kg = (float)$m[1] / 1000;
            return $kg > 0 ? $kg : null;
        }
        return null;
    }

    /** Format a kg amount the way the storefront shows it: 3 -> "3", 0.5 -> "0.5". */
    public static function formatKg(float $kg): string {
        $formatted = rtrim(rtrim(number_format($kg, 3, '.', ''), '0'), '.');
        return $formatted === '' ? '0' : $formatted;
    }

    /** Two weights count as equal when they differ by less than a gram. */
    public static function equals(float $a, float $b): bool {
        return abs($a - $b) < 0.001;
    }
}
