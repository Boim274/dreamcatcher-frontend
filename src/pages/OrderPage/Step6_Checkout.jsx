import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useOrderStore } from '../../store/orderStore';
import { useCartStore } from '../../store/cartStore';
import { useLanguageStore } from '../../store/languageStore';
import { useThemeStore } from '../../store/themeStore';
import { orderService } from '../../services/orderService';
import { useAuthStore } from '../../store/authStore';
import { useToast } from '../../components/ui/Toast';
import { formatRupiah } from '../../utils/formatRupiah';
import { getImageUrl } from '../../utils/getImageUrl';
import Icon from '../../components/ui/Icon';
import CustomerProfileModal from '../../components/common/CustomerProfileModal';
import PhoneCountryInput from '../../components/common/PhoneCountryInput';
import { getCleanConfigItems, formatConfigSummary, SPEC_ICON_MAP, COLOR_SWATCH_MAP } from '../../utils/orderReceiptHelper';
import { getWhatsAppUrl } from '../../constants/whatsapp';
import { ShoppingBag, ShoppingCart, Sparkles, Calculator, Lock, Pencil } from 'lucide-react';
import BannerLiveMockup from '../../components/order/BannerLiveMockup';
import {
  BANNER_MATERIAL,
  BANNER_PRICE_PER_SQM,
  formatBannerArea,
  getBannerPricingSummary,
} from '../../utils/bannerPricing';

