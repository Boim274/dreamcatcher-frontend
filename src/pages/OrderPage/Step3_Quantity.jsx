import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useOrderStore } from '../../store/orderStore';
import { useLanguageStore } from '../../store/languageStore';
import { useThemeStore } from '../../store/themeStore';
import Icon from '../../components/ui/Icon';
import { useToast } from '../../components/ui/Toast';
import { formatRupiah } from '../../utils/formatRupiah';
import { getCleanConfigItems, SPEC_ICON_MAP, COLOR_SWATCH_MAP } from '../../utils/orderReceiptHelper';
import BannerConfigurator from '../../components/order/BannerConfigurator';
import BannerOrderSummary from '../../components/order/BannerOrderSummary';
import {
  BANNER_MATERIAL,
  BANNER_PRICE_PER_SQM,
  formatBannerArea,
  getBannerPricingSummary,
  validateBannerConfig,
} from '../../utils/bannerPricing';

const LUSIN_PRESETS = [
  { lusin: 1, pcs: 12 },
  { lusin: 2, pcs: 24 },
  { lusin: 3, pcs: 36 },
  { lusin: 4, pcs: 48 },
  { lusin: 5, pcs: 60 },
  { lusin: 6, pcs: 72 },
];

export const ADULT_SIZES = [
  { size: 'S', label: 'S', name: 'Small', desc: 'LD: 94 cm · P: 68 cm', surcharge: 0 },
  { size: 'M', label: 'M', name: 'Medium', desc: 'LD: 98 cm · P: 70 cm', surcharge: 0 },
  { size: 'L', label: 'L', name: 'Large', desc: 'LD: 104 cm · P: 72 cm', surcharge: 0 },
  { size: 'XL', label: 'XL', name: 'Extra Large', desc: 'LD: 110 cm · P: 74 cm', surcharge: 0 },
  { size: 'XXL', label: 'XXL', name: 'Double XL', desc: 'LD: 116 cm · P: 76 cm', surcharge: 5000 },
  { size: '3XL', label: '3XL', name: 'Triple XL', desc: 'LD: 122 cm · P: 78 cm', surcharge: 10000 },
  { size: '4XL', label: '4XL', name: 'Quadruple XL', desc: 'LD: 128 cm · P: 80 cm', surcharge: 17000 },
];

export const KIDS_SIZES = [
  { size: 'Kids XS', label: 'Kids XS', name: '1 - 2 Tahun', desc: 'LD: 62 cm · P: 40 cm', surcharge: 0 },
  { size: 'Kids S', label: 'Kids S', name: '3 - 4 Tahun', desc: 'LD: 68 cm · P: 44 cm', surcharge: 0 },
  { size: 'Kids M', label: 'Kids M', name: '5 - 6 Tahun', desc: 'LD: 74 cm · P: 48 cm', surcharge: 0 },
  { size: 'Kids L', label: 'Kids L', name: '7 - 8 Tahun', desc: 'LD: 80 cm · P: 53 cm', surcharge: 0 },
  { size: 'Kids XL', label: 'Kids XL', name: '9 - 10 Tahun', desc: 'LD: 86 cm · P: 57 cm', surcharge: 0 },
];

