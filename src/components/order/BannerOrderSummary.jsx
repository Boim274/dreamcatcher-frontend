import { Calculator, Layers, Maximize2, Package, Sparkles } from 'lucide-react';
import { formatRupiah } from '../../utils/formatRupiah';
import {
  BANNER_ORIENTATIONS,
  formatBannerArea,
  getBannerPricingSummary,
} from '../../utils/bannerPricing';

/**
 * Real-time Order Summary card exclusively for Printing Banner.
 * Dynamically reflects custom cm dimensions, calculated area (m²),
 * fixed Flexi Banner rate (Rp 25.000/m²), quantity, and total price.
 */
export default function BannerOrderSummary({
  bannerConfig,
  pricePerSqm = 25000,
  isLight = false,
  language = 'id',
  showFormulaHint = true,
}) {
  const {
    lengthCm,
    widthCm,
    quantity,
    material,
    orientation,
    areaSqm,
    unitPrice,
    totalPrice,
  } = getBannerPricingSummary(bannerConfig, pricePerSqm);

  const hasValidSize = lengthCm > 0 && widthCm > 0;
  const orientationLabel = orientation === BANNER_ORIENTATIONS.PORTRAIT
    ? (language === 'en' ? 'Vertical (Portrait)' : 'Lurus ke Bawah (Vertikal)')
    : (language === 'en' ? 'Horizontal (Landscape)' : 'Lurus ke Samping (Horizontal)');

  const rows = [
    {
      label: language === 'en' ? 'Service' : 'Layanan',
      value: 'Printing Banner',
      icon: Sparkles,
    },
    {
      label: language === 'en' ? 'Orientation' : 'Orientasi',
      value: orientationLabel,
    },
    {
      label: language === 'en' ? 'Material' : 'Bahan',
      value: material,
      icon: Layers,
    },
    {
      label: language === 'en' ? 'Size' : 'Ukuran',
      value: hasValidSize ? `${lengthCm} × ${widthCm} cm` : '—',
      icon: Maximize2,
      mono: true,
    },
    {
      label: language === 'en' ? 'Area' : 'Luas',
      value: hasValidSize ? `${formatBannerArea(areaSqm, language)} m²` : '0 m²',
      mono: true,
      highlight: hasValidSize,
    },
    {
      label: language === 'en' ? 'Rate per m²' : 'Harga per m²',
      value: formatRupiah(pricePerSqm),
      mono: true,
    },
    {
      label: language === 'en' ? 'Price per banner' : 'Harga per banner',
      value: formatRupiah(unitPrice),
      mono: true,
      bold: true,
    },
    {
      label: language === 'en' ? 'Quantity' : 'Jumlah',
      value: `${quantity || 0} ${language === 'en' ? 'banner(s)' : 'banner'}`,
      icon: Package,
      mono: true,
    },
  ];

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
        isLight
          ? 'bg-white border-slate-200 shadow-sm text-slate-800'
          : 'bg-white/[0.03] border-white/10 text-white'
      }`}
    >
      <div
        className={`flex items-center justify-between gap-2 pb-3 mb-3 border-b ${
          isLight ? 'border-slate-200/80' : 'border-white/10'
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-xl bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
            <Calculator size={14} />
          </span>
          <div>
            <p className="text-primary text-[11px] font-bold uppercase tracking-[1.5px] leading-none">
              {language === 'en' ? 'Order Summary' : 'Ringkasan Pesanan'}
            </p>
            <p className={`text-[10px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
              {language === 'en' ? 'Real-time automatic pricing' : 'Kalkulasi harga otomatis real-time'}
            </p>
          </div>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
          Live
        </span>
      </div>

      {/* Specification Rows */}
      <div className="space-y-2 text-xs">
        {rows.map((row) => (
          <div
            key={row.label}
            className={`flex items-center justify-between gap-3 py-1.5 border-b last:border-b-0 ${
              isLight ? 'border-slate-100' : 'border-white/5'
            }`}
          >
            <span className={`font-medium ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
              {row.label}
            </span>
            <span
              className={`text-right ${row.mono ? 'font-mono' : ''} ${
                row.highlight
                  ? 'font-bold text-emerald-400'
                  : row.bold
                  ? `font-bold ${isLight ? 'text-slate-900' : 'text-white'}`
                  : `font-semibold ${isLight ? 'text-slate-800' : 'text-zinc-100'}`
              }`}
            >
              {row.value}
            </span>
          </div>
        ))}
      </div>

      {/* Formula Helper */}
      {showFormulaHint && hasValidSize && (
        <div
          className={`mt-3 px-3 py-2 rounded-xl border text-[11px] font-mono ${
            isLight
              ? 'bg-slate-50 border-slate-200 text-slate-600'
              : 'bg-black/25 border-white/10 text-zinc-400'
          }`}
        >
          ({lengthCm} × {widthCm} ÷ 10.000) = {formatBannerArea(areaSqm, language)} m² × {formatRupiah(pricePerSqm)} × {quantity || 0}
        </div>
      )}

      {/* Highlighted Real-Time Total */}
      <div
        className={`mt-4 p-4 rounded-xl border flex items-center justify-between gap-3 transition-all duration-300 ${
          isLight
            ? 'bg-primary/5 border-primary/25'
            : 'bg-primary/15 border-primary/35 shadow-lg shadow-primary/10'
        }`}
      >
        <span className="text-xs font-bold uppercase tracking-[1.5px] text-primary">
          TOTAL
        </span>
        <span
          key={totalPrice}
          className="font-heading text-2xl sm:text-[26px] tracking-wide text-primary animate-pulse-once"
        >
          {formatRupiah(totalPrice)}
        </span>
      </div>
    </div>
  );
}