export default function Step6Checkout() {
  const navigate = useNavigate();
  const { t, td, language } = useLanguageStore();
  const orderStore = useOrderStore();
  const {
    selectedService,
    config,
    bannerConfig,
    bannerDesign,
    sizeQuantities,
    design,
    printAreas,
    customerData,
    setCustomerData,
    getSizePrice,
    getSubtotal,
    getShippingCost,
    getTotalPrice,
    getDpAmount,
    getAreaSurcharge,
    prevStep,
    resetAll,
  } = orderStore;

  const isBanner = (selectedService?.name || '').toLowerCase().includes('banner');
  const bannerOptions = selectedService?.options_config || {};
  const bannerRatePerSqm = Number(bannerOptions.price_per_sqm || selectedService?.base_price) || BANNER_PRICE_PER_SQM;
  const bannerSummary = isBanner ? getBannerPricingSummary(bannerConfig, bannerRatePerSqm) : null;
  const bannerAreaText = isBanner ? formatBannerArea(bannerSummary.areaSqm, language) : '';
  const bannerOrientationLabel = isBanner
    ? (bannerSummary.orientation === 'portrait'
      ? (language === 'en' ? 'Vertical' : 'Lurus ke Bawah')
      : (language === 'en' ? 'Horizontal' : 'Lurus ke Samping'))
    : '';
  const { user, isAuthenticated } = useAuthStore();
  const { addCustomOrder } = useCartStore();
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const isContactLocked = Boolean(isAuthenticated && user);

  const [form, setForm] = useState({
    name: (isAuthenticated ? user?.name : customerData.name) || '',
    phone: (isAuthenticated ? user?.phone : customerData.phone) || '',
    email: (isAuthenticated ? user?.email : customerData.email) || '',
    address: customerData.address || (isAuthenticated ? user?.address : '') || '',
    deliveryMethod: customerData.deliveryMethod || 'pickup',
    description: customerData.description || '',
  });
  const [errors, setErrors] = useState({});

  // Sync profile data strictly from logged-in user so edits via Profile / Pengaturan Akun reflect immediately
  useEffect(() => {
    if (isAuthenticated && user) {
      setForm((prev) => ({
        ...prev,
        name: user.name || '',
        phone: user.phone || '',
        email: user.email || '',
        address: user.address || prev.address || '',
      }));
      setErrors((prev) => ({ ...prev, name: null, phone: null }));
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (showConfirm) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [showConfirm]);

  const subtotal = getSubtotal();
  const shipping = getShippingCost();
  const total = getTotalPrice();
  const dp = getDpAmount();
  const breakdown = orderStore.getPriceBreakdown ? orderStore.getPriceBreakdown() : useOrderStore.getState().getPriceBreakdown();
  const areaSurcharge = getAreaSurcharge();

  const validate = () => {
    const errs = {};
    const name = (form.name || '').trim();
    const phone = (form.phone || '').trim();
    const cleanPhone = phone.replace(/[\s-]/g, '');

    if (!name) {
      errs.name = language === 'en' ? 'Full name is required' : 'Nama lengkap harus diisi';
    }
    if (!phone || phone === '+62') {
      errs.phone = language === 'en' ? 'Phone number is required' : 'Nomor HP harus diisi';
    } else if (!/^\+?[0-9]{8,20}$/.test(cleanPhone)) {
      errs.phone = language === 'en' ? 'Invalid phone number (must be 8-20 digits)' : 'Nomor HP tidak valid (harus 8-20 digit angka)';
    }

    if (form.deliveryMethod === 'delivery' && !form.address.trim()) {
      errs.address = language === 'en' ? 'Shipping address is required for Delivery option' : 'Alamat pengiriman harus diisi jika memilih opsi Dikirim';
    }

    setErrors(errs);

    const firstError = Object.values(errs)[0];
    if (firstError) {
      toast.warning(firstError);
      if (isContactLocked && (errs.name || errs.phone)) {
        setShowProfileModal(true);
      }
      return false;
    }
    return true;
  };

  const buildOrderPayload = () => {
    const configSummary = isBanner
      ? `Layanan: Printing Banner | Orientasi: ${bannerOrientationLabel} | Bahan: ${BANNER_MATERIAL} | Ukuran: ${bannerSummary.lengthCm} × ${bannerSummary.widthCm} cm | Luas: ${bannerAreaText} m² | Harga/m²: ${formatRupiah(bannerSummary.pricePerSqm)} | Jumlah: ${bannerSummary.quantity} banner`
      : formatConfigSummary(config, language, td);

    const items = [];
    const itemProductName = config.shirtModel
      ? `${selectedService.name} (${config.shirtModel})`
      : selectedService.name;

    const normalizeDesignType = (t) => (t === 'ai_generated' ? 'ai_generated' : 'uploaded');

    if (isBanner) {
      if (!bannerDesign?.id || !bannerDesign?.imageUrl) {
        toast.error(
          language === 'en'
            ? 'Banner design is incomplete. Please return to Step 4 to upload a design.'
            : 'Desain banner belum lengkap. Silakan kembali ke Langkah 4 untuk upload desain.'
        );
        return null;
      }
      items.push({
        service_id: selectedService.id,
        product_id: null,
        product_name: 'Printing Banner',
        shirt_model: null,
        variant_label: `${BANNER_MATERIAL} (${bannerOrientationLabel}) · ${bannerSummary.lengthCm} × ${bannerSummary.widthCm} cm (${bannerAreaText} m²)`,
        size: `${bannerSummary.lengthCm}x${bannerSummary.widthCm}cm`.slice(0, 50),
        quantity: bannerSummary.quantity,
        unit_price: Math.round(bannerSummary.unitPrice * 100) / 100,
        selected_color: BANNER_MATERIAL,
        sablon_type: 'Printing Banner',
        print_area: bannerOrientationLabel,
        print_size: `${bannerSummary.lengthCm}x${bannerSummary.widthCm} (${bannerAreaText} m²)`.slice(0, 50),
        design_type: 'uploaded',
        design_id: bannerDesign.id,
        design_notes: `Orientasi: ${bannerOrientationLabel} | Bahan: ${BANNER_MATERIAL} | Ukuran: ${bannerSummary.lengthCm} × ${bannerSummary.widthCm} cm | Luas: ${bannerAreaText} m² | Tarif: ${formatRupiah(bannerSummary.pricePerSqm)}/m²`,
      });
    } else if (breakdown.length > 0) {
      breakdown.forEach(({ size, qty, unitPrice }) => {
        printAreas.forEach((area, areaIndex) => {
          const areaPrice = areaIndex > 0 ? areaSurcharge : unitPrice;
          const targetDesignId = area.design?.id || printAreas[0]?.design?.id || design?.id || null;
          const targetDesignType = normalizeDesignType(area.design?.type || printAreas[0]?.design?.type || design?.type);

          const variantParts = [];
          if (config.shirtModel) variantParts.push(`Model: ${config.shirtModel}`);
          if (size) variantParts.push(`Size: ${size}`);
          if (config.material) variantParts.push(`Bahan: ${config.material}`);

          items.push({
            service_id: selectedService.id,
            product_id: config.shirtModelProductId || null,
            product_name: itemProductName,
            shirt_model: config.shirtModel || null,
            variant_label: variantParts.join(', ') || null,
            size: size,
            quantity: qty,
            unit_price: areaPrice,
            selected_color: config.color || config.material || null,
            sablon_type: config.sablonType || null,
            print_area: area.position || null,
            print_size: area.printSize || null,
            design_type: targetDesignType,
            design_id: targetDesignId,
            design_notes: null,
          });
        });
      });
    } else {
      const totalQtyFallback = useOrderStore.getState().getTotalQuantity() || useOrderStore.getState().quantity || 1;
      const unitPrice = useOrderStore.getState().getUnitPrice() || parseFloat(selectedService.base_price) || 0;
      const targetDesignId = printAreas[0]?.design?.id || design?.id || null;
      const targetDesignType = normalizeDesignType(printAreas[0]?.design?.type || design?.type);

      const variantParts = [];
      if (config.shirtModel) variantParts.push(`Model: ${config.shirtModel}`);
      if (config.size) variantParts.push(`Size: ${config.size}`);
      if (config.material) variantParts.push(`Bahan: ${config.material}`);

      items.push({
        service_id: selectedService.id,
        product_id: config.shirtModelProductId || null,
        product_name: itemProductName,
        shirt_model: config.shirtModel || null,
        variant_label: variantParts.join(', ') || null,
        size: config.size || null,
        quantity: totalQtyFallback,
        unit_price: unitPrice,
        selected_color: config.color || config.material || null,
        sablon_type: config.sablonType || null,
        print_area: printAreas[0]?.position || config.position || null,
        print_size: printAreas[0]?.printSize || null,
        design_type: targetDesignType,
        design_id: targetDesignId,
        design_notes: null,
      });
    }

    const isKaos = selectedService?.name?.toLowerCase().includes('kaos') || Boolean(config.sablonType);
    if (isKaos && items.some((it) => !it.design_id)) {
      const missingAreaIdx = printAreas.findIndex((a) => !a.design?.id);
      const areaNum = missingAreaIdx >= 0 ? missingAreaIdx + 1 : 1;
      toast.error(
        language === 'en'
          ? `Print design is incomplete for Area ${areaNum}. Please return to Step 4 to select/upload a design.`
          : `Desain sablon belum lengkap untuk Area ${areaNum}. Silakan kembali ke Langkah 4 untuk memilih/mengupload desain.`
      );
      return null;
    }

    const totalQty = isBanner
      ? bannerSummary.quantity
      : (useOrderStore.getState().getTotalQuantity() || items.reduce((s, it) => s + Number(it.quantity || 0), 0));
    const itemSubtotal = items.reduce((s, it) => s + Number(it.unit_price || 0) * Number(it.quantity || 0), 0);
    const thumbnailUrl = isBanner
      ? getImageUrl(bannerDesign?.imageUrl)
      : getImageUrl(printAreas[0]?.design?.imageUrl || design?.imageUrl);

    return {
      configSummary,
      items,
      totalQty,
      itemSubtotal,
      itemTitle: isBanner ? 'Printing Banner' : itemProductName,
      thumbnailUrl,
    };
  };

  const handleAddToCart = () => {
    const built = buildOrderPayload();
    if (!built) return;

    setCustomerData({
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      deliveryMethod: form.deliveryMethod,
      description: form.description.trim(),
    });

    addCustomOrder({
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      title: built.itemTitle,
      subtitle: built.configSummary,
      isBanner,
      thumbnailUrl: built.thumbnailUrl,
      quantity: built.totalQty,
      subtotal: built.itemSubtotal,
      configSummary: built.configSummary,
      specs: isBanner
        ? {
            material: BANNER_MATERIAL,
            orientation: bannerOrientationLabel,
            dimensions: `${bannerSummary.lengthCm} × ${bannerSummary.widthCm} cm (${bannerAreaText} m²)`,
          }
        : {
            shirtModel: config.shirtModel,
            color: config.color,
            sablonType: config.sablonType,
            material: config.material,
            areas: printAreas.map((a) => `${a.position || ''} (${a.printSize || ''})`),
            breakdown: breakdown.map((b) => ({ size: b.size, qty: b.qty })),
          },
      orderItemsPayload: built.items,
    });

    resetAll();
    toast.success(
      language === 'en'
        ? `"${built.itemTitle}" added to Cart! Choose another t-shirt or checkout in Cart.`
        : `"${built.itemTitle}" masuk ke Keranjang! Silakan pilih kaos lagi atau buka Keranjang untuk bayar DP.`
    );
    navigate('/layanan/kaos', { replace: true });
  };

  const handleSubmit = async () => {
    setShowConfirm(false);
    if (!validate()) return;

    setSubmitting(true);
    setCustomerData({
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      deliveryMethod: form.deliveryMethod,
      description: form.description.trim(),
    });

    try {
      const built = buildOrderPayload();
      if (!built) {
        setSubmitting(false);
        return;
      }

      const result = await orderService.create({
        customer_name: form.name.trim(),
        customer_email: form.email.trim() || null,
        phone: form.phone.trim(),
        address: form.address.trim() || (form.deliveryMethod === 'pickup' ? (language === 'en' ? 'Store Pickup' : 'Ambil di toko') : ''),
        delivery_method: form.deliveryMethod,
        description: form.description.trim() || null,
        notes: built.configSummary || null,
        items: built.items,
      });

      const orderCode = result.order?.order_code || result.order_code;
      toast.success(language === 'en' ? 'Order placed successfully!' : 'Pesanan berhasil dibuat!');
      resetAll();
      navigate(`/pesan/pembayaran/${orderCode}`);
    } catch (err) {
      const errors = err.response?.data?.errors;
      if (errors) {
        const msgs = Object.entries(errors).map(([field, msgs]) => `${field}: ${Array.isArray(msgs) ? msgs.join(', ') : msgs}`).join('\n');
        toast.error(msgs || (language === 'en' ? 'Validation failed' : 'Validasi gagal'));
      } else {
        toast.error(err.response?.data?.message || (language === 'en' ? 'Failed to create order. Please try again.' : 'Gagal membuat pesanan. Silakan coba lagi.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (field, value) => {
    setForm({ ...form, [field]: value });
    if (errors[field]) setErrors({ ...errors, [field]: null });
  };

  const inputClass = (field) =>
    `input-premium ${errors[field] ? 'border-pink-500 focus:border-pink-500' : ''}`;

  const { theme } = useThemeStore();
  const isLight = theme === 'light';

  const cleanSpecs = getCleanConfigItems(config, language, td);
  const totalQty = orderStore.getTotalQuantity ? orderStore.getTotalQuantity() : Object.values(sizeQuantities || {}).reduce((a, b) => a + b, 0);
  const options = selectedService?.options_config || {};
  const printPositions = options.print_positions || [];
  const printSizes = options.print_sizes || [];
  const getPositionLabel = (value) => printPositions.find((p) => p.value === value)?.label || value;
  const getSizeLabel = (value) => printSizes.find((s) => s.value === value)?.label || value;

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
    <div className={`rounded-2xl sm:rounded-3xl border p-4 sm:p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden transition-colors ${
      isLight ? 'bg-white border-slate-200 shadow-slate-900/5 text-slate-800' : 'border-white/10 bg-white/[0.03] text-white'
    }`}>
      {/* Ambient background glow */}
      <div className="absolute -top-24 -right-24 w-60 h-60 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

      {/* Step Header */}
      <div className={`flex flex-wrap items-center justify-between gap-2 mb-5 sm:mb-6 pb-3.5 sm:pb-4 border-b ${
        isLight ? 'border-slate-100' : 'border-white/10'
      }`}>
        <div>
          <span className="text-[10px] font-bold tracking-[2px] uppercase text-primary bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20">
            {language === 'en' ? 'Step 5 of 5' : 'Langkah 5 dari 5'}
          </span>
          <h2 className={`font-heading text-lg sm:text-2xl tracking-[1.5px] mt-1.5 sm:mt-2 ${
            isLight ? 'text-slate-900' : 'text-white'
          }`}>
            {language === 'en' ? 'CUSTOMER DETAILS & CHECKOUT' : 'DATA PEMESAN & CHECKOUT'}
          </h2>
        </div>
        <div className="text-right">
          <span className={`text-xs ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>{language === 'en' ? '50% Down Payment:' : 'Total DP 50%:'}</span>
          <p className="text-sm font-bold text-primary font-mono">{formatRupiah(dp)}</p>
        </div>
      </div>

      {/* Modern Order & Billing Summary Card */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 mb-6 transition-colors space-y-5 ${
          isLight ? 'border-slate-200 bg-slate-50/80 text-slate-800' : 'border-white/10 bg-white/[0.025] text-zinc-100'
        }`}
      >
        {/* Card Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 pb-3 border-b ${
            isLight ? 'border-slate-200/80' : 'border-white/10'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-xl bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
              <ShoppingBag size={14} />
            </span>
            <div>
              <p className="text-primary text-[11px] tracking-[1.5px] uppercase font-bold leading-none">
                {language === 'en' ? 'Order Summary' : 'Ringkasan Pesanan'}
              </p>
              <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
                {language === 'en'
                  ? 'Final production specs, print areas, and billing details'
                  : 'Detail spesifikasi produksi, area cetak & total tagihan sebelum pembayaran'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-semibold text-primary bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20">
              {td(selectedService?.name)}
            </span>
            <span
              className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-full border ${
                isLight ? 'bg-white border-slate-200 text-slate-700' : 'bg-white/5 border-white/10 text-white'
              }`}
            >
              {totalQty} {isBanner ? (language === 'en' ? 'banner(s)' : 'banner') : 'pcs'}
            </span>
          </div>
        </div>

        {isBanner ? (
          <>
            {/* Dedicated Banner Specs + Compact Live Mockup + Billing Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-5">
                <BannerLiveMockup
                  lengthCm={bannerSummary.lengthCm}
                  widthCm={bannerSummary.widthCm}
                  orientation={bannerSummary.orientation}
                  imageUrl={bannerDesign?.imageUrl}
                  fileName={bannerDesign?.fileName}
                  compact
                  isLight={isLight}
                  language={language}
                />
              </div>

              <div className="lg:col-span-7 space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {[
                    { label: language === 'en' ? 'Service' : 'Layanan', value: 'Printing Banner' },
                    { label: language === 'en' ? 'Orientation' : 'Orientasi', value: bannerOrientationLabel },
                    { label: language === 'en' ? 'Material' : 'Bahan', value: BANNER_MATERIAL },
                    { label: language === 'en' ? 'Size' : 'Ukuran', value: `${bannerSummary.lengthCm} × ${bannerSummary.widthCm} cm` },
                    { label: language === 'en' ? 'Area' : 'Luas', value: `${bannerAreaText} m²` },
                    { label: language === 'en' ? 'Quantity' : 'Jumlah', value: `${bannerSummary.quantity} ${language === 'en' ? 'banner(s)' : 'banner'}` },
                  ].map((spec) => (
                    <div
                      key={spec.label}
                      className={`px-3 py-2.5 rounded-xl border ${
                        isLight ? 'bg-white border-slate-200/90' : 'bg-black/25 border-white/10'
                      }`}
                    >
                      <span className={`text-[10px] uppercase tracking-wider font-semibold block mb-0.5 ${
                        isLight ? 'text-slate-500' : 'text-gray-400'
                      }`}>
                        {spec.label}
                      </span>
                      <span className={`text-xs sm:text-[13px] font-bold font-mono block truncate ${
                        isLight ? 'text-slate-900' : 'text-white'
                      }`}>
                        {spec.value}
                      </span>
                    </div>
                  ))}
                </div>

                <div
                  className={`rounded-xl border overflow-hidden ${
                    isLight ? 'bg-white border-slate-200/90' : 'bg-black/25 border-white/10'
                  }`}
                >
                  <div
                    className={`px-3 py-2.5 space-y-1.5 text-xs ${
                      isLight ? 'bg-slate-50/60' : 'bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex justify-between opacity-85">
                      <span>{language === 'en' ? 'Price per banner' : 'Harga per banner'}</span>
                      <span className="font-mono font-semibold">{formatRupiah(bannerSummary.unitPrice)}</span>
                    </div>
                    <div className="flex justify-between opacity-85">
                      <span>
                        {language === 'en'
                          ? `Banner Subtotal (${bannerSummary.quantity} banner)`
                          : `Subtotal Banner (${bannerSummary.quantity} banner)`}
                      </span>
                      <span className="font-mono font-semibold">{formatRupiah(subtotal)}</span>
                    </div>
                    <div className="flex justify-between opacity-85">
                      <span>{language === 'en' ? 'Shipping' : 'Pengiriman'}</span>
                      <span className="font-semibold">
                        {form.deliveryMethod === 'pickup'
                          ? (language === 'en' ? 'Store Pickup (Rp 0)' : 'Ambil di Toko (Rp 0)')
                          : (shipping > 0 ? formatRupiah(shipping) : (language === 'en' ? 'Calculated on invoice' : 'Kurir ke alamat'))}
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  className={`p-3.5 rounded-xl border flex flex-wrap justify-between items-center gap-3 ${
                    isLight ? 'bg-primary/5 border-primary/20' : 'bg-primary/10 border-primary/25'
                  }`}
                >
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-primary block">
                      {language === 'en' ? 'Total Bill' : 'Total Tagihan'}
                    </span>
                    <span className="font-heading text-2xl tracking-wide text-primary">
                      {formatRupiah(total)}
                    </span>
                  </div>
                  <div className="text-right px-3 py-2 rounded-xl bg-primary/15 border border-primary/30">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                      {language === 'en' ? '50% Down Payment (DP)' : 'DP Minimum (50%)'}
                    </span>
                    <span className="font-mono font-bold text-sm text-primary">
                      {formatRupiah(dp)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
        {/* Shirt Model Showcase + Configuration Grid */}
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

        {/* Print Areas + Billing Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Print Areas List */}
          {printAreas.length > 0 && (
            <div className="lg:col-span-5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">
                <Sparkles size={13} />
                <span>{language === 'en' ? 'Print Areas & Designs' : 'Area Cetak & Desain'}</span>
              </div>
              <div className="space-y-2.5">
                {printAreas.map((area, idx) => (
                  <div
                    key={idx}
                    className={`flex items-center gap-3 p-3 rounded-xl border ${
                      isLight ? 'bg-white border-slate-200/90' : 'bg-black/25 border-white/10'
                    }`}
                  >
                    {area.design?.imageUrl ? (
                      <div
                        className={`relative w-12 h-12 rounded-lg border p-1 flex items-center justify-center shrink-0 overflow-hidden ${
                          isLight ? 'border-slate-200 bg-slate-100' : 'border-white/10 bg-black/50'
                        }`}
                      >
                        <img
                          src={getImageUrl(area.design.imageUrl)}
                          alt={language === 'en' ? `Design Area ${idx + 1}` : `Desain Area ${idx + 1}`}
                          className="w-full h-full object-contain"
                        />
                        <span className="absolute top-0.5 left-0.5 w-4 h-4 rounded bg-primary text-white font-bold text-[9px] flex items-center justify-center">
                          {idx + 1}
                        </span>
                      </div>
                    ) : (
                      <span className="w-8 h-8 rounded-lg bg-primary/20 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                          {language === 'en' ? `Area ${idx + 1}` : `Area ${idx + 1}`}
                        </span>
                        {idx === 1 && areaSurcharge > 0 && (
                          <span className="text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded border border-primary/20">
                            +{formatRupiah(areaSurcharge)}/pcs
                          </span>
                        )}
                      </div>
                      <p className={`text-xs font-bold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        {td(getPositionLabel(area.position))}
                      </p>
                      <p className={`text-[11px] font-mono truncate ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                        {getSizeLabel(area.printSize)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Clean Billing Table & Totals */}
          <div className={`${printAreas.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-3`}>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">
              <Calculator size={13} />
              <span>{language === 'en' ? 'Billing Details' : 'Rincian Tagihan'}</span>
            </div>

            <div
              className={`rounded-xl border overflow-hidden ${
                isLight ? 'bg-white border-slate-200/90' : 'bg-black/25 border-white/10'
              }`}
            >
              <table className="w-full text-xs">
                <thead>
                  <tr
                    className={`border-b text-[10px] font-bold uppercase tracking-wider ${
                      isLight ? 'border-slate-200 bg-slate-50 text-slate-500' : 'border-white/10 bg-white/[0.02] text-gray-400'
                    }`}
                  >
                    <th className="text-left py-2 px-3">{language === 'en' ? 'Size' : 'Ukuran'}</th>
                    <th className="text-center py-2 px-2">Qty</th>
                    <th className="text-right py-2 px-2">{language === 'en' ? 'Unit Price' : 'Harga'}</th>
                    <th className="text-right py-2 px-3">Subtotal</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isLight ? 'divide-slate-100' : 'divide-white/5'}`}>
                  {breakdown.map(({ size, qty, unitPrice, subtotal: sizeSubtotal }) => (
                    <tr key={size}>
                      <td className="py-2 px-3 font-bold">
                        <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 text-[11px]">
                          {size}
                        </span>
                      </td>
                      <td className="text-center py-2 px-2 font-mono opacity-85">{qty} pcs</td>
                      <td className="text-right py-2 px-2 font-mono opacity-85">{formatRupiah(unitPrice)}</td>
                      <td className="text-right py-2 px-3 font-mono font-semibold">{formatRupiah(sizeSubtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div
                className={`px-3 py-2.5 border-t space-y-1.5 text-xs ${
                  isLight ? 'border-slate-200 bg-slate-50/60' : 'border-white/10 bg-white/[0.02]'
                }`}
              >
                <div className="flex justify-between opacity-85">
                  <span>{language === 'en' ? `Product Subtotal (${totalQty} pcs)` : `Subtotal Produk (${totalQty} pcs)`}</span>
                  <span className="font-mono font-semibold">{formatRupiah(subtotal)}</span>
                </div>
                {areaSurcharge > 0 && (
                  <div className="flex justify-between text-primary font-semibold">
                    <span>{language === 'en' ? 'Area 2 Surcharge' : 'Tambahan Area Sablon 2'}</span>
                    <span className="font-mono">+{formatRupiah(areaSurcharge * totalQty)}</span>
                  </div>
                )}
                <div className="flex justify-between opacity-85">
                  <span>{language === 'en' ? 'Shipping' : 'Pengiriman'}</span>
                  <span className="font-semibold">
                    {form.deliveryMethod === 'pickup'
                      ? (language === 'en' ? 'Store Pickup (Rp 0)' : 'Ambil di Toko (Rp 0)')
                      : (shipping > 0 ? formatRupiah(shipping) : (language === 'en' ? 'Calculated on invoice' : 'Kurir ke alamat'))}
                  </span>
                </div>
              </div>
            </div>

            <div
              className={`p-3.5 rounded-xl border flex flex-wrap justify-between items-center gap-3 ${
                isLight ? 'bg-primary/5 border-primary/20' : 'bg-primary/10 border-primary/25'
              }`}
            >
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-primary block">
                  {language === 'en' ? 'Total Bill' : 'Total Tagihan'}
                </span>
                <span className="font-heading text-2xl tracking-wide text-primary">
                  {formatRupiah(total)}
                </span>
              </div>
              <div className="text-right px-3 py-2 rounded-xl bg-primary/15 border border-primary/30">
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                  {language === 'en' ? '50% Down Payment (DP)' : 'DP Minimum (50%)'}
                </span>
                <span className="font-mono font-bold text-sm text-primary">
                  {formatRupiah(dp)}
                </span>
              </div>
            </div>
          </div>
        </div>
          </>
        )}
      </div>


      {/* Profile Info & Contact */}
      <div className="space-y-5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label className="text-primary text-[12px] font-bold tracking-[1.5px] uppercase">
              {language === 'en' ? 'Customer Contact Details' : 'Data Kontak Pemesan'}
            </label>
            {isContactLocked && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-zinc-400">
                <Lock size={10} className="text-primary" />
                {language === 'en' ? 'Synced with Account' : 'Terkunci dari Profil'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="flex items-center gap-1.5 text-primary text-xs font-semibold bg-primary/10 border border-primary/20 px-3 py-1.5 rounded-full transition-colors hover:bg-primary/20 cursor-pointer"
          >
            <Pencil size={12} /> {language === 'en' ? 'Account Settings' : 'Pengaturan Akun'}
          </button>
        </div>

        <div className={`rounded-2xl border p-5 space-y-4 ${
          isLight ? 'border-slate-200 bg-slate-50/70' : 'border-white/10 bg-white/[0.02]'
        }`}>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className={`text-xs font-semibold block ${isLight ? 'text-slate-700' : 'text-gray-300'}`}>
                {language === 'en' ? 'Full Name' : 'Nama Lengkap'} <span className="text-pink-400">*</span>
              </label>
              {isContactLocked && (
                <Lock size={12} className="text-zinc-500 shrink-0" />
              )}
            </div>
            <input
              type="text"
              value={form.name}
              onChange={(e) => { if (!isContactLocked) handleChange('name', e.target.value); }}
              disabled={isContactLocked}
              readOnly={isContactLocked}
              placeholder={language === 'en' ? 'Enter your full name' : 'Masukkan nama lengkap Anda'}
              className={`${inputClass('name')} ${isContactLocked ? 'opacity-75 cursor-not-allowed select-none' : ''}`}
            />
            {errors.name && (
              <p className="text-pink-400 text-xs mt-1 font-medium flex items-center gap-1.5">
                <Icon name="alert-triangle" size={13} className="shrink-0 text-pink-400 inline-flex" />
                <span>{errors.name}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className={`text-xs font-semibold block ${isLight ? 'text-slate-700' : 'text-gray-300'}`}>
                  {language === 'en' ? 'WhatsApp Number' : 'Nomor WhatsApp'} <span className="text-pink-400">*</span>
                </label>
                {isContactLocked && (
                  <Lock size={12} className="text-zinc-500 shrink-0" />
                )}
              </div>
              <PhoneCountryInput
                value={form.phone}
                onChange={(val) => { if (!isContactLocked) handleChange('phone', val); }}
                disabled={isContactLocked}
                placeholder={isContactLocked ? (language === 'en' ? 'Not set in profile yet' : 'Belum diisi di profil') : '81234567890'}
                id="checkout-phone"
                required
                className={errors.phone ? 'ring-1 ring-pink-500 rounded-2xl' : ''}
              />
              {errors.phone && (
                <p className="text-pink-400 text-xs mt-1 font-medium flex items-center gap-1.5">
                  <Icon name="alert-triangle" size={13} className="shrink-0 text-pink-400 inline-flex" />
                  <span>{errors.phone}</span>
                </p>
              )}
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className={`text-xs font-semibold block ${isLight ? 'text-slate-700' : 'text-gray-300'}`}>
                  {language === 'en' ? 'Email (Optional)' : 'Email (Opsional)'}
                </label>
                {isContactLocked && (
                  <Lock size={12} className="text-zinc-500 shrink-0" />
                )}
              </div>
              <input
                type="email"
                value={form.email}
                onChange={(e) => { if (!isContactLocked) handleChange('email', e.target.value); }}
                disabled={isContactLocked}
                readOnly={isContactLocked}
                placeholder="email@domain.com"
                className={`${inputClass('email')} ${isContactLocked ? 'opacity-75 cursor-not-allowed select-none' : ''}`}
              />
            </div>
          </div>

          {isContactLocked && (
            <div className={`pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] ${
              isLight ? 'border-slate-200 text-slate-500' : 'border-white/10 text-zinc-400'
            }`}>
              <span className="flex items-center gap-1.5">
                <Lock size={12} className="text-primary shrink-0" />
                {language === 'en'
                  ? 'Contact details follow your account profile and cannot be edited directly here.'
                  : 'Data kontak mengikuti profil akun dan tidak dapat diubah langsung di sini.'}
              </span>
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                className="text-primary font-semibold hover:underline cursor-pointer"
              >
                {language === 'en' ? 'Edit in Account Settings →' : 'Ubah di Pengaturan Akun →'}
              </button>
            </div>
          )}
        </div>

        {/* Metode Pengiriman */}
        <div>
          <label className="text-primary text-[12px] font-bold tracking-[1.5px] uppercase mb-3 block">
            {language === 'en' ? 'Delivery Method' : 'Metode Pengiriman'}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => handleChange('deliveryMethod', 'pickup')}
              className={`p-4 rounded-2xl border text-left transition-all duration-300 ${
                form.deliveryMethod === 'pickup'
                  ? 'border-primary bg-primary/20 shadow-lg shadow-primary/20 ring-1 ring-primary/40'
                  : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  form.deliveryMethod === 'pickup' ? 'bg-primary text-white shadow-md shadow-primary/30' : 'bg-white/5 text-gray-400'
                }`}>
                  <Icon name="map-pin" size={22} />
                </div>
                <div>
                  <p className="font-bold text-white text-sm">{language === 'en' ? 'Self Pickup' : 'Ambil Sendiri (Pickup)'}</p>
                  <p className="text-zinc-400 text-xs mt-1.5 leading-relaxed">
                    {language === 'en' ? 'Pick up directly at Sablon AI workshop' : 'Ambil langsung di workshop Sablon AI'}
                  </p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                handleChange('deliveryMethod', 'delivery');
                if (!form.address && user?.address) {
                  setForm(prev => ({ ...prev, deliveryMethod: 'delivery', address: user.address }));
                }
              }}
              className={`p-4 rounded-2xl border text-left transition-all duration-300 ${
                form.deliveryMethod === 'delivery'
                  ? 'border-primary bg-primary/20 shadow-lg shadow-primary/20 ring-1 ring-primary/40'
                  : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  form.deliveryMethod === 'delivery' ? 'bg-primary text-white shadow-md shadow-primary/30' : 'bg-white/5 text-gray-400'
                }`}>
                  <Icon name="truck" size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="font-bold text-white text-sm">{language === 'en' ? 'Courier Delivery' : 'Dikirim Kurir'}</p>
                    <span className="text-[10px] font-bold text-primary bg-primary/15 px-2 py-0.5 rounded-full border border-primary/20">+ Rp 15.000</span>
                  </div>
                  <p className="text-zinc-400 text-xs mt-1 leading-relaxed">
                    {language === 'en' ? 'Delivered via J&T, SiCepat, or Grab/Gojek' : 'Dikirim via J&T, SiCepat, atau Grab/Gojek'}
                  </p>
                </div>
              </div>
            </button>
          </div>
        </div>

        {form.deliveryMethod === 'delivery' && (
          <div>
            <label className="text-primary text-[12px] font-bold tracking-[1.5px] uppercase mb-2 block">
              {language === 'en' ? 'Shipping Address' : 'Alamat Pengiriman'} <span className="text-pink-400">*</span>
            </label>
            <textarea
              value={form.address}
              onChange={(e) => handleChange('address', e.target.value)}
              placeholder={language === 'en' ? 'Street, House No., Sub-district, District, City & Postal Code' : 'Jalan, No. Rumah, RT/RW, Kelurahan, Kecamatan, Kota & Kode Pos'}
              rows={3}
              className={`input-premium min-h-[90px] resize-none ${errors.address ? 'border-pink-500' : ''}`}
            />
            {errors.address && (
              <p className="text-pink-400 text-xs mt-1 font-medium flex items-center gap-1.5">
                <Icon name="alert-triangle" size={13} className="shrink-0 text-pink-400 inline-flex" />
                <span>{errors.address}</span>
              </p>
            )}
          </div>
        )}
      </div>

      {/* Deskripsi Pesanan */}
      <div className="mb-8">
        <label className="text-primary text-[12px] font-bold tracking-[1.5px] uppercase mb-2 block">
          {language === 'en' ? 'Additional Notes (Optional)' : 'Catatan Tambahan (Opsional)'}
        </label>
        <textarea
          value={form.description}
          onChange={(e) => handleChange('description', e.target.value)}
          placeholder={language === 'en' ? 'Example: Custom neck label, neat chain stitching, please pack individually in clear plastic.' : 'Contoh: Label kerah custom, jahitan rantai rapi, tolong dipacking satuan dengan plastik bening.'}
          rows={3}
          className="input-premium min-h-[80px] resize-none"
        />
        <p className="text-gray-400 text-[11px] mt-1.5">
          {language === 'en' ? 'These notes will be forwarded directly to the production team.' : 'Catatan ini akan diteruskan langsung ke tim produksi.'}
        </p>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 pt-5 sm:pt-6 border-t border-white/10">
        <button
          type="button"
          onClick={prevStep}
          disabled={submitting}
          className="btn-glass flex items-center justify-center gap-1.5 py-3 px-4 sm:px-5 min-h-[46px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-semibold text-gray-300 hover:text-white disabled:opacity-50 shrink-0 cursor-pointer"
        >
          <Icon name="arrow-left" size={16} /> <span>{language === 'en' ? 'Back' : 'Kembali'}</span>
        </button>
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={submitting}
          className="flex-1 flex items-center justify-center gap-2 py-3 px-4 sm:px-5 min-h-[46px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-bold border-2 border-primary bg-primary/15 hover:bg-primary/25 text-primary transition-all disabled:opacity-50 cursor-pointer text-center"
        >
          <ShoppingCart size={16} className="shrink-0" />
          <span>{language === 'en' ? 'Add to Cart (Multi-Product)' : 'Masukkan ke Keranjang'}</span>
        </button>
        <button
          type="button"
          onClick={() => { if (validate()) setShowConfirm(true); }}
          disabled={submitting}
          className="btn-gradient-primary flex-1 flex items-center justify-center gap-2 py-3 px-4 sm:px-5 min-h-[46px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-bold shadow-lg shadow-primary/25 disabled:opacity-50 cursor-pointer text-center"
        >
          <Icon name="send" size={16} className="shrink-0" />
          <span>{language === 'en' ? 'Pay Now' : 'Bayar Sekarang'}</span>
        </button>
      </div>

      {/* WhatsApp Consultation Help for Order */}
      <div className="mt-4 text-center">
        <a
          href={getWhatsAppUrl('order')}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 py-2 px-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-semibold text-xs transition-all no-underline"
        >
          <Icon name="message-circle" size={15} />
          <span>{language === 'en' ? 'Need help with this order? Chat CS WhatsApp' : 'Butuh panduan pesanan? Konsultasi CS WhatsApp'}</span>
        </a>
      </div>

      {/* Confirm Modal: Teleported via createPortal directly to body so it always centers in viewport without scrolling */}
      {showConfirm && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 bg-black/80 z-[9999] flex items-center justify-center p-3.5 sm:p-4 backdrop-blur-sm animate-fade-in"
          onClick={() => setShowConfirm(false)}
        >
          <div
            className="bg-[#170e1c] border border-white/15 w-full max-w-sm sm:max-w-md p-5 sm:p-7 rounded-2xl sm:rounded-3xl shadow-2xl relative overflow-hidden my-auto animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute -top-20 -right-20 w-40 h-40 bg-primary/20 rounded-full blur-3xl pointer-events-none" />

            <div className="text-center mb-5 sm:mb-6">
              <div className="w-14 h-14 sm:w-16 sm:h-16 bg-primary/20 text-primary rounded-2xl flex items-center justify-center mx-auto mb-3.5 sm:mb-4 border border-primary/30 shadow-lg shadow-primary/20">
                <Icon name="send" size={24} />
              </div>
              <h3 className="font-heading text-xl sm:text-2xl text-white tracking-wide mb-1.5 sm:mb-2">
                {language === 'en' ? 'Confirm Order?' : 'Konfirmasi Pesanan?'}
              </h3>
              <p className="text-gray-300 text-xs">
                {language === 'en' ? 'Minimum DP:' : 'DP Minimum:'} <strong className="text-primary">{formatRupiah(dp)}</strong> | {language === 'en' ? 'Total:' : 'Total:'} {formatRupiah(total)}
              </p>

              {/* Confirm summary details */}
              <div className="mt-4 p-3.5 rounded-xl sm:rounded-2xl bg-black/40 border border-white/10 text-left space-y-1.5">
                <p className="text-white text-xs font-bold">{form.name}</p>
                <p className="text-gray-400 text-[11px] truncate">{form.phone}{form.email ? ` · ${form.email}` : ''}</p>
                <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-white/5">
                  {isBanner ? (
                    <span className="text-[10px] font-semibold bg-primary/15 text-primary px-2 py-0.5 rounded-md border border-primary/20">
                      {BANNER_MATERIAL} · {bannerSummary.lengthCm} × {bannerSummary.widthCm} cm ({bannerAreaText} m²) · {bannerSummary.quantity} {language === 'en' ? 'banner(s)' : 'banner'}
                    </span>
                  ) : (
                    breakdown.map(({ size, qty }) => (
                      <span key={size} className="text-[10px] font-semibold bg-primary/15 text-primary px-2 py-0.5 rounded-md border border-primary/20">
                        {size}: {qty} pcs
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="flex gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                disabled={submitting}
                className="btn-glass flex-1 py-3 min-h-[44px] rounded-xl sm:rounded-2xl text-xs font-semibold text-gray-300 hover:text-white cursor-pointer"
              >
                {language === 'en' ? 'Review Again' : 'Periksa Lagi'}
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="btn-gradient-primary flex-1 flex items-center justify-center gap-1.5 py-3 min-h-[44px] rounded-xl sm:rounded-2xl text-xs font-bold shadow-lg shadow-primary/25 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> {language === 'en' ? 'Submitting...' : 'Mengirim...'}</>
                ) : (
                  <><Icon name="send" size={15} /> {language === 'en' ? 'Yes, Place Order' : 'Ya, Buat Pesanan'}</>
                )}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Profile Modal */}
      <CustomerProfileModal isOpen={showProfileModal} onClose={() => setShowProfileModal(false)} />
    </div>
  );
}
