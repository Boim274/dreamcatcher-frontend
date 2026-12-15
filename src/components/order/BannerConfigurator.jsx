import { Minus, Plus, Ruler, Layers, CheckCircle2, Info, MoveHorizontal, MoveVertical } from 'lucide-react';
import {
  BANNER_MATERIAL,
  BANNER_ORIENTATIONS,
  BANNER_POPULAR_SIZES,
  BANNER_PORTRAIT_POPULAR_SIZES,
  BANNER_PRICE_PER_SQM,
  formatBannerArea,
  getBannerPricingSummary,
  validateBannerConfig,
} from '../../utils/bannerPricing';
import { formatRupiah } from '../../utils/formatRupiah';

/**
 * Dedicated Printing Banner Configurator:
 * - Banner Orientation: Horizontal (Ke Samping) vs Vertical (Lurus ke Bawah)
 * - Custom Width & Height (cm) manual inputs adapting clearly to orientation
 * - Optional popular size quick-fill chips matching selected orientation
 * - Fixed Flexi Banner material card (auto-selected)
 * - Quantity selector with manual input, (-) and (+) controls
 */
export default function BannerConfigurator({
  bannerConfig,
  onChange,
  pricePerSqm = BANNER_PRICE_PER_SQM,
  showErrors = false,
  compact = false,
  showDimensions = true,
  showMaterial = true,
  showQuantity = true,
  isLight = false,
  language = 'id',
}) {
  const {
    lengthCm = '',
    widthCm = '',
    quantity = 1,
    orientation = BANNER_ORIENTATIONS.LANDSCAPE,
  } = bannerConfig || {};

  const isPortrait = orientation === BANNER_ORIENTATIONS.PORTRAIT;
  const { errors } = validateBannerConfig(bannerConfig);
  const { areaSqm, unitPrice } = getBannerPricingSummary(bannerConfig, pricePerSqm);
  const presets = isPortrait ? BANNER_PORTRAIT_POPULAR_SIZES : BANNER_POPULAR_SIZES;

  const handleOrientationChange = (nextOrientation) => {
    if (nextOrientation === orientation) return;

    const lNum = Number(lengthCm);
    const wNum = Number(widthCm);
    const bothValid = Number.isFinite(lNum) && lNum > 0 && Number.isFinite(wNum) && wNum > 0;

    if (bothValid && lNum !== wNum) {
      if (nextOrientation === BANNER_ORIENTATIONS.PORTRAIT && lNum > wNum) {
        onChange({ orientation: nextOrientation, lengthCm: wNum, widthCm: lNum });
        return;
      }
      if (nextOrientation === BANNER_ORIENTATIONS.LANDSCAPE && wNum > lNum) {
        onChange({ orientation: nextOrientation, lengthCm: wNum, widthCm: lNum });
        return;
      }
    }

    onChange({ orientation: nextOrientation });
  };

  const handleDimensionChange = (field, raw) => {
    if (raw === '') {
      onChange({ [field]: '' });
      return;
    }
    const cleaned = raw.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    const normalized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
    onChange({ [field]: normalized });
  };

  const handleQuantityChange = (raw) => {
    if (raw === '') {
      onChange({ quantity: '' });
      return;
    }
    const digitsOnly = raw.replace(/[^0-9]/g, '');
    if (!digitsOnly) {
      onChange({ quantity: '' });
      return;
    }
    onChange({ quantity: Math.max(1, parseInt(digitsOnly, 10)) });
  };

  const handleQuantityBlur = () => {
    const parsed = parseInt(quantity, 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
      onChange({ quantity: 1 });
    }
  };

  const adjustQuantity = (delta) => {
    const current = parseInt(quantity, 10);
    const safeCurrent = Number.isFinite(current) && current >= 1 ? current : 1;
    onChange({ quantity: Math.max(1, safeCurrent + delta) });
  };

  const inputBaseClass = (hasErr) =>
    `w-full px-3.5 py-2.5 rounded-xl border font-mono text-sm font-bold outline-none transition-all ${
      hasErr
        ? 'border-pink-500 bg-pink-500/10 focus:ring-2 focus:ring-pink-500/30'
        : isLight
        ? 'bg-white border-slate-200 text-slate-900 focus:border-primary focus:ring-2 focus:ring-primary/20'
        : 'bg-black/35 border-white/15 text-white focus:border-primary focus:ring-2 focus:ring-primary/25'
    }`;

  return (
    <div className="space-y-5">
      {/* Custom Dimensions & Orientation */}
      {showDimensions && (
        <div
          className={`rounded-2xl border p-4 sm:p-5 transition-colors space-y-4 ${
            isLight
              ? 'bg-slate-50/90 border-slate-200'
              : 'bg-white/[0.025] border-white/10'
          }`}
        >
          {/* Orientation Picker: Lurus ke Samping vs Lurus ke Bawah */}
          <div>
            <p className="text-primary text-[11px] font-bold uppercase tracking-[1.5px] mb-2">
              {language === 'en' ? 'Banner Orientation' : 'Arah / Posisi Banner'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Landscape / Lurus ke Samping */}
              <button
                type="button"
                onClick={() => handleOrientationChange(BANNER_ORIENTATIONS.LANDSCAPE)}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                  !isPortrait
                    ? 'border-primary bg-primary/15 ring-1 ring-primary/40 shadow-md shadow-primary/15'
                    : isLight
                    ? 'bg-white border-slate-200 hover:border-slate-300'
                    : 'bg-black/25 border-white/10 hover:border-white/25'
                }`}
              >
                <div
                  className={`w-12 h-9 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                    !isPortrait
                      ? 'border-primary bg-primary/20 text-primary'
                      : isLight
                      ? 'border-slate-300 bg-slate-100 text-slate-500'
                      : 'border-white/20 bg-white/5 text-zinc-400'
                  }`}
                >
                  <MoveHorizontal size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`text-xs sm:text-sm font-bold leading-tight ${
                    !isPortrait ? 'text-primary' : isLight ? 'text-slate-800' : 'text-white'
                  }`}>
                    {language === 'en' ? 'Horizontal (Wide)' : 'Lurus ke Samping'}
                  </p>
                  <p className={`text-[11px] mt-0.5 leading-snug ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                    {language === 'en' ? 'Landscape / Spanduk & Backdrop' : 'Posisi mendatar / spanduk lebar'}
                  </p>
                </div>
              </button>

              {/* Portrait / Lurus ke Bawah */}
              <button
                type="button"
                onClick={() => handleOrientationChange(BANNER_ORIENTATIONS.PORTRAIT)}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                  isPortrait
                    ? 'border-primary bg-primary/15 ring-1 ring-primary/40 shadow-md shadow-primary/15'
                    : isLight
                    ? 'bg-white border-slate-200 hover:border-slate-300'
                    : 'bg-black/25 border-white/10 hover:border-white/25'
                }`}
              >
                <div
                  className={`w-9 h-11 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors mx-1.5 ${
                    isPortrait
                      ? 'border-primary bg-primary/20 text-primary'
                      : isLight
                      ? 'border-slate-300 bg-slate-100 text-slate-500'
                      : 'border-white/20 bg-white/5 text-zinc-400'
                  }`}
                >
                  <MoveVertical size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`text-xs sm:text-sm font-bold leading-tight ${
                    isPortrait ? 'text-primary' : isLight ? 'text-slate-800' : 'text-white'
                  }`}>
                    {language === 'en' ? 'Vertical (Standing)' : 'Lurus ke Bawah'}
                  </p>
                  <p className={`text-[11px] mt-0.5 leading-snug ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                    {language === 'en' ? 'Portrait / Standing X-Banner & Umbul' : 'Posisi berdiri / memanjang vertikal'}
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div className={`border-t pt-4 ${isLight ? 'border-slate-200' : 'border-white/10'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                  <Ruler size={14} />
                </span>
                <div>
                  <p className="text-primary text-[11px] font-bold uppercase tracking-[1.5px] leading-none">
                    {language === 'en' ? 'Banner Dimensions (Custom Size)' : 'Ukuran Banner (Custom cm)'}
                  </p>
                  <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                    {language === 'en'
                      ? 'Enter any custom width & height in centimeters (cm)'
                      : 'Masukkan ukuran ke samping & ke bawah secara bebas (cm)'}
                  </p>
                </div>
              </div>

              {areaSqm > 0 && (
                <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                  {formatBannerArea(areaSqm, language)} m²
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Dimension 1: Horizontal Span */}
              <div>
                <label
                  htmlFor="banner-length-cm"
                  className={`block text-xs font-bold mb-1.5 ${
                    isLight ? 'text-slate-700' : 'text-zinc-200'
                  }`}
                >
                  {isPortrait
                    ? (language === 'en' ? 'Horizontal Width (cm)' : 'Lebar Ke Samping (cm)')
                    : (language === 'en' ? 'Banner Length / Width (cm)' : 'Panjang Ke Samping (cm)')}{' '}
                  <span className="text-pink-400">*</span>
                </label>
                <div className="relative">
                  <input
                    id="banner-length-cm"
                    type="number"
                    inputMode="decimal"
                    min="1"
                    step="any"
                    value={lengthCm}
                    onChange={(e) => handleDimensionChange('lengthCm', e.target.value)}
                    placeholder={isPortrait ? '80' : '200'}
                    className={`${inputBaseClass(showErrors && errors.lengthCm)} pr-12`}
                  />
                  <span
                    className={`absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold ${
                      isLight ? 'text-slate-400' : 'text-zinc-400'
                    }`}
                  >
                    cm
                  </span>
                </div>
                {showErrors && errors.lengthCm && (
                  <p className="text-[11px] text-pink-400 mt-1 font-medium">
                    {language === 'en' ? 'Value must be greater than 0 cm' : 'Ukuran harus lebih dari 0 cm'}
                  </p>
                )}
              </div>

              {/* Dimension 2: Vertical Height */}
              <div>
                <label
                  htmlFor="banner-width-cm"
                  className={`block text-xs font-bold mb-1.5 ${
                    isLight ? 'text-slate-700' : 'text-zinc-200'
                  }`}
                >
                  {isPortrait
                    ? (language === 'en' ? 'Vertical Height (cm)' : 'Panjang Ke Bawah / Tinggi (cm)')
                    : (language === 'en' ? 'Banner Height (cm)' : 'Lebar Ke Bawah / Tinggi (cm)')}{' '}
                  <span className="text-pink-400">*</span>
                </label>
                <div className="relative">
                  <input
                    id="banner-width-cm"
                    type="number"
                    inputMode="decimal"
                    min="1"
                    step="any"
                    value={widthCm}
                    onChange={(e) => handleDimensionChange('widthCm', e.target.value)}
                    placeholder={isPortrait ? '200' : '100'}
                    className={`${inputBaseClass(showErrors && errors.widthCm)} pr-12`}
                  />
                  <span
                    className={`absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold ${
                      isLight ? 'text-slate-400' : 'text-zinc-400'
                    }`}
                  >
                    cm
                  </span>
                </div>
                {showErrors && errors.widthCm && (
                  <p className="text-[11px] text-pink-400 mt-1 font-medium">
                    {language === 'en' ? 'Value must be greater than 0 cm' : 'Ukuran harus lebih dari 0 cm'}
                  </p>
                )}
              </div>
            </div>

            {/* Optional Quick-Fill Popular Sizes matching selected Orientation */}
            {!compact && (
              <div className="mt-3.5">
                <p className={`text-[10px] uppercase tracking-wider font-semibold mb-2 ${
                  isLight ? 'text-slate-500' : 'text-zinc-400'
                }`}>
                  {language === 'en'
                    ? `Popular ${isPortrait ? 'vertical' : 'horizontal'} sizes (editable anytime):`
                    : `Ukuran populer ${isPortrait ? 'lurus ke bawah' : 'lurus ke samping'} (bebas ubah manual):`}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {presets.map((preset) => {
                    const isSelected =
                      Number(lengthCm) === preset.length && Number(widthCm) === preset.width;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          onChange({ lengthCm: preset.length, widthCm: preset.width })
                        }
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-primary text-white border-primary shadow-sm shadow-primary/30'
                            : isLight
                            ? 'bg-white border-slate-200 text-slate-600 hover:border-primary/40 hover:text-primary'
                            : 'bg-white/5 border-white/10 text-zinc-300 hover:border-primary/40 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Live Area Calculation Strip */}
            <div
              className={`mt-3.5 px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-700'
                  : 'bg-black/30 border-white/10 text-zinc-200'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Info size={13} className="text-primary shrink-0" />
                <span>
                  {language === 'en' ? 'Calculated Area & Unit Price:' : 'Luas & Harga Satuan Banner:'}
                </span>
              </span>
              <span className="font-mono font-bold text-primary">
                {areaSqm > 0
                  ? `${lengthCm} × ${widthCm} cm = ${formatBannerArea(areaSqm, language)} m² • ${formatRupiah(unitPrice)} / banner`
                  : (language === 'en' ? 'Enter Width & Height > 0 cm' : 'Isi kedua ukuran > 0 cm')}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Quantity & Fixed Material */}
      {(showQuantity || showMaterial) && (
        <div className={`grid grid-cols-1 ${showQuantity && showMaterial ? 'sm:grid-cols-2' : ''} gap-4`}>
          {/* Order Quantity */}
          {showQuantity && (
            <div
              className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                isLight
                  ? 'bg-slate-50/90 border-slate-200'
                  : 'bg-white/[0.025] border-white/10'
              }`}
            >
              <label
                htmlFor="banner-quantity"
                className="text-primary text-[11px] font-bold uppercase tracking-[1.5px] block mb-1"
              >
                {language === 'en' ? 'Order Quantity' : 'Jumlah Pesanan Banner'}
              </label>
              <p className={`text-[11px] mb-3 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                {language === 'en' ? 'Minimum order: 1 banner' : 'Minimal pemesanan 1 banner'}
              </p>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => adjustQuantity(-1)}
                  disabled={Number(quantity) <= 1}
                  aria-label={language === 'en' ? 'Decrease quantity' : 'Kurangi jumlah'}
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-700 hover:border-primary/40'
                      : 'bg-white/5 border-white/15 text-white hover:border-primary/50 hover:bg-primary/15'
                  }`}
                >
                  <Minus size={16} strokeWidth={2.5} />
                </button>

                <input
                  id="banner-quantity"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={quantity}
                  onChange={(e) => handleQuantityChange(e.target.value)}
                  onBlur={handleQuantityBlur}
                  className={`${inputBaseClass(showErrors && errors.quantity)} text-center flex-1 h-11`}
                />

                <button
                  type="button"
                  onClick={() => adjustQuantity(1)}
                  aria-label={language === 'en' ? 'Increase quantity' : 'Tambah jumlah'}
                  className="w-11 h-11 rounded-xl !p-0 bg-gradient-to-tr from-primary to-[#ff58a0] hover:brightness-110 text-white flex items-center justify-center shadow-md shadow-primary/30 shrink-0 transition-all cursor-pointer active:scale-95"
                >
                  <Plus size={16} strokeWidth={2.5} className="text-white" />
                </button>
              </div>

              {!compact && (
                <div className="flex flex-wrap gap-1.5 mt-3.5">
                  {[1, 2, 3, 5, 10, 20].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onChange({ quantity: q })}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold transition-all cursor-pointer ${
                        Number(quantity) === q
                          ? 'bg-primary text-white border-primary shadow-sm shadow-primary/30'
                          : isLight
                          ? 'bg-white border-slate-200 text-slate-600 hover:border-primary/40 hover:text-primary'
                          : 'bg-white/5 border-white/10 text-zinc-300 hover:border-primary/40 hover:text-white'
                      }`}
                    >
                      {q} {language === 'en' ? (q > 1 ? 'banners' : 'banner') : 'banner'}
                    </button>
                  ))}
                </div>
              )}

              {showErrors && errors.quantity && (
                <p className="text-[11px] text-pink-400 mt-1.5 font-medium">
                  {language === 'en' ? 'Minimum quantity is 1 banner' : 'Minimal jumlah pesanan adalah 1 banner'}
                </p>
              )}
            </div>
          )}

          {/* Fixed Material: Flexi Banner */}
          {showMaterial && (
            <div
              className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between transition-colors ${
                isLight
                  ? 'bg-emerald-50/70 border-emerald-200 text-slate-800'
                  : 'bg-emerald-500/[0.07] border-emerald-500/30 text-white'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="w-7 h-7 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                      <Layers size={14} />
                    </span>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-[1.5px] text-emerald-400 block leading-none">
                        {language === 'en' ? 'Banner Material' : 'Bahan Banner'}
                      </span>
                      <p className={`text-sm font-bold mt-1 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        {BANNER_MATERIAL}
                      </p>
                    </div>
                  </div>
                  <p className={`text-xs mt-1.5 leading-relaxed ${isLight ? 'text-slate-600' : 'text-zinc-300'}`}>
                    {language === 'en'
                      ? 'Durable weatherproof vinyl flexi print for indoor & outdoor use (includes corner eyelets & hem).'
                      : 'Bahan Flexi Banner standar outdoor/indoor tahan hujan & panas, sudah termasuk finishing mata ayam & lipat pinggir.'}
                  </p>
                </div>

                <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold">
                    <CheckCircle2 size={11} />
                    <span>{language === 'en' ? 'Auto-Selected' : 'Otomatis Terpilih'}</span>
                  </span>
                  <span className="text-xs font-mono font-bold text-emerald-400">
                    {formatRupiah(pricePerSqm)} / m²
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
