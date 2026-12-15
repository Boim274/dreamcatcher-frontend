import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { orderService } from '../services/orderService';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import ScrollToTop from '../components/common/ScrollToTop';
import ScrollReveal from '../components/ui/ScrollReveal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { useToast } from '../components/ui/Toast';
import { useLanguageStore } from '../store/languageStore';
import { useCartStore } from '../store/cartStore';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { formatRupiah } from '../utils/formatRupiah';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { getImageUrl } from '../utils/getImageUrl';
import {
  Trash2, Minus, Plus, ShoppingBag, ChevronLeft, Sparkles,
  User, Mail, Phone, MapPin, Truck, FileText, MessageCircle, Calendar
} from 'lucide-react';
import { getWhatsAppUrl } from '../constants/whatsapp';
import OptimizedImage from '../components/ui/OptimizedImage';

function getTodayDateInput() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatReadableOrderDate(dateStr, isEn = false) {
  if (!dateStr) return '-';
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const localDate = new Date(parts[0], parts[1] - 1, parts[2]);
  return localDate.toLocaleDateString(isEn ? 'en-US' : 'id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function CartPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { t, td, language } = useLanguageStore();
  const { theme } = useThemeStore();
  const isEn = language === 'en';
  const isLight = theme === 'light';

  const { items, removeItem, updateQuantity, getSubtotal, clearCart } = useCartStore();
  const { user } = useAuthStore();

  const [customerData, setCustomerData] = useState({
    customer_name: user?.name || '',
    customer_email: user?.email || '',
    phone: user?.phone || '',
    address: user?.address || '',
    delivery_method: 'pickup',
    order_date: getTodayDateInput(),
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    if (user) {
      setCustomerData((prev) => ({
        ...prev,
        customer_name: user.name || prev.customer_name,
        customer_email: user.email || prev.customer_email,
        phone: user.phone || prev.phone,
        address: prev.address || user.address || '',
      }));
    }
  }, [user]);

  const subtotal = getSubtotal();
  const shipping = customerData.delivery_method === 'delivery' ? 15000 : 0;
  const total = subtotal + shipping;
  const estimatedDp = Math.round(total * 0.5);
  const hasCustomOrders = items.some((i) => i.kind === 'custom_order');

  const handleSubmit = async () => {
    if (!customerData.customer_name || !customerData.phone) {
      toast.warning(isEn ? 'Please complete buyer details' : 'Lengkapi nama dan nomor HP pembeli');
      return;
    }
    if (!hasCustomOrders && !customerData.customer_email) {
      toast.warning(isEn ? 'Please complete buyer email' : 'Lengkapi email pembeli');
      return;
    }
    if (customerData.delivery_method === 'delivery' && !customerData.address?.trim()) {
      toast.warning(isEn ? 'Please fill in shipping address' : 'Isi alamat pengiriman');
      return;
    }

    setSubmitting(true);
    try {
      let orderCode;

      if (hasCustomOrders) {
        const mergedItems = [];
        const notesParts = [];

        items.forEach((item, idx) => {
          if (item.kind === 'custom_order') {
            notesParts.push(`[${idx + 1}] ${item.title}: ${item.configSummary || ''}`);
            (item.orderItemsPayload || []).forEach((line) => mergedItems.push(line));
          } else {
            const varParts = [];
            if (item.size) varParts.push(`Size: ${item.size}`);
            if (item.color) varParts.push(`Warna: ${item.color}`);
            notesParts.push(`[${idx + 1}] ${item.product.name} (${item.quantity} pcs)`);
            mergedItems.push({
              service_id: null,
              product_id: item.product.id,
              product_name: item.product.name,
              shirt_model: null,
              variant_label: varParts.join(', ') || null,
              size: item.size || null,
              quantity: item.quantity,
              unit_price: parseFloat(item.product.base_price) || 0,
              selected_color: item.color || null,
              sablon_type: null,
              print_area: null,
              print_size: null,
              design_type: null,
              design_id: null,
              design_notes: null,
            });
          }
        });

        const combinedNotes = [customerData.notes?.trim(), ...notesParts].filter(Boolean).join(' || ');
        const res = await orderService.create({
          customer_name: customerData.customer_name.trim(),
          customer_email: customerData.customer_email?.trim() || null,
          phone: customerData.phone.trim(),
          address:
            customerData.address?.trim() ||
            (customerData.delivery_method === 'pickup' ? (isEn ? 'Store Pickup' : 'Ambil di toko') : ''),
          delivery_method: customerData.delivery_method,
          order_date: customerData.order_date || null,
          description: customerData.notes?.trim() || null,
          notes: combinedNotes || null,
          items: mergedItems,
        });
        orderCode = res.order?.order_code || res.order_code;
      } else {
        const payload = {
          ...customerData,
          items: items.map((i) => ({
            product_id: i.product.id,
            quantity: i.quantity,
            size: i.size || null,
            color: i.color || null,
          })),
        };
        const res = await api.post('/product-orders', payload);
        orderCode = res.data?.order?.order_code;
      }

      clearCart();
      toast.success(isEn ? 'Order created successfully!' : 'Pesanan berhasil dibuat!');
      navigate(`/pesan/pembayaran/${orderCode}`);
    } catch (err) {
      const errs = err.response?.data?.errors;
      if (errs) {
        const firstMsg = Object.values(errs).flat()[0];
        toast.error(firstMsg || (isEn ? 'Validation failed' : 'Validasi gagal'));
      } else {
        toast.error(err.response?.data?.message || (isEn ? 'Failed to create order' : 'Gagal membuat pesanan'));
      }
    } finally {
      setSubmitting(false);
      setShowConfirm(false);
    }
  };

  const confirmMessage = (
    <div className="text-left space-y-3">
      <div className="space-y-1.5 text-[13px]">
        {items.map((item, i) => {
          const isCustom = item.kind === 'custom_order';
          const title = isCustom ? td(item.title) : td(item.product.name);
          const itemTotal = isCustom ? Number(item.subtotal || 0) : parseFloat(item.product.base_price) * item.quantity;
          return (
            <div key={i} className="flex justify-between gap-2">
              <span className="text-white truncate">{title} ({item.quantity} {item.isBanner ? 'banner' : 'pcs'})</span>
              <span className="text-primary shrink-0">{formatRupiah(itemTotal)}</span>
            </div>
          );
        })}
      </div>
      <div className="border-t border-border pt-3 space-y-1 text-[13px]">
        <div className="flex justify-between"><span className="text-gray">{isEn ? 'Order Date' : 'Tanggal Pemesanan'}</span><span className="text-white font-medium">{formatReadableOrderDate(customerData.order_date, isEn)}</span></div>
        <div className="flex justify-between"><span className="text-gray">{t('cart.subtotal', 'Subtotal')}</span><span className="text-white">{formatRupiah(subtotal)}</span></div>
        <div className="flex justify-between"><span className="text-gray">{t('cart.shippingFee', 'Ongkir')}</span><span className="text-white">{shipping > 0 ? formatRupiah(shipping) : (isEn ? 'Free' : 'Gratis')}</span></div>
        <div className="flex justify-between border-t border-border pt-2"><span className="text-white font-bold">{t('cart.total', 'Total')}</span><span className="text-primary font-bold">{formatRupiah(total)}</span></div>
        <div className="flex justify-between text-xs pt-1"><span className="text-emerald-400">{isEn ? 'Min. 50% DP:' : 'DP Minimum (50%):'}</span><span className="text-emerald-400 font-bold">{formatRupiah(estimatedDp)}</span></div>
      </div>
    </div>
  );

  if (items.length === 0) {
    return (
      <div className={`min-h-screen flex flex-col relative overflow-hidden transition-colors ${
        isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#120c16] text-white'
      }`}>
        {/* Background Ambient Glows */}
        <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-to-b from-primary/15 via-purple-600/10 to-transparent blur-3xl rounded-full" />
        <Navbar />
        <main className="flex-1 py-16 sm:py-24 relative z-10">
          <div className="max-w-xl mx-auto px-4 text-center">
            <div className="w-20 h-20 rounded-3xl bg-primary/15 border border-primary/30 flex items-center justify-center mx-auto mb-6 shadow-xl shadow-primary/20">
              <ShoppingBag size={36} className="text-primary" />
            </div>
            <h1 className={`font-heading text-xl sm:text-2xl lg:text-3xl tracking-wide mb-2 ${isLight ? 'text-slate-900' : 'text-white'}`}>
              {isEn ? 'CART' : 'KERANJANG'} <span className="text-gradient">{isEn ? 'EMPTY' : 'KOSONG'}</span>
            </h1>
            <p className={`text-sm max-w-sm mx-auto mb-8 leading-relaxed ${isLight ? 'text-slate-600' : 'text-gray-400'}`}>
              {isEn
                ? 'Your cart is currently empty. Explore our custom screen printing and merchandise catalog now!'
                : 'Anda belum menambahkan produk ke keranjang. Jelajahi katalog layanan sablon dan produk kustom kami sekarang!'}
            </p>
            <Link
              to="/layanan"
              className="btn-gradient-primary inline-flex items-center gap-2.5 py-3.5 px-8 rounded-full text-xs uppercase tracking-wider font-bold shadow-lg shadow-primary/25"
            >
              {isEn ? 'Start Order Now' : 'Mulai Pesan Sekarang'} <ChevronLeft size={16} className="rotate-180" />
            </Link>
          </div>
        </main>
        <Footer />
        <ScrollToTop />
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col relative overflow-hidden transition-colors ${
      isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#120c16] text-white'
    }`}>
      {/* Background Ambient Glows */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-to-b from-primary/15 via-purple-600/10 to-transparent blur-3xl rounded-full" />
      <div className="pointer-events-none absolute top-1/3 -left-48 w-96 h-96 bg-primary/10 blur-3xl rounded-full" />
      <div className="pointer-events-none absolute bottom-1/4 -right-48 w-96 h-96 bg-purple-600/10 blur-3xl rounded-full" />

      <Navbar />

      <main className="flex-1 py-12 sm:py-16 relative z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

          {/* Header */}
          <div className="text-center mb-10 sm:mb-12 relative">
            <ScrollReveal>
              <div className="inline-flex items-center px-3.5 py-1.5 rounded-full border border-primary/30 bg-primary/10 text-primary text-[11px] font-bold tracking-[2px] uppercase mb-4 shadow-inner">
                {isEn ? 'Your Shopping Cart' : 'Keranjang Belanja Anda'}
              </div>
              <h1 className={`font-heading text-2xl sm:text-3xl lg:text-[34px] tracking-wide ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {isEn ? 'PRODUCT' : 'KERANJANG'} <span className="text-gradient">{isEn ? 'CART' : 'PRODUK'}</span>
              </h1>
              <p className={`text-xs sm:text-sm mt-2 ${isLight ? 'text-slate-600' : 'text-gray-400'}`}>
                {items.length} {isEn ? 'item types ready to process' : 'jenis item siap diproses'}
              </p>
            </ScrollReveal>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">

            {/* Items Column */}
            <div className="lg:col-span-2 space-y-4">
              <ScrollReveal>
                <div className="space-y-4">
                  {items.map((item, index) => {
                    if (item.kind === 'custom_order') {
                      const specs = item.specs || {};
                      return (
                        <div
                          key={item.cartId || index}
                          className={`rounded-2xl p-4 sm:p-5 flex gap-3.5 sm:gap-4 items-start border transition-all ${
                            isLight ? 'bg-white border-slate-200/90 shadow-sm' : 'glass-card border-white/10'
                          }`}
                        >
                          <div className={`w-18 h-18 sm:w-20 sm:h-20 rounded-xl border overflow-hidden shrink-0 flex items-center justify-center ${
                            isLight ? 'bg-slate-100 border-slate-200' : 'bg-black/40 border-white/10'
                          }`}>
                            {item.thumbnailUrl ? (
                              <img src={getImageUrl(item.thumbnailUrl)} alt={item.title} className="w-full h-full object-contain p-1" />
                            ) : (
                              <Sparkles size={24} className="text-primary" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/15 border border-primary/25 text-primary text-[10px] font-bold uppercase tracking-wider mb-1">
                                  {td(item.serviceName || 'Custom Order')}
                                </span>
                                <p className={`font-bold text-sm sm:text-base truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                                  {td(item.title)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeItem(index)}
                                className="p-1.5 rounded-xl hover:bg-rose-500/20 text-gray-400 hover:text-rose-500 transition-colors shrink-0 cursor-pointer"
                                title={isEn ? 'Remove' : 'Hapus'}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>

                            {/* Clean specs tags */}
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {item.isBanner ? (
                                <>
                                  {specs.material && (
                                    <span className={`text-[11px] px-2 py-0.5 rounded-md border ${isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-white/5 border-white/10 text-zinc-300'}`}>
                                      {specs.material}
                                    </span>
                                  )}
                                  {specs.dimensions && (
                                    <span className={`text-[11px] px-2 py-0.5 rounded-md border ${isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-white/5 border-white/10 text-zinc-300'}`}>
                                      {specs.dimensions}
                                    </span>
                                  )}
                                  {specs.orientation && (
                                    <span className={`text-[11px] px-2 py-0.5 rounded-md border ${isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-white/5 border-white/10 text-zinc-300'}`}>
                                      {specs.orientation}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <>
                                  {specs.color && (
                                    <span className={`text-[11px] px-2 py-0.5 rounded-md border ${isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-white/5 border-white/10 text-zinc-300'}`}>
                                      {isEn ? 'Color:' : 'Warna:'} {td(specs.color)}
                                    </span>
                                  )}
                                  {specs.sablonType && (
                                    <span className={`text-[11px] px-2 py-0.5 rounded-md border ${isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-white/5 border-white/10 text-zinc-300'}`}>
                                      {specs.sablonType}
                                    </span>
                                  )}
                                  {specs.material && (
                                    <span className={`text-[11px] px-2 py-0.5 rounded-md border ${isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-white/5 border-white/10 text-zinc-300'}`}>
                                      {specs.material}
                                    </span>
                                  )}
                                  {specs.breakdown?.map((b) => (
                                    <span key={b.size} className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-primary">
                                      {b.size}: {b.qty} pcs
                                    </span>
                                  ))}
                                </>
                              )}
                            </div>

                            <div className={`flex items-center justify-between mt-3 pt-2 border-t ${
                              isLight ? 'border-slate-100' : 'border-white/5'
                            }`}>
                              <span className={`text-xs font-medium ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
                                {isEn ? 'Quantity:' : 'Jumlah:'} <strong className={isLight ? 'text-slate-800' : 'text-white'}>{item.quantity} {item.isBanner ? 'banner' : 'pcs'}</strong>
                              </span>
                              <p className="text-primary font-bold text-sm sm:text-base">{formatRupiah(item.subtotal)}</p>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    const itemSubtotal = parseFloat(item.product.base_price) * item.quantity;
                    return (
                      <div
                        key={index}
                        className={`rounded-2xl p-4 sm:p-5 flex gap-3.5 sm:gap-4 items-start sm:items-center border transition-all ${
                          isLight ? 'bg-white border-slate-200/90 shadow-sm' : 'glass-card border-white/10'
                        }`}
                      >
                        <Link to={`/produk/${item.product.id}`} className="w-18 h-18 sm:w-20 sm:h-20 bg-black/40 border border-white/10 rounded-xl overflow-hidden shrink-0 block">
                          <OptimizedImage
                            src={item.product.images?.[0]?.image_url}
                            thumbnailSrc={item.product.images?.[0]?.thumbnail_url}
                            variant="thumbnail"
                            alt={item.product.name}
                            containerClassName="w-full h-full"
                            className="w-full h-full object-cover"
                          />
                        </Link>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <Link to={`/produk/${item.product.id}`} className={`font-bold hover:text-primary transition-colors text-sm sm:text-base truncate block ${
                                isLight ? 'text-slate-900' : 'text-white'
                              }`}>
                                {td(item.product.name)}
                              </Link>
                              <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
                                {item.size && <span className={`text-xs ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>{isEn ? 'Size' : 'Ukuran'}: <strong className={isLight ? 'text-slate-800' : 'text-white'}>{item.size}</strong></span>}
                                {item.color && <span className={`text-xs ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>{isEn ? 'Color' : 'Warna'}: <strong className={isLight ? 'text-slate-800' : 'text-white'}>{td(item.color)}</strong></span>}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeItem(index)}
                              className="p-1.5 rounded-xl hover:bg-rose-500/20 text-gray-400 hover:text-rose-500 transition-colors shrink-0 cursor-pointer"
                              title={isEn ? 'Remove' : 'Hapus'}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                          <div className={`flex items-center justify-between mt-3 pt-2 border-t ${
                            isLight ? 'border-slate-100' : 'border-white/5'
                          }`}>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => updateQuantity(index, item.quantity - 1)}
                                className={`w-7 h-7 flex items-center justify-center border rounded-lg transition-colors cursor-pointer ${
                                  isLight ? 'border-slate-200 hover:bg-slate-100 text-slate-700' : 'border-white/10 hover:border-primary text-white'
                                }`}
                              >
                                <Minus size={12} />
                              </button>
                              <span className={`w-8 text-center text-sm font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>{item.quantity}</span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(index, item.quantity + 1)}
                                className={`w-7 h-7 flex items-center justify-center border rounded-lg transition-colors cursor-pointer ${
                                  isLight ? 'border-slate-200 hover:bg-slate-100 text-slate-700' : 'border-white/10 hover:border-primary text-white'
                                }`}
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                            <div className="text-right">
                              <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>{formatRupiah(item.product.base_price)} /pcs</p>
                              <p className="text-primary font-bold text-sm sm:text-base">{formatRupiah(itemSubtotal)}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollReveal>

              <ScrollReveal>
                <div className="flex flex-wrap items-center gap-4 mt-4">
                  <Link
                    to="/layanan"
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-bold transition-colors ${
                      isLight ? 'bg-white border-primary/40 text-primary hover:bg-primary/5' : 'bg-primary/10 border-primary/30 text-primary hover:bg-primary/20'
                    }`}
                  >
                    <Plus size={14} /> {isEn ? 'Add Custom Service (Shirt / Banner)' : 'Tambah Layanan Custom (Kaos / Banner)'}
                  </Link>
                  <Link
                    to="/produk"
                    className={`inline-flex items-center gap-2 transition-colors text-xs font-semibold ${
                      isLight ? 'text-slate-600 hover:text-primary' : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    <ChevronLeft size={16} /> {isEn ? 'Continue Shopping Other Products' : 'Lanjut Belanja Produk Katalog'}
                  </Link>
                </div>
              </ScrollReveal>
            </div>

            {/* Checkout Panel */}
            <div className="space-y-4">
              <ScrollReveal>
                <div className={`rounded-3xl border p-5 sm:p-6 shadow-2xl backdrop-blur-xl ${
                  isLight ? 'bg-white border-slate-200/90 shadow-slate-900/5' : 'border-white/10 bg-white/[0.03]'
                }`}>
                  <h3 className={`font-heading text-xl tracking-wide mb-5 pb-3 border-b ${
                    isLight ? 'text-slate-900 border-slate-200' : 'text-white border-white/10'
                  }`}>
                    {t('cart.summary', 'Ringkasan Checkout')}
                  </h3>

                  <div className="space-y-4">

                    {/* Data Pembeli */}
                    <div>
                      <p className="text-primary text-[10px] uppercase tracking-[1.5px] mb-2.5 font-bold flex items-center gap-1.5">
                        <User size={12} /> {t('cart.buyerInfo', 'Data Pembeli')}
                      </p>
                      <div className="space-y-2">
                        <div className={`border rounded-xl p-2.5 flex items-center gap-3 ${
                          isLight ? 'bg-slate-100 border-slate-200' : 'bg-black/30 border border-white/10'
                        }`}>
                          <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/25 flex items-center justify-center text-primary shrink-0">
                            <User size={14} />
                          </div>
                          <div className="min-w-0">
                            <p className={`text-[9px] uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>{t('cart.name', 'Nama')}</p>
                            <p className={`text-xs font-semibold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>{customerData.customer_name || '-'}</p>
                          </div>
                        </div>
                        <div className={`border rounded-xl p-2.5 flex items-center gap-3 ${
                          isLight ? 'bg-slate-100 border-slate-200' : 'bg-black/30 border border-white/10'
                        }`}>
                          <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/25 flex items-center justify-center text-primary shrink-0">
                            <Mail size={14} />
                          </div>
                          <div className="min-w-0">
                            <p className={`text-[9px] uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>{t('cart.email', 'Email')}</p>
                            <p className={`text-xs font-semibold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>{customerData.customer_email || '-'}</p>
                          </div>
                        </div>
                        <div className={`border rounded-xl p-2.5 flex items-center gap-3 ${
                          isLight ? 'bg-slate-100 border-slate-200' : 'bg-black/30 border border-white/10'
                        }`}>
                          <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/25 flex items-center justify-center text-primary shrink-0">
                            <Phone size={14} />
                          </div>
                          <div className="min-w-0">
                            <p className={`text-[9px] uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>{t('cart.phone', 'No. WhatsApp')}</p>
                            <p className={`text-xs font-semibold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>{customerData.phone || '-'}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Pengiriman */}
                    <div>
                      <p className="text-primary text-[10px] uppercase tracking-[1.5px] mb-2.5 font-bold flex items-center gap-1.5">
                        <Truck size={12} /> {t('cart.deliveryMethod', 'Metode Pengiriman')}
                      </p>
                      <div className="flex gap-2 mb-2">
                        <button
                          type="button"
                          onClick={() => setCustomerData((d) => ({ ...d, delivery_method: 'pickup' }))}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                            customerData.delivery_method === 'pickup'
                              ? 'border-primary bg-primary/20 text-primary font-extrabold shadow-md shadow-primary/20'
                              : isLight
                              ? 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                              : 'border-white/10 bg-white/[0.02] text-gray-400 hover:text-white'
                          }`}
                        >
                          <MapPin size={13} className="shrink-0" /> {t('cart.pickup', 'Ambil Sendiri')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomerData((d) => ({ ...d, delivery_method: 'delivery' }))}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                            customerData.delivery_method === 'delivery'
                              ? 'border-primary bg-primary/20 text-primary font-extrabold shadow-md shadow-primary/20'
                              : isLight
                              ? 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                              : 'border-white/10 bg-white/[0.02] text-gray-400 hover:text-white'
                          }`}
                        >
                          <Truck size={13} className="shrink-0" /> {t('cart.delivery', 'Dikirim (+15k)')}
                        </button>
                      </div>
                      {customerData.delivery_method === 'delivery' && (
                        <div className="relative mt-2">
                          <MapPin size={15} className="absolute left-3.5 top-3.5 text-primary pointer-events-none shrink-0" />
                          <textarea
                            placeholder={isEn ? 'Complete Shipping Address *' : 'Alamat Lengkap Pengiriman *'}
                            value={customerData.address}
                            onChange={(e) => setCustomerData((d) => ({ ...d, address: e.target.value }))}
                            className="input-premium pl-11 resize-none text-xs"
                            rows={3}
                          />
                        </div>
                      )}
                    </div>

                    {/* Tanggal Pemesanan (Simulasi - Bisa Pilih Tanggal Terdahulu) */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-primary text-[10px] uppercase tracking-[1.5px] font-bold flex items-center gap-1.5">
                          <Calendar size={12} /> {t('cart.orderDate')}
                        </p>
                        {customerData.order_date !== getTodayDateInput() && (
                          <button
                            type="button"
                            onClick={() => setCustomerData((d) => ({ ...d, order_date: getTodayDateInput() }))}
                            className="text-[10px] font-bold text-primary hover:underline cursor-pointer"
                          >
                            {isEn ? 'Reset Today' : 'Hari Ini'}
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Calendar size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary pointer-events-none shrink-0" />
                        <input
                          type="date"
                          value={customerData.order_date}
                          onChange={(e) => setCustomerData((d) => ({ ...d, order_date: e.target.value }))}
                          className="input-premium pl-11 text-xs"
                        />
                      </div>
                      <p className={`text-[10px] mt-1.5 leading-relaxed ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                        {isEn
                          ? 'Choose any order date (including past dates for simulation). This date will be printed on the Struk & Kwitansi.'
                          : 'Bisa pilih tanggal terdahulu (simulasi). Tanggal ini akan tampil pada Struk & Kwitansi.'}
                      </p>
                    </div>

                    {/* Catatan */}
                    <div>
                      <p className="text-primary text-[10px] uppercase tracking-[1.5px] mb-2 font-bold flex items-center gap-1.5">
                        <FileText size={12} /> {t('cart.notes', 'Catatan Pesanan')}
                      </p>
                      <textarea
                        placeholder={isEn ? 'Additional notes (optional)' : 'Catatan tambahan (opsional)'}
                        value={customerData.notes}
                        onChange={(e) => setCustomerData((d) => ({ ...d, notes: e.target.value }))}
                        className="input-premium resize-none text-xs"
                        rows={2}
                      />
                    </div>

                    {/* Totals */}
                    <div className={`border-t pt-4 space-y-2 text-xs ${
                      isLight ? 'border-slate-200' : 'border-white/10'
                    }`}>
                      <div className={`flex justify-between ${isLight ? 'text-slate-600' : 'text-gray-300'}`}>
                        <span>{t('cart.subtotal', 'Subtotal')} ({items.reduce((s, i) => s + i.quantity, 0)} pcs)</span>
                        <span className={`font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>{formatRupiah(subtotal)}</span>
                      </div>
                      <div className={`flex justify-between ${isLight ? 'text-slate-600' : 'text-gray-300'}`}>
                        <span>{t('cart.shippingFee', 'Ongkos Kirim')}</span>
                        <span className={`font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>{shipping > 0 ? formatRupiah(shipping) : (isEn ? 'Free' : 'Gratis')}</span>
                      </div>
                      <div className={`flex justify-between items-center border-t border-dashed pt-3 ${
                        isLight ? 'border-slate-200' : 'border-white/15'
                      }`}>
                        <span className={`font-bold text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>{t('cart.total', 'Total')}</span>
                        <span className="text-primary font-heading text-xl tracking-wide">{formatRupiah(total)}</span>
                      </div>
                      <div className={`rounded-xl p-2.5 border text-[11px] flex justify-between items-center ${
                        isLight ? 'bg-primary/5 border-primary/20 text-slate-700' : 'bg-primary/10 border-primary/25 text-zinc-200'
                      }`}>
                        <span className="font-semibold text-primary">{isEn ? 'DP Option (50%):' : 'Opsi Bayar DP (50%):'}</span>
                        <span className="font-bold text-primary">{formatRupiah(estimatedDp)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowConfirm(true)}
                      disabled={submitting}
                      className="w-full btn-gradient-primary py-3.5 rounded-2xl text-xs uppercase tracking-wider font-bold shadow-lg shadow-primary/25 disabled:opacity-50 cursor-pointer"
                    >
                      {submitting
                        ? (isEn ? 'Processing...' : 'Memproses...')
                        : (isEn ? 'Checkout & Pay DP / Full' : 'Checkout & Bayar DP / Lunas')}
                    </button>

                    <a
                      href={getWhatsAppUrl('order')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full mt-3 py-2.5 px-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 text-emerald-400 font-semibold text-xs flex items-center justify-center gap-2 transition-all no-underline"
                    >
                      <MessageCircle size={15} />
                      <span>{isEn ? 'Need Help Ordering? Chat CS' : 'Butuh Bantuan Pesanan? Chat CS'}</span>
                    </a>
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </div>
      </main>

      <ConfirmDialog
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleSubmit}
        title={isEn ? 'Confirm Order' : 'Konfirmasi Pesanan'}
        message={confirmMessage}
        confirmLabel={submitting ? (isEn ? 'Processing...' : 'Memproses...') : (isEn ? 'Confirm' : 'Konfirmasi')}
        cancelLabel={isEn ? 'Cancel' : 'Batal'}
        loading={submitting}
      />

      <Footer />
      <ScrollToTop />
    </div>
  );
}
