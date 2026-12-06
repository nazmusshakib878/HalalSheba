<?php

namespace App\Services;

use Mpdf\Mpdf;
use Mpdf\Config\ConfigVariables;
use Mpdf\Config\FontVariables;

/**
 * Generates a professional invoice PDF for an order using mPDF.
 *
 * Uses the Hind Siliguri Bengali font (stored in storage/app/fonts) with full
 * OpenType layout enabled so Bengali product names, customer names and
 * addresses render with correct shaping (conjuncts joined, no tofu boxes).
 *
 * All monetary values on the order / items are in paisa; they are divided
 * by 100 for display in taka, matching the convention used by
 * NotificationService.
 */
class InvoicePdfService
{
    /**
     * @param  object       $order    Order row (reference, name, phone, address, district,
     *                                subtotal, discount, combo_discount, delivery_charge,
     *                                total, payment_method, created_at) — amounts in paisa.
     * @param  object|null  $customer Customer row (optional; name/phone fall back to order).
     * @param  array        $items    Order items (name, quantity, price in paisa = unit price).
     * @return string Raw PDF bytes.
     */
    public static function generate(object $order, ?object $customer = null, array $items = []): string
    {
        $fontDir = dirname(__DIR__, 2) . '/storage/app/fonts';

        $tempDir = dirname(__DIR__, 2) . '/storage/app/mpdf-temp';
        if (!is_dir($tempDir)) {
            @mkdir($tempDir, 0775, true);
        }

        $defaultConfig = (new ConfigVariables())->getDefaults();
        $defaultFontConfig = (new FontVariables())->getDefaults();

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A5',
            'margin_left' => 10,
            'margin_right' => 10,
            'margin_top' => 10,
            'margin_bottom' => 10,
            'fontDir' => array_merge($defaultConfig['fontDir'], [$fontDir]),
            'fontdata' => $defaultFontConfig['fontdata'] + [
                'hindsiliguri' => [
                    'R' => 'HindSiliguri-Regular.ttf',
                    'B' => 'HindSiliguri-Bold.ttf',
                    'useOTL' => 0xFF,
                    'useKashida' => 75,
                ],
            ],
            'default_font' => 'hindsiliguri',
            'tempDir' => $tempDir,
        ]);

        $mpdf->WriteHTML(self::buildHtml($order, $customer, $items));

        return $mpdf->Output('', 'S');
    }

    private static function money(int|float $paisa): string
    {
        return '৳' . number_format($paisa / 100, 2);
    }

    private static function e($value): string
    {
        return htmlspecialchars((string) ($value ?? ''), ENT_QUOTES, 'UTF-8');
    }

    private static function buildHtml(object $order, ?object $customer, array $items): string
    {
        $ref = strtoupper(substr($order->reference ?? 'ORDER', 0, 8));

        $custName = $customer->name ?? ($order->name ?? 'Customer');
        $custPhone = $customer->phone ?? ($order->phone ?? '');
        $custAddress = $order->address ?? '';
        $custDistrict = $order->district ?? '';

        $dateStr = '';
        if (!empty($order->created_at)) {
            $ts = strtotime((string) $order->created_at);
            if ($ts !== false) {
                $dateStr = date('d M Y, h:i A', $ts);
            }
        }

        $paymentMethod = (string) ($order->payment_method ?? 'cod');
        $paymentLabel = strtolower($paymentMethod) === 'cod'
            ? 'Cash on Delivery'
            : ucfirst(str_replace('_', ' ', $paymentMethod));

        $rowsHtml = '';
        $i = 0;
        foreach ($items as $it) {
            $i++;
            $iName = is_array($it) ? ($it['name'] ?? 'Item') : ($it->name ?? 'Item');
            $iQty = (int) (is_array($it) ? ($it['quantity'] ?? 1) : ($it->quantity ?? 1));
            $iPrice = (float) (is_array($it) ? ($it['price'] ?? 0) : ($it->price ?? 0)); // paisa, unit price
            $lineAmount = $iPrice * $iQty;
            $bg = $i % 2 === 0 ? 'background:#f8fafc;' : '';
            $rowsHtml .= '<tr style="' . $bg . '">'
                . '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:center;">' . $i . '</td>'
                . '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;">' . self::e($iName) . '</td>'
                . '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:center;">' . $iQty . '</td>'
                . '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">' . self::money($iPrice) . '</td>'
                . '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:bold;">' . self::money($lineAmount) . '</td>'
                . '</tr>';
        }

        $subtotal = (float) ($order->subtotal ?? 0);
        $discount = (float) ($order->discount ?? 0);
        $comboDiscount = (float) ($order->combo_discount ?? 0);
        $deliveryCharge = (float) ($order->delivery_charge ?? 0);
        $total = (float) ($order->total ?? 0);

        $discountRow = $discount > 0
            ? '<tr><td style="padding:5px 8px;color:#475569;width:55%;">Discount</td><td style="padding:5px 8px;text-align:right;color:#dc2626;">−' . self::money($discount) . '</td></tr>'
            : '';
        $comboRow = $comboDiscount > 0
            ? '<tr><td style="padding:5px 8px;color:#475569;width:55%;">Combo Discount</td><td style="padding:5px 8px;text-align:right;color:#dc2626;">−' . self::money($comboDiscount) . '</td></tr>'
            : '';

        $addressLine = trim($custAddress . ($custDistrict ? ', ' . $custDistrict : ''), ', ');

        return '
<style>
    body { font-family: hindsiliguri; color: #1e293b; font-size: 11pt; }
    .header { background: #075744; color: #ffffff; padding: 16px 18px; }
    .store-name { font-size: 20pt; font-weight: bold; color: #ffffff; }
    .store-sub { font-size: 9pt; color: #a7f3d0; }
    .invoice-word { font-size: 16pt; font-weight: bold; color: #ffffff; text-align: right; letter-spacing: 2px; }
    .meta { font-size: 10pt; color: #334155; }
    .meta td { padding: 3px 0; }
    .section-title { font-size: 10pt; font-weight: bold; color: #075744; text-transform: uppercase; margin: 0 0 4px 0; }
    .items { width: 100%; border-collapse: collapse; font-size: 10.5pt; }
    .items th { background: #075744; color: #ffffff; padding: 8px; text-align: left; }
    .totals { width: 62%; margin-left: 38%; border-collapse: collapse; font-size: 10.5pt; }
    .grand-total { background: #f0fdf4; border-top: 2px solid #075744; }
    .grand-total td { padding: 8px; font-weight: bold; font-size: 12pt; color: #075744; }
    .footer { text-align: center; color: #64748b; font-size: 9.5pt; margin-top: 26px; border-top: 1px solid #e2e8f0; padding-top: 10px; }
</style>

<table width="100%" cellpadding="0" cellspacing="0"><tr>
    <td class="header">
        <table width="100%" cellpadding="0" cellspacing="0"><tr>
            <td>
                <div class="store-name">Halal Sheba</div>
                <div class="store-sub">হালাল সেবা — বিশ্বস্ত অনলাইন শপ &nbsp;|&nbsp; Phone: 01313-946402</div>
            </td>
            <td class="invoice-word">INVOICE</td>
        </tr></table>
    </td>
</tr></table>

<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;"><tr>
    <td style="width:55%;vertical-align:top;">
        <p class="section-title">Bill To</p>
        <div style="font-size:12pt;font-weight:bold;">' . self::e($custName) . '</div>
        <div class="meta">Phone: ' . self::e($custPhone) . '</div>
        <div class="meta">' . self::e($addressLine) . '</div>
    </td>
    <td style="width:45%;vertical-align:top;">
        <table class="meta" width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="color:#64748b;">Invoice No:</td><td style="text-align:right;font-weight:bold;">#' . self::e($ref) . '</td></tr>
            <tr><td style="color:#64748b;">Date:</td><td style="text-align:right;">' . self::e($dateStr) . '</td></tr>
            <tr><td style="color:#64748b;">Payment:</td><td style="text-align:right;">' . self::e($paymentLabel) . '</td></tr>
        </table>
    </td>
</tr></table>

<table class="items" style="margin-top:16px;">
    <tr>
        <th style="width:8%;text-align:center;">#</th>
        <th style="width:44%;">Product</th>
        <th style="width:10%;text-align:center;">Qty</th>
        <th style="width:18%;text-align:right;">Unit Price</th>
        <th style="width:20%;text-align:right;">Amount</th>
    </tr>
    ' . $rowsHtml . '
</table>

<table class="totals" style="margin-top:12px;">
    <tr><td style="padding:5px 8px;color:#475569;width:55%;">Subtotal</td><td style="padding:5px 8px;text-align:right;">' . self::money($subtotal) . '</td></tr>
    ' . $discountRow . '
    ' . $comboRow . '
    <tr><td style="padding:5px 8px;color:#475569;width:55%;white-space:nowrap;">Delivery Charge</td><td style="padding:5px 8px;text-align:right;">' . self::money($deliveryCharge) . '</td></tr>
    <tr class="grand-total"><td style="width:55%;">Grand Total</td><td style="text-align:right;">' . self::money($total) . '</td></tr>
</table>

<div class="footer">
    Thank you for ordering from Halal Sheba!<br/>
    Any question about this order? Call us: <b>01313-946402</b>
</div>';
    }
}
