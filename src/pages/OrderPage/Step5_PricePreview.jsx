import { useOrderStore } from '../../store/orderStore';
import { useLanguageStore } from '../../store/languageStore';
import { useThemeStore } from '../../store/themeStore';
import Icon from '../../components/ui/Icon';
import { formatRupiah } from '../../utils/formatRupiah';
import { getImageUrl } from '../../utils/getImageUrl';
import { getCleanConfigItems, SPEC_ICON_MAP, COLOR_SWATCH_MAP } from '../../utils/orderReceiptHelper';
import { Sparkles, ShieldCheck, Calculator } from 'lucide-react';
import BannerLiveMockup from '../../components/order/BannerLiveMockup';
import BannerOrderSummary from '../../components/order/BannerOrderSummary';
import {
  BANNER_PRICE_PER_SQM,
  formatBannerArea,
  getBannerPricingSummary,
} from '../../utils/bannerPricing';

export default function Step5PricePreview() {
  const { td, language } = useLanguageStore();
  const { theme } = useThemeStore();
  const isLight = theme === 'light';
  const orderStore = useOrderStore();
  const {
    selectedService,
    config,
    bannerConfig,
    bannerDesign,
    printAreas,
    getTotalQuantity,
    getPriceBreakdown,
    getSubtotal,
    getShippingCost,
    getAreaSurcharge,
    setStep,
    nextStep,
    prevStep,
  } = orderStore;

  if (!selectedService) return null;

  const isBanner = (selectedService.name || '').toLowerCase().includes('banner');
  const options = selectedService.options_config || {};

  if (isBanner) {
    const bannerRate = Number(options.price_per_sqm || selectedService.base_price) || BANNER_PRICE_PER_SQM;
    const summary = getBannerPricingSummary(bannerConfig, bannerRate);
    const shippingFee = getShippingCost();
    const bannerTotal = summary.totalPrice + shippingFee;
    const bannerDp = Math.round(bannerTotal * 0.5);
    const areaText = formatBannerArea(summary.areaSqm, language);

    return (
      <div
        className={`rounded-2xl sm:rounded-3xl border p-4 sm:p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden transition-colors ${
          isLight ? 'bg-white border-slate-200 shadow-slate-900/5 text-slate-800' : 'border-white/10 bg-white/[0.03] text-white'
        }`}
      >
        <div className="absolute -top-24 -right-24 w-60 h-60 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

        {/* Step Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 mb-5 sm:mb-6 pb-3.5 sm:pb-4 border-b ${
            isLight ? 'border-slate-100' : 'border-white/10'
          }`}
        >
          <div>
            <span className="text-[10px] font-bold tracking-[2px] uppercase text-primary bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20">
              {language === 'en' ? 'Step 4 of 5' : 'Langkah 4 dari 5'}
            </span>
            <h2
              className={`font-heading text-lg sm:text-2xl tracking-[1.5px] mt-1.5 sm:mt-2 ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}
            >
              {language === 'en' ? 'REVIEW & BANNER PRICE ESTIMATE' : 'REVIEW & ESTIMASI HARGA BANNER'}
            </h2>
          </div>
          <div className="text-right">
            <span className={`text-xs ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
              {language === 'en' ? 'Total Order:' : 'Total Pesanan:'}
            </span>
            <p className="text-base font-bold text-primary font-mono">
              {summary.quantity} {language === 'en' ? 'banner(s)' : 'banner'} ({areaText} m²)
            </p>
          </div>
        </div>

        {/* 2-Column Banner Review Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6 items-start">
          <div className="lg:col-span-6 space-y-5">
            <BannerLiveMockup
              lengthCm={summary.lengthCm}
              widthCm={summary.widthCm}
              orientation={summary.orientation}
              imageUrl={bannerDesign?.imageUrl}
              fileName={bannerDesign?.fileName}
              isLight={isLight}
              language={language}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-xs">
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={17} className="shrink-0 mt-0.5 text-emerald-400" />
                <div>
                  <p className="font-bold text-emerald-400">
                    {language === 'en' ? 'Flexi Banner Print Quality' : 'Jaminan Cetak Flexi Banner Berkualitas'}
                  </p>
                  <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-600' : 'text-zinc-300'}`}>
                    {language === 'en'
                      ? 'High-resolution weatherproof outdoor/indoor ink with corner eyelets & clean hem.'
                      : 'Tinta high-resolution tahan hujan & panas, sudah termasuk finishing mata ayam & lipat pinggir.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="text-primary text-[11px] font-bold hover:underline shrink-0 cursor-pointer"
              >
                {language === 'en' ? 'Edit Design →' : 'Ubah Desain →'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <BannerOrderSummary
              bannerConfig={bannerConfig}
              pricePerSqm={bannerRate}
              isLight={isLight}
              language={language}
            />

            {/* DP Estimate Highlight Card */}
            <div
              className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 ${
                isLight ? 'bg-primary/5 border-primary/25 text-slate-800' : 'bg-primary/10 border-primary/30 text-white'
              }`}
            >
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-primary block">
                  {language === 'en' ? 'Estimated Grand Total' : 'Estimasi Total Biaya'}
                </span>
                <span className="font-heading text-2xl tracking-wide text-primary">
                  {formatRupiah(bannerTotal)}
                </span>
              </div>
              <div className="text-right px-3.5 py-2.5 rounded-xl bg-primary/15 border border-primary/30">
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                  {language === 'en' ? 'Minimum DP (50%):' : 'DP Minimum (50%):'}
                </span>
                <span className="font-mono font-bold text-base text-primary">
                  {formatRupiah(bannerDp)}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-700 hover:border-primary/40 hover:text-primary'
                    : 'bg-white/5 border-white/10 text-gray-300 hover:border-primary/40 hover:text-primary'
                }`}
              >
                <Icon name="edit-2" size={12} />
                <span>{language === 'en' ? 'Edit Size / Quantity' : 'Ubah Ukuran / Jumlah'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Buttons */}
        <div
          className={`flex items-center gap-2.5 sm:gap-4 mt-8 pt-5 sm:pt-6 border-t ${
            isLight ? 'border-slate-200' : 'border-white/10'
          }`}
        >
          <button
            type="button"
            onClick={prevStep}
            className={`flex items-center justify-center gap-1.5 py-3 px-4 sm:px-6 min-h-[44px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-semibold shrink-0 cursor-pointer border transition-colors ${
              isLight
                ? 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                : 'btn-glass text-gray-300 hover:text-white border-white/10'
            }`}
          >
            <Icon name="arrow-left" size={16} /> <span>{language === 'en' ? 'Back' : 'Kembali'}</span>
          </button>
          <button
            type="button"
            onClick={nextStep}
            className="btn-gradient-primary flex-1 flex items-center justify-center gap-2 py-3 px-4 sm:px-6 min-h-[44px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-bold shadow-lg shadow-primary/25 cursor-pointer text-center"
          >
            <span>{language === 'en' ? 'Continue to Checkout' : 'Lanjut ke Checkout'}</span>
            <Icon name="arrow-right" size={16} className="shrink-0" />
          </button>
        </div>
      </div>
    );
  }

  const totalQty = getTotalQuantity();
  const breakdown = getPriceBreakdown();
  const subtotal = getSubtotal();
  const shipping = getShippingCost();
  const areaSurcharge = getAreaSurcharge();
  const totalAreaSurcharge = areaSurcharge * totalQty;
  const total = subtotal + totalAreaSurcharge + shipping;
  const dp = Math.round(total * 0.5);

  const printPositions = options.print_positions || [];
  const printSizes = options.print_sizes || [];
  const getPositionLabel = (value) => printPositions.find((p) => p.value === value)?.label || value;
  const getSizeLabel = (value) => printSizes.find((s) => s.value === value)?.label || value;

  const cleanSpecs = getCleanConfigItems(config, language, td);
  const specCards = [
    ...cleanSpecs,
    ...(cleanSpecs.some((item) => item.key === 'areaCount')
      ? []
      : [{
          key: 'areaCount',
          label: language === 'en' ? 'Print Areas' : 'Jumlah Area Cetak',
          value: language === 'en'
            ? `${printAreas.length} ${printAreas.length > 1 ? 'Areas' : 'Area'}`
            : `${printAreas.length} Area`,
        }]),
    {
      key: 'totalQuantity',
      label: language === 'en' ? 'Total Quantity' : 'Total Kuantitas',
      value: `${totalQty} pcs`,
    },
  ];

  return (
    <div
      className={`rounded-2xl sm:rounded-3xl border p-4 sm:p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden transition-colors ${
        isLight ? 'bg-white border-slate-200 shadow-slate-900/5 text-slate-800' : 'border-white/10 bg-white/[0.03] text-white'
      }`}
    >
      {/* Ambient background glow */}
      <div className="absolute -top-24 -right-24 w-60 h-60 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

      {/* Step Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 mb-5 sm:mb-6 pb-3.5 sm:pb-4 border-b ${
          isLight ? 'border-slate-100' : 'border-white/10'
        }`}
      >
        <div>
          <span className="text-[10px] font-bold tracking-[2px] uppercase text-primary bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20">
            {language === 'en' ? 'Step 4 of 5' : 'Langkah 4 dari 5'}
          </span>
          <h2
            className={`font-heading text-lg sm:text-2xl tracking-[1.5px] mt-1.5 sm:mt-2 ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            {language === 'en' ? 'REVIEW & PRICE ESTIMATE' : 'REVIEW & ESTIMASI HARGA'}
          </h2>
        </div>
        <div className="text-right">
          <span className={`text-xs ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
            {language === 'en' ? 'Total Production:' : 'Total Produksi:'}
          </span>
          <p className="text-base font-bold text-primary font-mono">{totalQty} pcs</p>
        </div>
      </div>

      {/* TOP FULL-WIDTH CARD: Production Specifications (Matching Step3 Summary UI/UX) */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 mb-6 transition-colors ${
          isLight ? 'border-slate-200 bg-slate-50/80' : 'border-white/10 bg-white/[0.025]'
        }`}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-3 pb-3 mb-3.5 border-b ${
            isLight ? 'border-slate-200/80' : 'border-white/10'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-xl bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
              <Icon name="sliders" size={14} />
            </span>
            <div>
              <p className="text-primary text-[11px] tracking-[1.5px] uppercase font-bold leading-none">
                {language === 'en' ? 'Production Specifications' : 'Spesifikasi Produksi'}
              </p>
              <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
                {language === 'en'
                  ? 'Summary of your selected shirt & screen-print configuration'
                  : 'Ringkasan spesifikasi model kaos & sablon pilihan Anda'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-semibold text-primary bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20">
              {td(selectedService.name)}
            </span>
            <button
              type="button"
              onClick={() => setStep(2)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-semibold transition-all cursor-pointer shrink-0 ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-700 hover:border-primary/40 hover:text-primary'
                  : 'bg-white/5 border-white/10 text-gray-300 hover:border-primary/40 hover:text-primary hover:bg-primary/10'
              }`}
            >
              <Icon name="edit-2" size={12} />
              <span>{language === 'en' ? 'Change' : 'Ubah'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3.5 items-stretch">
          {config.shirtModelImage && (
            <div
              className={`flex sm:flex-col items-center sm:justify-center gap-3 sm:gap-2 p-3 rounded-xl border shrink-0 sm:w-32 ${
                isLight ? 'bg-white border-slate-200' : 'bg-black/30 border-white/10'
              }`}
            >
              <img
                src={config.shirtModelImage}
                alt={config.shirtModel || 'Model Kaos'}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg object-cover border border-white/10 shrink-0"
              />
              <span
                className={`text-[11px] font-semibold sm:text-center leading-tight line-clamp-2 ${
                  isLight ? 'text-slate-700' : 'text-gray-200'
                }`}
              >
                {config.shirtModel}
              </span>
            </div>
          )}

          <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {specCards.map((spec) => {
              const iconName = SPEC_ICON_MAP[spec.key] || 'check-circle';
              const swatchHex = spec.key === 'color' ? COLOR_SWATCH_MAP[config.color] : null;
              return (
                <div
                  key={spec.key}
                  className={`px-3 py-2.5 rounded-xl border flex flex-col justify-center min-w-0 ${
                    isLight ? 'bg-white border-slate-200/90' : 'bg-black/25 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <Icon name={iconName} size={11} className="text-primary shrink-0" />
                    <span
                      className={`text-[10px] uppercase tracking-wider font-semibold truncate ${
                        isLight ? 'text-slate-500' : 'text-gray-400'
                      }`}
                    >
                      {spec.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    {swatchHex && (
                      <span
                        className="w-3 h-3 rounded-full border border-white/30 shrink-0 shadow-sm"
                        style={{ backgroundColor: swatchHex }}
                      />
                    )}
                    <span
                      className={`text-xs sm:text-[13px] font-bold truncate ${
                        isLight ? 'text-slate-900' : 'text-white'
                      }`}
                    >
                      {spec.value}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* BOTTOM 2-COLUMN GRID: Print Area Previews + Price Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6 items-start">
        {/* LEFT COLUMN: Print Areas Detail & Quality Guarantee */}
        <div className="lg:col-span-6 space-y-5">
          {printAreas.length > 0 && (
            <div
              className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                isLight ? 'border-slate-200 bg-slate-50/80' : 'border-white/10 bg-white/[0.025]'
              }`}
            >
              <div
                className={`flex items-center justify-between gap-3 pb-3 mb-3.5 border-b ${
                  isLight ? 'border-slate-200/80' : 'border-white/10'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-xl bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                    <Sparkles size={14} />
                  </span>
                  <div>
                    <p className="text-primary text-[11px] tracking-[1.5px] uppercase font-bold leading-none">
                      {language === 'en' ? 'Print Area Details & Designs' : 'Detail Area Cetak & Desain'}
                    </p>
                    <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
                      {language === 'en' ? 'Print position, size & uploaded artwork' : 'Posisi, dimensi cetak & preview desain'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-semibold transition-all cursor-pointer shrink-0 ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-700 hover:border-primary/40 hover:text-primary'
                      : 'bg-white/5 border-white/10 text-gray-300 hover:border-primary/40 hover:text-primary hover:bg-primary/10'
                  }`}
                >
                  <Icon name="edit-2" size={12} />
                  <span>{language === 'en' ? 'Edit' : 'Ubah'}</span>
                </button>
              </div>

              <div className="space-y-3">
                {printAreas.map((area, index) => (
                  <div
                    key={index}
                    className={`flex items-center gap-3.5 p-3 rounded-xl border ${
                      isLight ? 'bg-white border-slate-200/90' : 'bg-black/25 border-white/10'
                    }`}
                  >
                    {area.design?.imageUrl ? (
                      <div
                        className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl border p-1.5 overflow-hidden flex items-center justify-center shrink-0 ${
                          isLight ? 'border-slate-200 bg-slate-100' : 'border-white/10 bg-black/50'
                        }`}
                      >
                        <img
                          src={getImageUrl(area.design.imageUrl)}
                          alt={language === 'en' ? `Design Area ${index + 1}` : `Desain Area ${index + 1}`}
                          className="w-full h-full object-contain"
                        />
                        <span className="absolute top-1 left-1 w-5 h-5 rounded-md bg-primary text-white font-bold text-[10px] flex items-center justify-center shadow">
                          {index + 1}
                        </span>
                      </div>
                    ) : (
                      <span className="w-10 h-10 rounded-xl bg-primary/20 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                        {index + 1}
                      </span>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] uppercase tracking-wider font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md border border-primary/20">
                          {language === 'en' ? `Area ${index + 1}` : `Area ${index + 1}`}
                        </span>
                        {index === 1 && areaSurcharge > 0 && (
                          <span className="text-primary text-[10px] font-bold bg-primary/10 px-2 py-0.5 rounded-md border border-primary/20">
                            +{formatRupiah(areaSurcharge)}/pcs
                          </span>
                        )}
                      </div>
                      <p className={`font-bold text-xs sm:text-sm mt-1 truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        {td(getPositionLabel(area.position))}
                      </p>
                      <p className={`text-[11px] mt-0.5 font-mono ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                        {language === 'en' ? 'Size: ' : 'Dimensi: '}{getSizeLabel(area.printSize)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Guarantee / Production Info Notice */}
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs flex items-start gap-3">
            <ShieldCheck size={18} className="shrink-0 mt-0.5 text-emerald-400" />
            <div className={`leading-relaxed ${isLight ? 'text-slate-600' : 'text-zinc-300'}`}>
              <p className="font-bold text-emerald-400">
                {language === 'en' ? 'Dreamcatcher Print Quality Guarantee' : 'Garansi Kualitas Sablon Dreamcatcher'}
              </p>
              <p className="text-[11px] mt-0.5 opacity-90">
                {language === 'en'
                  ? 'Neat finishing, durable ink, wash-resistant. Estimated production 3–5 business days after DP confirmation.'
                  : 'Pengerjaan rapi, tinta sablon awet dan tahan cuci berkali-kali. Estimasi pengerjaan 3–5 hari kerja setelah DP diterima.'}
              </p>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Price Breakdown & Estimate Card */}
        <div className="lg:col-span-6">
          <div
            className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
              isLight ? 'border-slate-200 bg-slate-50/80 shadow-sm' : 'border-white/10 bg-white/[0.025]'
            }`}
          >
            <div
              className={`flex items-center justify-between gap-3 pb-3 mb-4 border-b ${
                isLight ? 'border-slate-200/80' : 'border-white/10'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-xl bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                  <Calculator size={14} />
                </span>
                <div>
                  <p className="text-primary text-[11px] tracking-[1.5px] uppercase font-bold leading-none">
                    {language === 'en' ? 'Price Breakdown & Estimation' : 'Rincian Estimasi Biaya'}
                  </p>
                  <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
                    {language === 'en' ? 'Calculation per size & down payment estimate' : 'Kalkulasi harga per ukuran & estimasi DP'}
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                {language === 'en' ? 'Estimate' : 'Estimasi'}
              </span>
            </div>

            {/* Table of sizes & prices */}
            <div
              className={`rounded-xl border overflow-hidden ${
                isLight ? 'bg-white border-slate-200/90' : 'bg-black/25 border-white/10'
              }`}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr
                      className={`border-b text-[10px] font-bold uppercase tracking-wider ${
                        isLight ? 'border-slate-200 bg-slate-50 text-slate-500' : 'border-white/10 bg-white/[0.02] text-gray-400'
                      }`}
                    >
                      <th className="text-left py-2.5 px-3">{language === 'en' ? 'Size' : 'Ukuran'}</th>
                      <th className="text-center py-2.5 px-2">Qty</th>
                      <th className="text-right py-2.5 px-2">{language === 'en' ? 'Unit Price' : 'Harga Satuan'}</th>
                      <th className="text-right py-2.5 px-3">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isLight ? 'divide-slate-100' : 'divide-white/5'}`}>
                    {breakdown.map(({ size, qty, unitPrice, subtotal: sizeSubtotal }) => (
                      <tr key={size}>
                        <td className="py-2.5 px-3 font-bold">
                          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 text-[11px]">
                            {size}
                          </span>
                        </td>
                        <td className="text-center py-2.5 px-2 font-mono opacity-85">{qty} pcs</td>
                        <td className="text-right py-2.5 px-2 font-mono opacity-85">{formatRupiah(unitPrice)}</td>
                        <td className="text-right py-2.5 px-3 font-mono font-semibold">{formatRupiah(sizeSubtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Subtotal & Surcharge calculation */}
            <div
              className={`mt-4 pt-3 border-t border-dashed space-y-2 text-xs font-mono ${
                isLight ? 'border-slate-200' : 'border-white/10'
              }`}
            >
              <div className="flex justify-between items-center opacity-85">
                <span>{language === 'en' ? `Product Subtotal (${totalQty} pcs):` : `Subtotal Produk (${totalQty} pcs):`}</span>
                <span className="font-semibold">{formatRupiah(subtotal)}</span>
              </div>
              {areaSurcharge > 0 && (
                <div className="flex justify-between items-center text-primary font-semibold">
                  <span>{language === 'en' ? 'Print Area 2 Surcharge:' : 'Surcharge Area Sablon 2:'}</span>
                  <span>+{formatRupiah(totalAreaSurcharge)}</span>
                </div>
              )}
            </div>

            {/* Total Highlight & Down Payment (DP) Card */}
            <div
              className={`mt-4 p-4 rounded-xl border flex flex-wrap justify-between items-center gap-3 ${
                isLight
                  ? 'bg-primary/5 border-primary/20 text-slate-800'
                  : 'bg-primary/10 border-primary/25 text-white'
              }`}
            >
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-primary block">
                  {language === 'en' ? 'Estimated Total' : 'Estimasi Total Biaya'}
                </span>
                <span className="font-heading text-2xl tracking-wide text-primary">
                  {formatRupiah(total)}
                </span>
              </div>
              <div className="text-right px-3.5 py-2.5 rounded-xl bg-primary/15 border border-primary/30">
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                  {language === 'en' ? 'Minimum DP (50%):' : 'DP Minimum (50%):'}
                </span>
                <span className="font-mono font-bold text-base text-primary">
                  {formatRupiah(dp)}
                </span>
              </div>
            </div>

            <p className={`text-[11px] mt-3 leading-relaxed ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
              {language === 'en'
                ? '* Down payment is confirmed in the next step. Final shipping fee will be adjusted according to delivery location.'
                : '* Pembayaran uang muka (DP) dikonfirmasi pada langkah berikutnya. Ongkir final disesuaikan dengan kurir/alamat pengiriman.'}
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Buttons */}
      <div className={`flex items-center gap-2.5 sm:gap-4 mt-8 pt-5 sm:pt-6 border-t ${
        isLight ? 'border-slate-200' : 'border-white/10'
      }`}>
        <button
          type="button"
          onClick={prevStep}
          className={`flex items-center justify-center gap-1.5 py-3 px-4 sm:px-6 min-h-[44px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-semibold shrink-0 cursor-pointer border transition-colors ${
            isLight
              ? 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              : 'btn-glass text-gray-300 hover:text-white border-white/10'
          }`}
        >
          <Icon name="arrow-left" size={16} /> <span>{language === 'en' ? 'Back' : 'Kembali'}</span>
        </button>
        <button
          type="button"
          onClick={nextStep}
          className="btn-gradient-primary flex-1 flex items-center justify-center gap-2 py-3 px-4 sm:px-6 min-h-[44px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-bold shadow-lg shadow-primary/25 cursor-pointer text-center"
        >
          <span>{language === 'en' ? 'Continue' : 'Lanjut'}</span>
          <Icon name="arrow-right" size={16} className="shrink-0" />
        </button>
      </div>
    </div>
  );
}