export default function Step3Quantity() {
  const {
    selectedService,
    config,
    bannerConfig,
    setBannerConfig,
    bannerDesign,
    sizeQuantities,
    setSizeQuantity,
    getTotalQuantity,
    getBasePrice,
    getSizePrice,
    getPriceBreakdown,
    nextStep,
    prevStep,
  } = useOrderStore();

  const { t, td, language } = useLanguageStore();
  const toast = useToast();
  const { theme } = useThemeStore();
  const isLight = theme === 'light';

  // Tab State: 'adult' | 'kids' | 'all' (always default to adult since kids is Coming Soon)
  const [activeTab, setActiveTab] = useState('adult');
  const [showSizeGuideModal, setShowSizeGuideModal] = useState(false);
  const [showBannerErrors, setShowBannerErrors] = useState(false);

  // Close size guide modal on Escape
  useEffect(() => {
    if (!showSizeGuideModal) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setShowSizeGuideModal(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showSizeGuideModal]);

  // Ensure no kids quantities remain active while kids sizing is Coming Soon
  useEffect(() => {
    KIDS_SIZES.forEach((s) => {
      if ((sizeQuantities?.[s.size] || 0) > 0) {
        setSizeQuantity(s.size, 0);
      }
    });
  }, []);

  if (!selectedService) return null;

  const serviceName = (selectedService.name || '').toLowerCase();
  const isKaos = serviceName.includes('kaos') || Boolean(config.sablonType);
  const isBanner = serviceName.includes('banner');

  const isLusinan = config.purchaseMethod === 'Lusinan';
  const minOrder = isLusinan ? 12 : (selectedService.minimum_order || 1);

  const parseConfig = (cfg) => {
    if (!cfg) return {};
    if (typeof cfg === 'string') {
      try {
        const p = JSON.parse(cfg);
        return typeof p === 'string' ? JSON.parse(p) : p;
      } catch (e) {
        return {};
      }
    }
    return cfg;
  };

  const options = parseConfig(selectedService.options_config);
  const bannerRatePerSqm = Number(options.price_per_sqm || selectedService.base_price) || BANNER_PRICE_PER_SQM;

  if (isBanner) {
    const summary = getBannerPricingSummary(bannerConfig, bannerRatePerSqm);
    const areaText = formatBannerArea(summary.areaSqm, language);

    const handleBannerNext = () => {
      setShowBannerErrors(true);
      const { isValid, errors: bErrors } = validateBannerConfig(bannerConfig);
      if (!isValid) {
        if (bErrors.lengthCm) {
          toast.warning(language === 'en' ? 'Enter valid banner length (> 0 cm)' : 'Masukkan panjang banner yang valid (> 0 cm)');
        } else if (bErrors.widthCm) {
          toast.warning(language === 'en' ? 'Enter valid banner width (> 0 cm)' : 'Masukkan lebar banner yang valid (> 0 cm)');
        } else {
          toast.warning(language === 'en' ? 'Minimum banner quantity is 1' : 'Minimal jumlah pesanan banner adalah 1');
        }
        return;
      }
      nextStep();
    };

    return (
      <div className={`rounded-2xl sm:rounded-3xl border p-4 sm:p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden transition-colors ${
        isLight ? 'bg-white border-slate-200 shadow-slate-900/5 text-slate-800' : 'border-white/10 bg-white/[0.03] text-white'
      }`}>
        <div className="absolute -top-24 -right-24 w-60 h-60 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

        {/* Step Header */}
        <div className={`flex flex-wrap items-center justify-between gap-2 mb-5 sm:mb-6 pb-3.5 sm:pb-4 border-b ${
          isLight ? 'border-slate-100' : 'border-white/10'
        }`}>
          <div>
            <span className="text-[10px] font-bold tracking-[2px] uppercase text-primary bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20">
              {language === 'en' ? 'Step 2 of 5' : 'Langkah 2 dari 5'}
            </span>
            <h2 className={`font-heading text-lg sm:text-2xl tracking-[1.5px] mt-1.5 sm:mt-2 ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}>
              {language === 'en' ? 'BANNER QUANTITY' : 'JUMLAH PESANAN BANNER'}
            </h2>
          </div>
          <div className="text-right">
            <span className={`text-xs ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
              {language === 'en' ? 'Service:' : 'Layanan:'}
            </span>
            <p className={`text-sm font-semibold ${isLight ? 'text-slate-800' : 'text-white'}`}>
              {td(selectedService.name)}
            </p>
          </div>
        </div>

        {/* Compact Specs Strip from Step 1 */}
        <div className={`rounded-2xl border p-4 mb-6 flex flex-wrap items-center justify-between gap-3 ${
          isLight ? 'border-slate-200 bg-slate-50/80' : 'border-white/10 bg-white/[0.025]'
        }`}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <div>
              <span className={`text-[10px] uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                {language === 'en' ? 'Orientation' : 'Orientasi'}
              </span>
              <span className="font-bold text-primary">
                {bannerConfig?.orientation === 'portrait'
                  ? (language === 'en' ? 'Vertical' : 'Lurus ke Bawah')
                  : (language === 'en' ? 'Horizontal' : 'Lurus ke Samping')}
              </span>
            </div>
            <div>
              <span className={`text-[10px] uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                {language === 'en' ? 'Material' : 'Bahan'}
              </span>
              <span className="font-bold text-emerald-400">{BANNER_MATERIAL}</span>
            </div>
            <div>
              <span className={`text-[10px] uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                {language === 'en' ? 'Dimensions' : 'Ukuran'}
              </span>
              <span className="font-mono font-bold">{summary.lengthCm} × {summary.widthCm} cm</span>
            </div>
            <div>
              <span className={`text-[10px] uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                {language === 'en' ? 'Area' : 'Luas'}
              </span>
              <span className="font-mono font-bold text-primary">{areaText} m²</span>
            </div>
            <div>
              <span className={`text-[10px] uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                {language === 'en' ? 'Price / Banner' : 'Harga / Banner'}
              </span>
              <span className="font-mono font-bold">{formatRupiah(summary.unitPrice)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={prevStep}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-semibold transition-all cursor-pointer shrink-0 ${
              isLight
                ? 'bg-white border-slate-200 text-slate-700 hover:border-primary/40 hover:text-primary'
                : 'bg-white/5 border-white/10 text-gray-300 hover:border-primary/40 hover:text-primary'
            }`}
          >
            <Icon name="edit-2" size={12} />
            <span>{language === 'en' ? 'Change Size' : 'Ubah Ukuran'}</span>
          </button>
        </div>

        {/* Dedicated 2-column Step 2: Quantity Selector + Real-time Price Calculation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6">
            <BannerConfigurator
              bannerConfig={bannerConfig}
              onChange={setBannerConfig}
              pricePerSqm={bannerRatePerSqm}
              showErrors={showBannerErrors}
              showDimensions={false}
              showMaterial={false}
              showQuantity={true}
              isLight={isLight}
              language={language}
            />
          </div>

          <div className="lg:col-span-6">
            <BannerOrderSummary
              bannerConfig={bannerConfig}
              pricePerSqm={bannerRatePerSqm}
              isLight={isLight}
              language={language}
            />
          </div>
        </div>

        <div className={`flex items-center gap-2.5 sm:gap-4 mt-8 pt-5 sm:pt-6 border-t ${
          isLight ? 'border-slate-200' : 'border-white/10'
        }`}>
          <button
            type="button"
            onClick={prevStep}
            className="btn-glass flex items-center justify-center gap-1.5 py-3 px-4 sm:px-6 min-h-[44px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-semibold text-gray-300 hover:text-white shrink-0 cursor-pointer"
          >
            <Icon name="arrow-left" size={16} /> <span>{language === 'en' ? 'Back' : 'Kembali'}</span>
          </button>
          <button
            type="button"
            onClick={handleBannerNext}
            className="btn-gradient-primary flex-1 flex items-center justify-center gap-2 py-3 px-4 sm:px-6 min-h-[44px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-bold shadow-lg shadow-primary/25 cursor-pointer text-center"
          >
            <span>{language === 'en' ? 'Continue to Design & Mockup' : 'Lanjut ke Desain & Mockup'}</span>
            <Icon name="arrow-right" size={16} className="shrink-0" />
          </button>
        </div>
      </div>
    );
  }

  const rawSizes = options.sizes?.length ? options.sizes : ['S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'];
  const sizePricing = options.size_pricing || {};
  const totalQty = getTotalQuantity();
  const basePrice = getBasePrice();
  const breakdown = getPriceBreakdown();
  const lusinanError = useOrderStore.getState().getLusinanValidation();

  // Quantities per group
  const adultSizeKeys = ADULT_SIZES.map((s) => s.size);
  const adultQty = adultSizeKeys.reduce((sum, s) => sum + (sizeQuantities[s] || 0), 0);
  const kidsQty = 0;

  const handleLusinanPreset = (pcs) => {
    let targetSizes = [];
    if (isKaos) {
      if (activeTab === 'kids') {
        toast.info(language === 'en'
          ? 'Kids sizes are currently Coming Soon. Please select Adult sizes.'
          : 'Ukuran anak-anak saat ini Coming Soon. Silakan pilih Ukuran Dewasa.');
        return;
      }
      targetSizes = ADULT_SIZES.slice(0, 4).map((s) => s.size); // S, M, L, XL
    } else {
      targetSizes = rawSizes;
    }

    const perSize = Math.floor(pcs / targetSizes.length);
    const remainder = pcs % targetSizes.length;

    targetSizes.forEach((size, i) => {
      const targetQty = perSize + (i < remainder ? 1 : 0);
      setSizeQuantity(size, targetQty);
    });
  };

  const handleNext = () => {
    if (totalQty < minOrder) {
      toast.warning(isLusinan
        ? (language === 'en' ? 'Minimum wholesale order is 12 pcs' : 'Minimal pemesanan lusinan adalah 12 pcs')
        : (language === 'en' ? `Minimum order is ${minOrder} pcs (current total: ${totalQty} pcs)` : `Minimum order ${minOrder} pcs (total saat ini: ${totalQty} pcs)`)
      );
      return;
    }
    if (isLusinan && lusinanError) {
      toast.warning(language === 'en' && lusinanError.includes('kelipatan 12') ? 'Total order must be a multiple of 12 pcs (1 dozen = 12 pcs)' : lusinanError);
      return;
    }
    nextStep();
  };

  const renderSizeRow = (item, optionsArg = {}) => {
    const { comingSoon = false } = optionsArg;
    const size = item.size;
    const qty = comingSoon ? 0 : (sizeQuantities[size] || 0);
    const surcharge = sizePricing[size] !== undefined ? parseInt(sizePricing[size]) : (item.surcharge || 0);
    const unitPrice = getSizePrice(size);
    const subtotal = unitPrice * qty;

    return (
      <div
        key={size}
        className={`grid grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_1fr_auto_auto] gap-2 sm:gap-3 items-center px-3 sm:px-6 py-3 sm:py-3.5 border-b border-white/5 last:border-b-0 transition-colors ${
          comingSoon
            ? 'opacity-65 select-none'
            : qty > 0
            ? isLight
              ? 'bg-primary/5'
              : 'bg-primary/[0.04]'
            : isLight
            ? 'hover:bg-slate-50'
            : 'hover:bg-white/[0.02]'
        }`}
      >
        {/* Size Badge */}
        <div className="w-11 sm:w-36 flex items-center gap-2 shrink-0">
          <span className={`inline-flex items-center justify-center font-bold text-xs sm:text-sm w-9 h-9 sm:w-auto sm:h-auto sm:px-2.5 sm:py-1 rounded-xl shrink-0 ${
            qty > 0
              ? 'bg-primary text-white shadow-sm'
              : isLight
              ? 'bg-slate-100 text-slate-800 border border-slate-200'
              : 'bg-white/5 text-gray-200 border border-white/10'
          }`}>
            {size}
          </span>
          {item.name && (
            <span className={`text-[11px] font-medium hidden sm:inline truncate ${
              isLight ? 'text-slate-500' : 'text-gray-400'
            }`}>
              {item.name}
            </span>
          )}
        </div>

        {/* Price & Dimensions */}
        <div className="text-xs sm:text-sm min-w-0 pr-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`font-semibold text-xs sm:text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>
              {formatRupiah(unitPrice)}
            </span>
            {surcharge > 0 && (
              <span className="text-primary text-[10px] sm:text-[11px] font-semibold whitespace-nowrap">
                (+{formatRupiah(surcharge)})
              </span>
            )}
          </div>
          {item.desc && (
            <p className={`text-[10px] sm:text-[11px] mt-0.5 truncate ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
              {item.desc}
            </p>
          )}
          {qty > 0 && (
            <p className="text-[10px] font-bold text-primary mt-0.5 sm:hidden">
              Subtotal: {formatRupiah(subtotal)}
            </p>
          )}
        </div>

        {/* Quantity Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 justify-end sm:justify-center shrink-0 w-28 sm:w-32">
          {comingSoon ? (
            <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 border border-amber-400/30 text-amber-300">
              Coming Soon
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setSizeQuantity(size, Math.max(0, qty - 1))}
                className={`w-8 h-8 sm:w-9 sm:h-9 min-w-[32px] min-h-[32px] active:scale-95 flex items-center justify-center border rounded-lg sm:rounded-xl transition-all cursor-pointer shrink-0 ${
                  isLight
                    ? 'border-slate-200 hover:border-primary hover:bg-primary/10 text-slate-700'
                    : 'border-white/10 hover:border-primary hover:bg-primary/20 text-white'
                }`}
                aria-label={language === 'en' ? `Decrease ${size}` : `Kurang ${size}`}
              >
                <Icon name="minus" size={14} />
              </button>
              <input
                type="number"
                value={qty}
                onChange={(e) => setSizeQuantity(size, Math.max(0, parseInt(e.target.value) || 0))}
                className={`w-10 sm:w-14 text-center text-xs sm:text-sm font-bold rounded-lg sm:rounded-xl py-1.5 focus:border-primary focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none shrink-0 ${
                  isLight
                    ? 'bg-white border border-slate-200 text-slate-800'
                    : 'bg-white/5 border border-white/10 text-white'
                }`}
                min={0}
              />
              <button
                type="button"
                onClick={() => setSizeQuantity(size, qty + 1)}
                className={`w-8 h-8 sm:w-9 sm:h-9 min-w-[32px] min-h-[32px] active:scale-95 flex items-center justify-center border rounded-lg sm:rounded-xl transition-all cursor-pointer shrink-0 ${
                  isLight
                    ? 'border-slate-200 hover:border-primary hover:bg-primary/10 text-slate-700'
                    : 'border-white/10 hover:border-primary hover:bg-primary/20 text-white'
                }`}
                aria-label={language === 'en' ? `Increase ${size}` : `Tambah ${size}`}
              >
                <Icon name="plus" size={14} />
              </button>
            </>
          )}
        </div>

        {/* Subtotal on desktop */}
        <span className={`text-xs sm:text-sm font-semibold w-24 sm:w-28 text-right hidden sm:block ${
          qty > 0 ? 'text-primary' : 'text-gray-500'
        }`}>
          {qty > 0 ? formatRupiah(subtotal) : '-'}
        </span>
      </div>
    );
  };

  return (
    <div className={`rounded-2xl sm:rounded-3xl border p-4 sm:p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden transition-colors ${
      isLight ? 'bg-white border-slate-200 shadow-slate-900/5 text-slate-800' : 'border-white/10 bg-white/[0.03] text-white'
    }`}>
      {/* Ambient background glow */}
      <div className="absolute -top-24 -right-24 w-60 h-60 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className={`flex flex-wrap items-center justify-between gap-2 mb-6 pb-4 border-b ${
        isLight ? 'border-slate-100' : 'border-white/10'
      }`}>
        <div>
          <span className="text-[10px] font-bold tracking-[2px] uppercase text-primary bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20">
            {language === 'en' ? 'Step 2 of 5' : 'Langkah 2 dari 5'}
          </span>
          <h2 className={`font-heading text-lg sm:text-2xl tracking-[1.5px] mt-1.5 sm:mt-2 ${
            isLight ? 'text-slate-900' : 'text-white'
          }`}>
            {language === 'en' ? 'SIZE & QUANTITY' : 'UKURAN & JUMLAH'}
          </h2>
        </div>
        <div className="text-right">
          <span className={`text-xs ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
            {language === 'en' ? 'Service:' : 'Layanan:'}
          </span>
          <p className={`text-sm font-semibold ${isLight ? 'text-slate-800' : 'text-white'}`}>
            {td(selectedService.name)}
          </p>
        </div>
      </div>

      {/* Config Summary Card */}
      {(() => {
        const cleanSpecs = getCleanConfigItems(config, language, td);
        if (cleanSpecs.length === 0) return null;

        return (
          <div className={`rounded-2xl border p-4 sm:p-5 mb-6 transition-colors ${
            isLight ? 'border-slate-200 bg-slate-50/80' : 'border-white/10 bg-white/[0.025]'
          }`}>
            <div className={`flex items-center justify-between gap-3 pb-3 mb-3.5 border-b ${
              isLight ? 'border-slate-200/80' : 'border-white/10'
            }`}>
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                  <Icon name="sliders" size={14} />
                </span>
                <div>
                  <p className="text-primary text-[11px] tracking-[1.5px] uppercase font-bold leading-none">
                    {language === 'en' ? 'Configuration Summary' : 'Ringkasan Konfigurasi'}
                  </p>
                  <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
                    {language === 'en' ? 'Selected specifications from previous step' : 'Spesifikasi pilihan dari langkah sebelumnya'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={prevStep}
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

            <div className="flex flex-col sm:flex-row gap-3.5 items-stretch">
              {config.shirtModelImage && (
                <div className={`flex sm:flex-col items-center sm:justify-center gap-3 sm:gap-1.5 p-2.5 rounded-xl border shrink-0 sm:w-28 ${
                  isLight ? 'bg-white border-slate-200' : 'bg-black/30 border-white/10'
                }`}>
                  <img
                    src={config.shirtModelImage}
                    alt={config.shirtModel || 'Model Kaos'}
                    className="w-12 h-12 sm:w-16 sm:h-16 rounded-lg object-cover border border-white/10 shrink-0"
                  />
                  <span className={`text-[10px] font-semibold sm:text-center leading-tight line-clamp-2 ${
                    isLight ? 'text-slate-600' : 'text-gray-300'
                  }`}>
                    {config.shirtModel}
                  </span>
                </div>
              )}

              <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {cleanSpecs.map((spec) => {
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
                        <span className={`text-[10px] uppercase tracking-wider font-semibold truncate ${
                          isLight ? 'text-slate-500' : 'text-gray-400'
                        }`}>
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
                        <span className={`text-xs sm:text-[13px] font-bold truncate ${
                          isLight ? 'text-slate-900' : 'text-white'
                        }`}>
                          {spec.value}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Lusinan Preset Selector */}
      {isLusinan && (
        <div className="mb-6">
          <label className="text-primary text-[12px] font-bold tracking-[1.5px] uppercase mb-3 block">
            {language === 'en' ? 'Dozen Quantity Preset' : 'Preset Jumlah Lusin'}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
            {LUSIN_PRESETS.map(({ lusin, pcs }) => (
              <button
                key={lusin}
                type="button"
                onClick={() => handleLusinanPreset(pcs)}
                className={`p-3 rounded-2xl border text-center transition-all duration-200 cursor-pointer ${
                  totalQty === pcs
                    ? 'border-primary bg-primary/20 text-white shadow-lg shadow-primary/20 ring-1 ring-primary/40'
                    : isLight
                    ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    : 'border-white/10 bg-white/[0.02] text-gray-300 hover:border-white/20 hover:bg-white/[0.04]'
                }`}
              >
                <p className={`font-bold text-sm ${totalQty === pcs ? 'text-primary' : isLight ? 'text-slate-900' : 'text-white'}`}>
                  {language === 'en' ? `${lusin} Dozen` : `${lusin} Lusin`}
                </p>
                <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>{pcs} pcs</p>
              </button>
            ))}
          </div>
          {lusinanError && totalQty > 0 && (
            <p className="text-pink-400 text-xs mt-2.5 flex items-center gap-1.5 font-medium">
              <Icon name="alert-triangle" size={14} />
              {language === 'en' && lusinanError.includes('kelipatan 12') ? 'Total order must be a multiple of 12 pcs (1 dozen = 12 pcs)' : lusinanError}
            </p>
          )}
        </div>
      )}

      {/* Category Tabs Switcher (Dewasa & Anak-anak) for Kaos */}
      {isKaos && (
        <div className="mb-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            {/* Tabs */}
            <div className={`flex items-center gap-1 p-1 rounded-2xl border overflow-x-auto max-w-full ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/[0.03] border-white/10'
            }`}>
              <button
                type="button"
                onClick={() => setActiveTab('adult')}
                className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  activeTab === 'adult'
                    ? 'bg-primary text-white shadow-md shadow-primary/25'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon name="user" size={14} className="shrink-0" />
                <span>{language === 'en' ? 'Adult Sizes' : 'Ukuran Dewasa'}</span>
                {adultQty > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    activeTab === 'adult' ? 'bg-white/20 text-white' : 'bg-primary/20 text-primary'
                  }`}>
                    {adultQty}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('kids')}
                className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  activeTab === 'kids'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon name="smile" size={14} className="shrink-0" />
                <span>{language === 'en' ? 'Kids Sizes' : 'Ukuran Anak-anak'}</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-400/30">
                  Coming Soon
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  activeTab === 'all'
                    ? 'bg-primary text-white shadow-md shadow-primary/25'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon name="users" size={14} className="shrink-0" />
                <span>{language === 'en' ? 'All' : 'Semua'}</span>
                {totalQty > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    activeTab === 'all' ? 'bg-white/20 text-white' : 'bg-primary/20 text-primary'
                  }`}>
                    {totalQty}
                  </span>
                )}
              </button>
            </div>

            {/* Quick Live Counters */}
            <div className="flex items-center gap-2 text-xs">
              <span className={`px-2.5 py-1 rounded-xl border flex items-center gap-1.5 transition-colors ${
                adultQty > 0
                  ? 'border-primary/40 bg-primary/10 text-primary font-bold'
                  : isLight
                  ? 'border-slate-200 bg-white text-slate-500'
                  : 'border-white/5 bg-white/[0.02] text-gray-400'
              }`}>
                <Icon name="user" size={13} className="shrink-0 text-primary" /> Dewasa: <strong>{adultQty}</strong> pcs
              </span>
              <span className={`px-2.5 py-1 rounded-xl border flex items-center gap-1.5 transition-colors ${
                isLight
                  ? 'border-amber-200 bg-amber-50 text-amber-700'
                  : 'border-amber-400/25 bg-amber-500/10 text-amber-300'
              }`}>
                <Icon name="smile" size={13} className="shrink-0 text-amber-400" />
                <span>Anak: <strong>Coming Soon</strong></span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Size Guide Link & Section Title */}
      <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
        <label className="text-primary text-[11px] sm:text-[12px] font-bold tracking-[1.5px] uppercase">
          {isLusinan
            ? (language === 'en' ? 'Distribution per Size' : 'Distribusi per Ukuran')
            : (language === 'en' ? 'Select Size & Quantity' : 'Pilih Ukuran & Jumlah')}
        </label>
        <button
          type="button"
          onClick={() => setShowSizeGuideModal(true)}
          className="text-primary text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 bg-primary/10 border border-primary/20 px-2.5 sm:px-3 py-1 rounded-full transition-colors hover:bg-primary/20 shrink-0 cursor-pointer"
        >
          <Icon name="info" size={13} /> {language === 'en' ? 'Size Guide' : 'Panduan Ukuran'}
        </button>
      </div>

      {/* Size Table */}
      <div className={`rounded-2xl border overflow-hidden mb-6 ${
        isLight ? 'border-slate-200 bg-white' : 'border-white/10 bg-white/[0.01]'
      }`}>
        {/* Table Header */}
        <div className={`grid grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_1fr_auto_auto] gap-2 sm:gap-3 px-3 sm:px-6 py-3 sm:py-3.5 border-b ${
          isLight ? 'border-slate-200 bg-slate-50 text-slate-700' : 'border-white/10 bg-white/[0.04] text-gray-300'
        }`}>
          <span className="text-[11px] sm:text-xs font-bold tracking-wider uppercase w-11 sm:w-36 shrink-0">
            {language === 'en' ? 'Size' : 'Ukuran'}
          </span>
          <span className="text-[11px] sm:text-xs font-bold tracking-wider uppercase min-w-0">
            {language === 'en' ? 'Price / Pcs' : 'Harga / Pcs'}
          </span>
          <span className="text-[11px] sm:text-xs font-bold tracking-wider uppercase w-28 sm:w-32 text-center shrink-0">
            {language === 'en' ? 'Quantity' : 'Jumlah'}
          </span>
          <span className="text-xs font-bold tracking-wider uppercase w-24 sm:w-28 text-right hidden sm:block">
            {language === 'en' ? 'Subtotal' : 'Subtotal'}
          </span>
        </div>

        {/* Kaos: Adult Tab */}
        {isKaos && activeTab === 'adult' && (
          <div>{ADULT_SIZES.map((item) => renderSizeRow(item))}</div>
        )}

        {/* Kaos: Kids Tab (Coming Soon) */}
        {isKaos && activeTab === 'kids' && (
          <div>
            <div className={`px-4 sm:px-6 py-3.5 border-b flex items-start gap-2.5 text-xs ${
              isLight
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-amber-500/10 border-amber-400/20 text-amber-200'
            }`}>
              <Icon name="info" size={16} className="shrink-0 text-amber-400 mt-0.5" />
              <div>
                <p className="font-bold uppercase tracking-wider text-[11px] text-amber-400">
                  {language === 'en' ? 'Kids Sizes — Coming Soon' : 'Ukuran Anak-anak — Coming Soon'}
                </p>
                <p className="mt-0.5 leading-relaxed opacity-90">
                  {language === 'en'
                    ? 'Note: Kids t-shirt sizing (Kids XS – Kids XL) is not yet available for ordering. Please switch to the Adult Sizes tab to continue your order.'
                    : 'Catatan: Pemesanan kaos ukuran anak-anak (Kids XS – Kids XL) saat ini belum tersedia (Coming Soon). Silakan pilih tab Ukuran Dewasa untuk melanjutkan pesanan Anda.'}
                </p>
              </div>
            </div>
            {KIDS_SIZES.map((item) => renderSizeRow(item, { comingSoon: true }))}
          </div>
        )}

        {/* Kaos: All Sizes Tab */}
        {isKaos && activeTab === 'all' && (
          <div>
            <div className={`px-3 sm:px-6 py-2 border-b text-[11px] font-bold uppercase tracking-wider flex items-center gap-2 ${
              isLight ? 'bg-slate-100/70 text-slate-800 border-slate-200' : 'bg-white/[0.03] text-primary border-white/10'
            }`}>
              <Icon name="user" size={13} className="shrink-0 text-primary" />
              <span>{language === 'en' ? 'Adult Sizes' : 'Ukuran Dewasa'}</span>
            </div>
            {ADULT_SIZES.map((item) => renderSizeRow(item))}

            <div className={`px-3 sm:px-6 py-2.5 border-b border-t text-[11px] font-bold uppercase tracking-wider flex items-center justify-between gap-2 ${
              isLight ? 'bg-amber-50/80 text-amber-900 border-amber-200' : 'bg-amber-500/10 text-amber-300 border-amber-400/20'
            }`}>
              <span className="flex items-center gap-2">
                <Icon name="smile" size={13} className="shrink-0 text-amber-400" />
                <span>{language === 'en' ? 'Kids Sizes' : 'Ukuran Anak-anak'}</span>
              </span>
              <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30">
                Coming Soon — {language === 'en' ? 'Not yet available' : 'Belum bisa dipesan'}
              </span>
            </div>
            {KIDS_SIZES.map((item) => renderSizeRow(item, { comingSoon: true }))}
          </div>
        )}

        {/* Non-Kaos Services (Banner, Stiker, etc.) */}
        {!isKaos && (
          <div>
            {rawSizes.map((sz) =>
              renderSizeRow({
                size: sz,
                label: sz,
                name: null,
                desc: null,
                surcharge: parseInt(sizePricing[sz]) || 0,
              })
            )}
          </div>
        )}
      </div>

      {/* Total Card */}
      <div className={`rounded-2xl border p-5 mb-6 backdrop-blur-md ${
        isLight ? 'border-primary/40 bg-primary/5' : 'border-primary/30 bg-primary/10'
      }`}>
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`font-bold text-base ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {language === 'en' ? 'Total Order:' : 'Total Pesanan:'}
              </span>
              <span className={`text-sm font-bold px-2.5 py-0.5 rounded-full ${
                isLight ? 'bg-primary/20 text-primary' : 'bg-white/15 text-white'
              }`}>
                {totalQty} pcs
              </span>
            </div>
            {isKaos && adultQty > 0 && (
              <p className={`text-xs mt-1 font-medium flex items-center gap-2 flex-wrap ${isLight ? 'text-slate-500' : 'text-gray-300'}`}>
                <span className="flex items-center gap-1">
                  <Icon name="user" size={12} className="shrink-0 text-primary" /> Dewasa: <strong>{adultQty}</strong> pcs
                </span>
              </p>
            )}
          </div>
          <span className={`font-heading text-2xl tracking-wide ${isLight ? 'text-slate-900' : 'text-white'}`}>
            {formatRupiah(breakdown.reduce((sum, i) => sum + i.subtotal, 0))}
          </span>
        </div>

        {totalQty > 0 && totalQty < minOrder && (
          <p className="text-pink-400 text-xs mt-2.5 flex items-center gap-1.5 font-semibold">
            <Icon name="alert-triangle" size={14} className="shrink-0 text-pink-400" />
            <span>
              {isLusinan
                ? (language === 'en' ? 'Minimum wholesale order is 12 pcs' : 'Minimal pemesanan lusinan adalah 12 pcs')
                : (language === 'en' ? `Minimum order is ${minOrder} pcs (${minOrder - totalQty} pcs remaining)` : `Minimum order ${minOrder} pcs (kurang ${minOrder - totalQty} pcs lagi)`)}
            </span>
          </p>
        )}
        {isLusinan && totalQty > 0 && !lusinanError && totalQty >= 12 && (
          <p className="text-green-400 text-xs mt-2.5 flex items-center gap-1.5 font-semibold">
            <Icon name="check-circle" size={14} className="shrink-0 text-green-400" />
            <span>
              {language === 'en'
                ? `Fulfilled: ${totalQty / 12} dozen (${totalQty} pcs)`
                : `Terpenuhi: ${totalQty / 12} lusin (${totalQty} pcs)`}
            </span>
          </p>
        )}
      </div>

      {/* Pricing Information Tier Card */}
      {selectedService.pricing_type === 'tiered' && selectedService.pricing_config && (() => {
        const isLongSleeve = config.shirtModelId === 'long_sleeve' || (config.shirtModel || '').toLowerCase().includes('panjang');
        const matchedModel = Array.isArray(options.shirt_models)
          ? options.shirt_models.find((m) => m.id === (isLongSleeve ? 'long_sleeve' : 'short_sleeve'))
          : null;
        const modelSurcharge = isLongSleeve
          ? (matchedModel?.surcharge !== undefined ? Number(matchedModel.surcharge) : 7000)
          : (matchedModel?.surcharge !== undefined ? Number(matchedModel.surcharge) : 0);

        return (
          <div className={`rounded-2xl border p-5 sm:p-6 mb-6 ${
            isLight ? 'border-slate-200 bg-slate-50' : 'border-white/10 bg-white/[0.02]'
          }`}>
            <div className="mb-4">
              <h3 className="text-primary text-xs font-bold uppercase tracking-[1.5px]">
                {language === 'en' ? 'Tiered Pricing' : 'Tingkatan Harga (Tiered Pricing)'}
              </h3>
              <p className="text-gray-400 text-xs mt-1">
                {language === 'en'
                  ? <>Prices are calculated <strong className="text-white">per pcs</strong> automatically. The higher the quantity, the more affordable the unit price.</>
                  : <>Harga dihitung <strong className="text-white">per pcs</strong> secara otomatis. Semakin banyak jumlah pesanan, semakin murah harga per pcs yang didapat.</>}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.entries(selectedService.pricing_config).map(([type, prices]) => (
                <div
                  key={type}
                  className={`border rounded-xl p-3.5 ${
                    isLight ? 'bg-white border-slate-200' : 'border-white/10 bg-black/30'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-white/5">
                    <h4 className={`font-bold capitalize text-xs tracking-wide ${isLight ? 'text-slate-800' : 'text-white'}`}>
                      {td(type)}
                    </h4>
                    <span className="text-[10px] text-gray-400 uppercase font-semibold">
                      {language === 'en' ? 'Price / Pcs' : 'Harga / Pcs'}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    {prices.satuan && (
                      <div className="flex justify-between">
                        <span className="text-gray-400">{language === 'en' ? 'Single (1–11):' : 'Satuan (1–11):'}</span>
                        <span className="text-primary font-semibold">
                          {formatRupiah(Number(prices.satuan) + modelSurcharge)}
                        </span>
                      </div>
                    )}

                    {prices.lusin_1 && (
                      <div className="flex justify-between">
                        <span className="text-gray-400">{language === 'en' ? '1 Dozen (12–23):' : '1 Lusin (12–23):'}</span>
                        <span className="text-primary font-semibold">
                          {formatRupiah(Number(prices.lusin_1) + modelSurcharge)}
                        </span>
                      </div>
                    )}

                    {prices.lusin_2_6 && (
                      <div className="flex justify-between">
                        <span className="text-gray-400">{language === 'en' ? '2–6 Dozen (24–72):' : '2–6 Lusin (24–72):'}</span>
                        <span className="text-primary font-semibold">
                          {formatRupiah(Number(prices.lusin_2_6) + modelSurcharge)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 p-3 rounded-xl bg-primary/10 border border-primary/20 flex items-start gap-2">
              <Icon name="info" size={14} className="shrink-0 text-primary mt-0.5" />
              <p className="text-xs text-gray-300 leading-relaxed">
                <span className="text-white font-semibold">{language === 'en' ? 'Note:' : 'Catatan:'}</span>{' '}
                {language === 'en'
                  ? 'System automatically applies tier discounts based on total quantity entered.'
                  : 'Sistem secara otomatis menerapkan diskon tier sesuai akumulasi jumlah pcs yang Anda masukkan.'}
              </p>
            </div>
          </div>
        );
      })()}

      {/* Navigation Buttons */}
      <div className={`flex items-center gap-2.5 sm:gap-4 mt-8 pt-5 sm:pt-6 border-t ${
        isLight ? 'border-slate-200' : 'border-white/10'
      }`}>
        <button
          type="button"
          onClick={prevStep}
          className="btn-glass flex items-center justify-center gap-1.5 py-3 px-4 sm:px-6 min-h-[44px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-semibold text-gray-300 hover:text-white shrink-0 cursor-pointer"
        >
          <Icon name="arrow-left" size={16} /> <span>{language === 'en' ? 'Back' : 'Kembali'}</span>
        </button>
        <button
          type="button"
          onClick={handleNext}
          className="btn-gradient-primary flex-1 flex items-center justify-center gap-2 py-3 px-4 sm:px-6 min-h-[44px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-bold shadow-lg shadow-primary/25 cursor-pointer text-center"
        >
          <span>{language === 'en' ? 'Continue' : 'Lanjut'}</span>
          <Icon name="arrow-right" size={16} className="shrink-0" />
        </button>
      </div>

      {/* Simple Size Guide Modal */}
      {showSizeGuideModal && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setShowSizeGuideModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label={language === 'en' ? 'Size Guide' : 'Panduan Ukuran'}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden ${
              isLight
                ? 'bg-white border-slate-200 text-slate-900'
                : 'bg-[#170f1d] border-white/15 text-white'
            }`}
          >
            {/* Modal Header */}
            <div className={`flex items-center justify-between px-5 py-4 border-b ${
              isLight ? 'border-slate-200 bg-slate-50' : 'border-white/10 bg-white/[0.02]'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-primary/15 border border-primary/30 text-primary flex items-center justify-center shrink-0">
                  <Icon name="ruler" size={16} />
                </div>
                <div>
                  <h3 className={`font-heading text-lg tracking-wide leading-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    {language === 'en' ? 'SIMPLE SIZE GUIDE' : 'PANDUAN UKURAN KAOS'}
                  </h3>
                  <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                    {language === 'en' ? 'Standard adult measurements (cm)' : 'Standar ukuran kaos dewasa (cm)'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSizeGuideModal(false)}
                className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                  isLight ? 'text-slate-500 hover:bg-slate-200 hover:text-slate-900' : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                }`}
                aria-label={language === 'en' ? 'Close' : 'Tutup'}
              >
                <Icon name="x" size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              <div className={`rounded-xl border overflow-hidden ${
                isLight ? 'border-slate-200' : 'border-white/10 bg-black/20'
              }`}>
                <table className="w-full text-xs text-center">
                  <thead className={isLight ? 'bg-slate-100 text-slate-700' : 'bg-white/[0.04] text-zinc-300'}>
                    <tr>
                      <th className="py-2.5 px-3 font-bold uppercase tracking-wider text-left">{language === 'en' ? 'Size' : 'Ukuran'}</th>
                      <th className="py-2.5 px-3 font-bold uppercase tracking-wider">{language === 'en' ? 'Width' : 'Lebar'}</th>
                      <th className="py-2.5 px-3 font-bold uppercase tracking-wider">{language === 'en' ? 'Chest' : 'Lingkar Dada'}</th>
                      <th className="py-2.5 px-3 font-bold uppercase tracking-wider">{language === 'en' ? 'Length' : 'Panjang'}</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isLight ? 'divide-slate-100' : 'divide-white/5'}`}>
                    {[
                      { size: 'S', w: 47, ld: 94, p: 68 },
                      { size: 'M', w: 49, ld: 98, p: 70 },
                      { size: 'L', w: 52, ld: 104, p: 72 },
                      { size: 'XL', w: 55, ld: 110, p: 74 },
                      { size: 'XXL', w: 58, ld: 116, p: 76 },
                      { size: '3XL', w: 61, ld: 122, p: 78 },
                      { size: '4XL', w: 64, ld: 128, p: 80 },
                    ].map((row) => (
                      <tr key={row.size} className={isLight ? 'hover:bg-slate-50' : 'hover:bg-white/[0.03]'}>
                        <td className="py-2 px-3 text-left font-bold text-primary">{row.size}</td>
                        <td className="py-2 px-3">{row.w} cm</td>
                        <td className="py-2 px-3">{row.ld} cm</td>
                        <td className="py-2 px-3">{row.p} cm</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className={`rounded-xl p-3 text-[11px] space-y-1 border ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-white/[0.03] border-white/10 text-zinc-300'
              }`}>
                <p>
                  • <strong className={isLight ? 'text-slate-800' : 'text-white'}>{language === 'en' ? 'Chest Width' : 'Lebar Dada'}:</strong>{' '}
                  {language === 'en' ? 'Measured armpit to armpit flat.' : 'Diukur mendatar dari ketiak kiri ke kanan.'}
                </p>
                <p>
                  • <strong className={isLight ? 'text-slate-800' : 'text-white'}>{language === 'en' ? 'Tolerance' : 'Toleransi Jahit'}:</strong>{' '}
                  ±1–2 cm ({language === 'en' ? 'Kids sizes: Coming Soon' : 'Ukuran anak-anak: Coming Soon'}).
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className={`px-5 py-3.5 border-t flex justify-end ${
              isLight ? 'border-slate-200 bg-slate-50' : 'border-white/10 bg-white/[0.02]'
            }`}>
              <button
                type="button"
                onClick={() => setShowSizeGuideModal(false)}
                className="btn-gradient-primary px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                {language === 'en' ? 'Close' : 'Tutup'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
