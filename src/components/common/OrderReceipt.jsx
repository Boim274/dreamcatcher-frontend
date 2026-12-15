import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { toPng, toBlob } from 'html-to-image';
import {
  Printer, Copy, Check, X, Sparkles, Scissors, QrCode, Tag, ArrowRight,
  Download, Share2, Receipt, Loader2, CheckCircle
} from 'lucide-react';
import { formatRupiah } from '../../utils/formatRupiah';
import { getImageUrl } from '../../utils/getImageUrl';
import { useToast } from '../ui/Toast';
import { getCleanConfigItems, formatConfigSummary, generateReceiptPlainText, groupOrderItems } from '../../utils/orderReceiptHelper';
import { useThemeStore } from '../../store/themeStore';
import { WA_URL } from '../../constants/whatsapp';

import { RECEIPT_FONTS_BASE64 } from '../../utils/receiptFontsBase64';

/**
 * Sawtooth serrated paper edge for receipt top/bottom
 */
function SawtoothEdge({ position = 'bottom', className = '' }) {
  const points = position === 'top'
    ? '0,8 4,0 8,8 12,0 16,8 20,0 24,8 28,0 32,8 36,0 40,8 44,0 48,8 52,0 56,8 60,0 64,8 68,0 72,8 76,0 80,8 84,0 88,8 92,0 96,8 100,0 100,8'
    : '0,0 4,8 8,0 12,8 16,0 20,8 24,0 28,8 32,0 36,8 40,0 44,8 48,0 52,8 56,0 60,8 64,0 68,8 72,0 76,8 80,0 84,8 88,0 92,8 96,0 100,8 100,0';

  return (
    <div className={`w-full overflow-hidden leading-none select-none h-2.5 ${className}`}>
      <svg
        viewBox="0 0 100 8"
        preserveAspectRatio="none"
        className="w-full h-full fill-current"
      >
        <polygon points={points} />
      </svg>
    </div>
  );
}

/**
 * Visual thermal barcode component
 */
function ReceiptBarcode({ value = 'ORD-20261023' }) {
  // Realistic barcode pattern with balanced compact width
  const bars = [2, 1, 3, 1, 2, 3, 1, 2, 2, 1, 3, 1, 2, 3, 1, 2, 1, 3, 2, 2, 1, 2, 3, 1, 2, 2, 1, 3, 2, 1, 3, 2, 1, 2];

  return (
    <div className="flex flex-col items-center justify-center my-3 text-center w-full">
      <div className="flex items-center justify-center h-8 gap-[1.5px] opacity-85 px-2 max-w-full overflow-hidden">
        {bars.map((w, idx) => (
          <div
            key={idx}
            className="bg-current shrink-0 h-full"
            style={{ width: `${w * 1.3}px` }}
          />
        ))}
      </div>
      <span className="text-[10px] tracking-[2px] uppercase mt-1 opacity-70 font-semibold font-sans">
        * {value} *
      </span>
    </div>
  );
}

/**
 * OrderReceipt component supporting both Draft (Step 5, 6) and Real Order (Admin, History)
 */
export default function OrderReceipt({
  order = null,
  orderDraft = null,
  isEstimate = false,
  compact = false,
  showActions = true,
  mode = 'card', // 'card' | 'modal'
  onClose = null,
  language = 'id',
  successBanner = null,
}) {
  const toast = useToast();
  const { theme } = useThemeStore();
  const isLight = theme === 'light';
  const receiptRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (mode !== 'modal' || !onClose) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mode, onClose]);

  // Normalize data whether it's coming from database `order` or draft `orderDraft`
  const isDraftMode = Boolean(!order && orderDraft);

  // Receipt Number & Metadata
  const receiptNumber = order?.order_code || orderDraft?.orderCode || `EST-${new Date().getTime().toString().slice(-6)}`;
  const orderDate = order?.created_at
    ? new Date(order.created_at).toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : new Date().toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

  const customerName = order?.customer_name || orderDraft?.customerData?.name || (language === 'en' ? 'Guest Customer' : 'Pelanggan');
  const customerPhone = order?.phone || orderDraft?.customerData?.phone || '-';
  const deliveryMethod = order?.delivery_method === 'delivery' || orderDraft?.customerData?.deliveryMethod === 'delivery'
    ? (language === 'en' ? 'Courier Delivery' : 'Pengiriman Kurir')
    : (language === 'en' ? 'Store Pickup' : 'Ambil di Toko');
  const customerAddress = order?.address || orderDraft?.customerData?.address || '';

  // Product Groups (supports multiple different products/services in one receipt!)
  const orderGroups = !isDraftMode && order ? groupOrderItems(order.items || [], order.notes || '') : [];
  const isMultiProduct = orderGroups.length > 1;

  // Service & Config
  const serviceName = isMultiProduct
    ? (language === 'en' ? `${orderGroups.length} Products / Services` : `${orderGroups.length} Produk / Layanan`)
    : (order?.items?.[0]?.service?.name || order?.items?.[0]?.product?.name || order?.items?.[0]?.product_name || orderDraft?.selectedService?.name || 'Sablon Kaos');
  const isBannerService = !isMultiProduct && (serviceName || '').toLowerCase().includes('banner');
  const unitLabel = isMultiProduct
    ? (orderGroups.every((g) => g.isBanner) ? 'banner' : orderGroups.some((g) => g.isBanner) ? 'item' : 'pcs')
    : (isBannerService ? 'banner' : 'pcs');
  const config = orderDraft?.config || {};
  const shirtModelLabel = !isMultiProduct ? (config.shirtModel || order?.items?.[0]?.shirt_model || '') : '';
  const cleanSpecs = isDraftMode ? getCleanConfigItems(config, language) : [];
  const configSummaryText = isDraftMode ? formatConfigSummary(config, language) : (order?.notes || '');
  const formatAreaLabel = (raw) =>
    String(raw || '')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

  // Print Areas
  const printAreas = isDraftMode
    ? (orderDraft?.printAreas || [])
    : (order?.items || []).filter((it) => it.print_area || it.print_size);

  // Breakdown rows
  let breakdownRows = [];
  let totalQty = 0;
  let subtotal = 0;
  let shipping = 0;
  let areaSurcharge = 0;
  let total = 0;
  let dp = 0;
  let remaining = 0;
  let paidAmount = 0;
  let paymentStatus = order?.payment_status || (isEstimate ? 'estimasi' : 'menunggu_pembayaran');

  if (isDraftMode) {
    totalQty = orderDraft.getTotalQuantity ? orderDraft.getTotalQuantity() : (orderDraft.totalQty || 0);
    subtotal = orderDraft.getSubtotal ? orderDraft.getSubtotal() : (orderDraft.subtotal || 0);
    shipping = orderDraft.getShippingCost ? orderDraft.getShippingCost() : (orderDraft.shipping || 0);
    const surchargePerPcs = orderDraft.getAreaSurcharge ? orderDraft.getAreaSurcharge() : (orderDraft.areaSurcharge || 0);
    areaSurcharge = surchargePerPcs * totalQty;
    total = subtotal + areaSurcharge + shipping;
    dp = Math.round(total * 0.5);
    remaining = Math.max(0, total - dp);

    const rawBreakdown = orderDraft.getPriceBreakdown ? orderDraft.getPriceBreakdown() : (orderDraft.breakdown || []);
    breakdownRows = rawBreakdown.map((item) => ({
      size: item.size,
      qty: item.qty,
      unitPrice: item.unitPrice,
      subtotal: item.subtotal,
    }));
  } else if (order) {
    subtotal = Number(order.subtotal || 0);
    shipping = Number(order.shipping_cost || 0);
    total = Number(order.total_price || 0);
    paidAmount = Number(order.paid_amount || 0);
    dp = Math.round(total * 0.5);

    if (paymentStatus === 'paid' || order?.status === 'completed') {
      remaining = 0;
    } else if (paidAmount > 0) {
      remaining = Math.max(0, total - paidAmount);
    } else {
      remaining = Math.max(0, total - dp);
    }

    totalQty = orderGroups.length > 0
      ? orderGroups.reduce((acc, g) => acc + Number(g.groupQty || 0), 0)
      : (order.items || []).reduce((acc, it) => acc + Number(it.quantity || 0), 0);
    breakdownRows = (order.items || []).map((it) => ({
      size: it.size || it.variant_label || 'Standar',
      qty: it.quantity,
      unitPrice: Number(it.unit_price || 0),
      subtotal: Number(it.subtotal || 0),
      productName: it.product_name,
      shirtModel: it.shirt_model,
      sablonType: it.sablon_type,
      color: it.selected_color,
      printArea: it.print_area,
      printSize: it.print_size,
      designImage: it.design?.thumbnail_url || it.design?.image_url,
    }));
  }

  // Print Receipt handler
  const handlePrint = () => {
    window.print();
  };

  // Copy Plain Text handler
  const handleCopy = () => {
    const text = generateReceiptPlainText({
      receiptNumber,
      date: orderDate,
      customerName,
      customerPhone,
      customerAddress,
      deliveryMethod,
      serviceName,
      configSummary: configSummaryText,
      printAreas,
      breakdown: breakdownRows,
      productGroups: isMultiProduct ? orderGroups : null,
      subtotal,
      shipping,
      areaSurcharge,
      totalQty,
      total,
      dp,
      remaining,
      paidAmount,
      paymentStatus,
    });

    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      toast.success(language === 'en' ? 'Receipt copied to clipboard!' : 'Teks struk berhasil disalin!');
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {
      toast.error('Gagal menyalin struk');
    });
  };

  // Download receipt as PNG image
  const handleDownloadImage = async () => {
    try {
      if (!receiptRef.current) return;
      setDownloading(true);

      if (typeof document !== 'undefined' && document.fonts) {
        await document.fonts.ready;
      }

      const node = receiptRef.current;
      const width = Math.ceil(Math.max(node.scrollWidth, node.offsetWidth, node.clientWidth));
      const height = Math.ceil(Math.max(node.scrollHeight, node.offsetHeight, node.clientHeight)) + 4;

      const imageUri = await toPng(node, {
        width,
        height,
        canvasWidth: width,
        canvasHeight: height,
        quality: 0.98,
        pixelRatio: 2,
        backgroundColor: isLight ? '#ffffff' : '#150f1d',
        cacheBust: true,
        fontEmbedCSS: RECEIPT_FONTS_BASE64,
        style: {
          width: `${width}px`,
          height: `${height}px`,
          maxWidth: 'none',
          maxHeight: 'none',
          margin: '0',
        },
      });

      const link = document.createElement('a');
      link.download = `Struk-${receiptNumber}.png`;
      link.href = imageUri;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(language === 'en' ? 'Receipt image downloaded!' : 'Gambar struk berhasil diunduh!');
    } catch (err) {
      console.error('Download image error:', err);
      toast.error(language === 'en' ? 'Failed to download receipt image' : 'Gagal mengunduh gambar struk');
    } finally {
      setDownloading(false);
    }
  };

  // Share receipt image (via Web Share API or WhatsApp fallback)
  const handleShare = async () => {
    try {
      if (!receiptRef.current) return;
      setSharing(true);

      if (typeof document !== 'undefined' && document.fonts) {
        await document.fonts.ready;
      }

      const node = receiptRef.current;
      const width = Math.ceil(Math.max(node.scrollWidth, node.offsetWidth, node.clientWidth));
      const height = Math.ceil(Math.max(node.scrollHeight, node.offsetHeight, node.clientHeight)) + 4;

      const blob = await toBlob(node, {
        width,
        height,
        canvasWidth: width,
        canvasHeight: height,
        quality: 0.98,
        pixelRatio: 2,
        backgroundColor: isLight ? '#ffffff' : '#150f1d',
        cacheBust: true,
        fontEmbedCSS: RECEIPT_FONTS_BASE64,
        style: {
          width: `${width}px`,
          height: `${height}px`,
          maxWidth: 'none',
          maxHeight: 'none',
          margin: '0',
        },
      });
      if (!blob) throw new Error('Blob generation failed');

      const file = new File([blob], `Struk-${receiptNumber}.png`, { type: 'image/png' });

      // Web Share API with file support (Android, iOS Safari, etc.)
      if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Struk Pesanan ${receiptNumber}`,
          text: `Struk Pesanan Dreamcatcher Apparel - Kode: ${receiptNumber} (${customerName})`,
          files: [file],
        });
        toast.success(language === 'en' ? 'Shared successfully!' : 'Berhasil dibagikan!');
      } else {
        // Fallback for desktop/browsers without file share: auto-download image & open WhatsApp
        const imageUri = await toPng(node, {
          width,
          height,
          canvasWidth: width,
          canvasHeight: height,
          quality: 0.98,
          pixelRatio: 2,
          backgroundColor: isLight ? '#ffffff' : '#150f1d',
          cacheBust: true,
          fontEmbedCSS: RECEIPT_FONTS_BASE64,
          style: {
            width: `${width}px`,
            height: `${height}px`,
            maxWidth: 'none',
            maxHeight: 'none',
            margin: '0',
          },
        });

        const link = document.createElement('a');
        link.download = `Struk-${receiptNumber}.png`;
        link.href = imageUri;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        const waText = encodeURIComponent(
          language === 'en'
            ? `*DREAMCATCHER APPAREL ORDER RECEIPT*\n\n` +
              `🧾 Receipt No: *${receiptNumber}*\n` +
              `👤 Customer: *${customerName}*\n` +
              `📦 Service: *${serviceName}* (${totalQty} ${unitLabel})\n` +
              `💰 Grand Total: *${formatRupiah(total)}*\n` +
              `💵 50% DP: *${formatRupiah(dp)}*\n` +
              `📅 Time: *${orderDate}*\n\n` +
              `Receipt image has been automatically saved to my device.`
            : `*STRUK PESANAN DREAMCATCHER APPAREL*\n\n` +
              `🧾 No. Struk: *${receiptNumber}*\n` +
              `👤 Pemesan: *${customerName}*\n` +
              `📦 Layanan: *${serviceName}* (${totalQty} ${unitLabel})\n` +
              `💰 Total Tagihan: *${formatRupiah(total)}*\n` +
              `💵 DP 50%: *${formatRupiah(dp)}*\n` +
              `📅 Waktu: *${orderDate}*\n\n` +
              `Gambar struk otomatis tersimpan di perangkat saya.`
        );

        const waUrl = customerPhone && customerPhone !== '-' 
          ? `https://wa.me/?text=${waText}`
          : `${WA_URL}?text=${waText}`;

        window.open(waUrl, '_blank');
        toast.info(language === 'en'
          ? 'Image saved! Please attach the saved image to WhatsApp chat.'
          : 'Gambar struk tersimpan! Silakan lampirkan gambar ke chat WhatsApp yang terbuka.');
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Share error:', err);
        toast.error(language === 'en' ? 'Failed to share receipt' : 'Gagal membagikan struk');
      }
    } finally {
      setSharing(false);
    }
  };

  // Status Stamp styling
  const getStamp = () => {
    if (isEstimate || isDraftMode) {
      return {
        text: language === 'en' ? 'PRICE ESTIMATE' : 'ESTIMASI RESMI',
        color: 'border-primary/50 text-primary bg-primary/5',
      };
    }
    if (paymentStatus === 'paid' || order?.status === 'completed') {
      return {
        text: language === 'en' ? 'PAID IN FULL' : 'LUNAS',
        color: 'border-emerald-500/60 text-emerald-500 bg-emerald-500/10',
      };
    }
    if (paymentStatus === 'dp') {
      return {
        text: language === 'en' ? '50% DP VERIFIED' : 'DP 50% TERVERIFIKASI',
        color: 'border-blue-500/60 text-blue-400 bg-blue-500/10',
      };
    }
    if (paymentStatus === 'waiting_verification') {
      return {
        text: language === 'en' ? 'AWAITING VERIFICATION' : 'MENUNGGU VERIFIKASI',
        color: 'border-amber-500/60 text-amber-400 bg-amber-500/10',
      };
    }
    return {
      text: language === 'en' ? 'ORDER PLACED' : 'PESANAN DITERIMA',
      color: 'border-pink-500/50 text-pink-400 bg-pink-500/5',
    };
  };

  const stamp = getStamp();

  // Receipt Inner Content
  const receiptContent = (
    <div
      ref={receiptRef}
      className={`printable-receipt-wrapper relative transition-all duration-300 font-sans ${
        isLight
          ? 'bg-[#ffffff] text-slate-800 shadow-xl border border-slate-200'
          : 'bg-[#150f1d] text-zinc-100 shadow-2xl border border-white/10'
      } rounded-2xl overflow-hidden mx-auto w-full max-w-[420px]`}
      style={{
        fontFamily: "'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      {/* Sawtooth Top Edge */}
      <SawtoothEdge position="top" className={isLight ? 'text-slate-100' : 'text-[#0d0913]'} />

      {/* Ambient thermal paper background accent */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-2xl pointer-events-none" />

      {/* Main Receipt Body */}
      <div className="p-4 sm:p-6 space-y-4">
        {/* Store Header */}
        <div className="text-center pb-3 border-b border-dashed border-current/20 flex flex-col items-center">
          <div
            className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary font-heading text-xl font-bold mb-1 shrink-0"
            style={{ fontFamily: "'Bebas Neue', 'Poppins', sans-serif" }}
          >
            DC
          </div>
          <h3
            className="font-heading text-xl sm:text-2xl tracking-wider uppercase text-current font-bold whitespace-nowrap text-center block"
            style={{
              fontFamily: "'Bebas Neue', 'Poppins', sans-serif",
              lineHeight: '1.2',
              marginTop: '1px',
              marginBottom: '3px',
            }}
          >
            DREAMCATCHER APPAREL
          </h3>
          <p
            className="text-[10px] uppercase font-semibold tracking-wider opacity-75 text-center whitespace-nowrap block"
            style={{
              fontFamily: "'Poppins', sans-serif",
              lineHeight: '1.3',
              marginBottom: '2px',
            }}
          >
            Custom Screen Printing & Apparel Studio
          </p>
          <p
            className="text-[10px] opacity-60 text-center whitespace-nowrap block"
            style={{
              fontFamily: "'Poppins', sans-serif",
              lineHeight: '1.3',
              marginBottom: '6px',
            }}
          >
            Jl. Percetakan Kreatif No. 12 · WA: 0812-3456-7890
          </p>

          {/* Centered Stamp Badge */}
          <div className="flex justify-center mt-0.5">
            <span
              className={`inline-block px-3 py-0.5 text-[10px] font-bold tracking-widest uppercase border rounded-md shadow-sm ${stamp.color}`}
              style={{ fontFamily: "'Poppins', sans-serif" }}
            >
              {stamp.text}
            </span>
          </div>
        </div>

        {/* Receipt Meta (No, Date, Customer) */}
        <div className="text-[11px] space-y-1.5 py-1.5 border-b border-dashed border-current/20">
          <div className="flex justify-between items-center gap-2">
            <span className="opacity-60 shrink-0">{language === 'en' ? 'Receipt No:' : 'No. Struk:'}</span>
            <span className="font-bold text-primary tracking-wide text-right truncate">{receiptNumber}</span>
          </div>
          <div className="flex justify-between items-center gap-2">
            <span className="opacity-60 shrink-0">{language === 'en' ? 'Date & Time:' : 'Waktu Transaksi:'}</span>
            <span className="opacity-90 text-right">{orderDate}</span>
          </div>
          <div className="flex justify-between items-start gap-2">
            <span className="opacity-60 shrink-0">{language === 'en' ? 'Customer:' : 'Pelanggan:'}</span>
            <span className="font-semibold text-right break-words">{customerName}</span>
          </div>
          {customerPhone && customerPhone !== '-' && (
            <div className="flex justify-between items-center gap-2">
              <span className="opacity-60 shrink-0">{language === 'en' ? 'Phone:' : 'No. HP:'}</span>
              <span className="text-right">{customerPhone}</span>
            </div>
          )}
          <div className="flex justify-between items-center gap-2">
            <span className="opacity-60 shrink-0">{language === 'en' ? 'Delivery:' : 'Metode:'}</span>
            <span className="font-semibold text-right">{deliveryMethod}</span>
          </div>
        </div>

        {/* Service & Product Details */}
        <div className="space-y-2 py-1">
          <div className="flex justify-between items-start gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                {serviceName}
              </span>
              {shirtModelLabel && (
                <p className="font-bold text-xs mt-1.5 leading-snug">
                  {shirtModelLabel}
                </p>
              )}
              {!isDraftMode && !isMultiProduct && configSummaryText && (
                <p className="text-[10px] opacity-70 mt-1 leading-relaxed">
                  {configSummaryText}
                </p>
              )}
            </div>
            <span className="text-xs font-bold bg-current/5 px-2 py-0.5 rounded tabular-nums shrink-0">
              {totalQty} {unitLabel}
            </span>
          </div>

          {/* Clean Specs Badges */}
          {cleanSpecs.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {cleanSpecs.map((spec, i) => (
                <span
                  key={i}
                  className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-current/5 border border-current/10 opacity-80"
                >
                  <strong className="opacity-60">{spec.label}:</strong> {spec.value}
                </span>
              ))}
            </div>
          )}

          {/* Print Area Mini Chips (single product mode) */}
          {!isMultiProduct && printAreas.length > 0 && (
            <div className="pt-2 border-t border-dotted border-current/15 space-y-1.5">
              <span className="text-[10px] uppercase font-bold tracking-wider opacity-60 block">
                {language === 'en' ? 'Print Areas:' : 'Area Cetak Sablon:'}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {printAreas.map((area, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 p-1.5 rounded-lg bg-current/5 border border-current/10 text-[10px]"
                  >
                    <span className="w-4 h-4 rounded bg-primary/20 text-primary font-bold flex items-center justify-center text-[9px] shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold truncate">
                        {formatAreaLabel(area.position || area.print_area || `Area ${idx + 1}`)}
                      </p>
                      <p className="opacity-60 text-[9px]">
                        {area.printSize || area.print_size || '-'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Breakdown: Multi-Product Sections OR Single-Product Size Table */}
        {isMultiProduct ? (
          <div className="border-t border-dashed border-current/25 pt-2.5 space-y-2.5">
            {orderGroups.map((grp, gIdx) => (
              <div key={gIdx} className="rounded-xl border border-current/15 bg-current/[0.03] p-2.5 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold leading-snug">
                      <span className="text-primary mr-1">#{gIdx + 1}</span>
                      {grp.title}
                    </p>
                    {grp.printAreas.length > 0 && (
                      <p className="text-[9px] opacity-65 mt-0.5">
                        {grp.printAreas.map((pa) => `${formatAreaLabel(pa.position)} (${pa.printSize})`).join(' · ')}
                      </p>
                    )}
                  </div>
                  <span className="text-[10px] font-bold bg-primary/10 text-primary px-1.5 py-0.5 rounded shrink-0 tabular-nums">
                    {grp.groupQty} {grp.unitLabel}
                  </span>
                </div>

                <div className="divide-y divide-current/5 text-[10.5px] border-t border-current/10 pt-1">
                  {grp.rows.map((r, rIdx) => (
                    <div key={rIdx} className="flex items-center justify-between py-1 gap-2">
                      <span className="font-medium truncate flex-1">{r.label || r.size}</span>
                      <span className="opacity-75 tabular-nums shrink-0">{r.qty} × {formatRupiah(r.unitPrice)}</span>
                      <span className="font-bold tabular-nums shrink-0">{formatRupiah(r.subtotal)}</span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between items-center text-[11px] font-bold pt-1 border-t border-dashed border-current/15">
                  <span className="opacity-70">{language === 'en' ? `Product #${gIdx + 1} Subtotal` : `Subtotal Produk #${gIdx + 1}`}</span>
                  <span className="text-primary tabular-nums">{formatRupiah(grp.groupSubtotal)}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="border-t border-dashed border-current/25 pt-2">
            <div className="flex items-center text-[10px] font-bold opacity-60 uppercase pb-1 border-b border-current/15">
              <span className="w-16 shrink-0">{language === 'en' ? 'Size' : 'Ukuran'}</span>
              <span className="w-14 text-center shrink-0">Qty</span>
              <span className="flex-1 text-right">{language === 'en' ? 'Price' : 'Harga'}</span>
              <span className="flex-1 text-right">{language === 'en' ? 'Subtotal' : 'Subtotal'}</span>
            </div>

            <div className="divide-y divide-current/5 text-[11px] py-1">
              {breakdownRows.map((row, idx) => (
                <div key={idx} className="flex items-center py-1.5">
                  <span className="w-16 shrink-0 font-bold">{row.size}</span>
                  <span className="w-14 text-center shrink-0 opacity-80 tabular-nums">{row.qty} {unitLabel}</span>
                  <span className="flex-1 text-right opacity-80 text-[10px] tabular-nums">{formatRupiah(row.unitPrice)}</span>
                  <span className="flex-1 text-right font-bold tabular-nums">{formatRupiah(row.subtotal)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Additional Charges / Surcharges if any */}
        {areaSurcharge > 0 && (
          <div className="flex justify-between items-center text-[11px] py-1.5 px-2 rounded-lg bg-primary/10 border border-primary/20 text-primary font-semibold">
            <span>{language === 'en' ? 'Area 2 Surcharge:' : 'Surcharge Area Sablon 2:'}</span>
            <span className="tabular-nums">+{formatRupiah(areaSurcharge)}</span>
          </div>
        )}

        {/* Cost Calculation & Grand Total */}
        <div className="border-t-2 border-dashed border-current/30 pt-3 space-y-1.5 text-xs">
          <div className="flex justify-between items-center opacity-80">
            <span>{language === 'en' ? `Subtotal (${totalQty} ${unitLabel}):` : `Subtotal Produk (${totalQty} ${unitLabel}):`}</span>
            <span className="font-semibold tabular-nums">{formatRupiah(subtotal)}</span>
          </div>

          <div className="flex justify-between items-center opacity-80">
            <span>{language === 'en' ? 'Shipping Cost:' : 'Ongkos Kirim:'}</span>
            <span className="font-semibold">{shipping > 0 ? formatRupiah(shipping) : (language === 'en' ? 'Calculated at checkout' : 'Dihitung saat checkout')}</span>
          </div>

          {/* Grand Total Row */}
          <div className="pt-2 mt-2 border-t-2 border-current/30 flex justify-between items-baseline gap-2">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider opacity-60 block">
                {language === 'en' ? 'Grand Total' : 'Total Tagihan'}
              </span>
              <span
                className="font-sans font-extrabold text-2xl sm:text-3xl text-primary whitespace-nowrap tracking-tight leading-none tabular-nums"
                style={{ fontFamily: "'Poppins', sans-serif" }}
              >
                {formatRupiah(total)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[11px] opacity-70 whitespace-nowrap font-medium">
                {totalQty} {isBannerService ? (language === 'en' ? 'banner(s)' : 'banner') : (language === 'en' ? 'items' : 'item pakaian')}
              </span>
            </div>
          </div>
        </div>

        {/* Down Payment (DP 50%) Highlight Box */}
        <div className="p-3.5 rounded-xl border border-primary/30 bg-primary/10 space-y-1 text-xs">
          <div className="flex justify-between items-center">
            <span className="font-bold text-primary">
              {language === 'en' ? '50% Down Payment (DP):' : 'Uang Muka (DP 50%):'}
            </span>
            <span className="font-bold text-primary text-sm sm:text-base tabular-nums">
              {formatRupiah(dp)}
            </span>
          </div>
          <div className="flex justify-between items-center text-[11px] opacity-75 pt-1 border-t border-primary/20">
            <span>{language === 'en' ? 'Remaining Balance:' : 'Sisa Pelunasan:'}</span>
            <span className="font-semibold tabular-nums">{formatRupiah(remaining)}</span>
          </div>
          {paidAmount > 0 && (
            <div className="flex justify-between items-center text-[11px] text-emerald-400 font-bold pt-0.5">
              <span>{language === 'en' ? 'Already Paid:' : 'Sudah Dibayar:'}</span>
              <span className="tabular-nums">{formatRupiah(paidAmount)}</span>
            </div>
          )}
        </div>

        {/* Realistic Barcode */}
        <ReceiptBarcode value={receiptNumber} />

        {/* Footer Notes */}
        <div className="text-center pt-2 border-t border-dashed border-current/20 text-[10px] opacity-70 space-y-1">
          <p className="font-semibold uppercase tracking-wider">
            {language === 'en' ? '*** THANK YOU FOR YOUR TRUST ***' : '*** TERIMA KASIH TELAH MEMILIH KAMI ***'}
          </p>
          <p className="italic">
            {isEstimate
              ? (language === 'en' ? 'Keep this receipt as your official production estimate.' : 'Simpan struk ini sebagai referensi estimasi pesanan Anda.')
              : (language === 'en' ? 'Official receipt. Please present when claiming order.' : 'Struk transaksi resmi. Tunjukkan saat pengambilan / konfirmasi.')}
          </p>
          <p className="text-[9px] opacity-50 pt-1">
            www.dreamcatcher.id · Sablon Berkualitas Premium
          </p>
        </div>
      </div>

      {/* Sawtooth Bottom Edge */}
      <SawtoothEdge position="bottom" className={isLight ? 'text-slate-100' : 'text-[#0d0913]'} />
    </div>
  );

  // Render Action Buttons (Download, Share/WhatsApp, Print, Copy)
  const renderActionButtons = () => (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleDownloadImage}
        disabled={downloading}
        className="btn-gradient-primary px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer min-h-[40px]"
        title={language === 'en' ? 'Download receipt as PNG image' : 'Unduh struk sebagai gambar PNG'}
      >
        {downloading ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
        <span>{downloading ? (language === 'en' ? 'Saving...' : 'Menyimpan...') : (language === 'en' ? 'Download Image' : 'Unduh Gambar')}</span>
      </button>

      <button
        type="button"
        onClick={handleShare}
        disabled={sharing}
        className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-md disabled:opacity-50 cursor-pointer min-h-[40px]"
        title={language === 'en' ? 'Share receipt to WhatsApp / Social Media' : 'Bagikan struk ke WhatsApp / Media Sosial'}
      >
        {sharing ? <Loader2 size={15} className="animate-spin" /> : <Share2 size={15} />}
        <span>{sharing ? (language === 'en' ? 'Sharing...' : 'Membagikan...') : (language === 'en' ? 'Share / WA' : 'Bagikan ke WA')}</span>
      </button>

      <button
        type="button"
        onClick={handlePrint}
        className="px-3 py-2 sm:py-2.5 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border border-white/10 min-h-[40px]"
        title={language === 'en' ? 'Print receipt / Save PDF' : 'Cetak struk / Simpan PDF'}
      >
        <Printer size={15} className="text-primary" />
        <span className="hidden sm:inline">{language === 'en' ? 'Print' : 'Cetak'}</span>
      </button>

      <button
        type="button"
        onClick={handleCopy}
        className="px-3 py-2 sm:py-2.5 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border border-white/10 min-h-[40px]"
        title={language === 'en' ? 'Copy receipt text' : 'Salin teks struk'}
      >
        {copied ? <Check size={15} className="text-emerald-400" /> : <Copy size={15} />}
        <span className="hidden sm:inline">{copied ? (language === 'en' ? 'Copied' : 'Tersalin') : (language === 'en' ? 'Copy Text' : 'Salin')}</span>
      </button>
    </div>
  );

  // If Modal Mode: Wrap in Full-Screen Backdrop Portal attached directly to document.body
  if (mode === 'modal') {
    if (typeof document === 'undefined') return null;

    return createPortal(
      <div
        className="fixed inset-0 z-[99999] bg-black/85 backdrop-blur-md overflow-y-auto overscroll-contain flex flex-col items-center justify-start p-2.5 sm:p-6 py-5 sm:py-8 animate-fade-in"
        onClick={(e) => {
          if (e.target === e.currentTarget && onClose) onClose();
        }}
      >
        <div className="relative w-full max-w-[420px] sm:max-w-md my-auto space-y-3 pb-8">
          {/* Top Modal Header */}
          <div className={`no-print border p-3.5 sm:p-4 rounded-2xl flex items-center justify-between shadow-2xl backdrop-blur-xl ${
            isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#1a1222] border-white/15 text-white'
          }`}>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary">
                <Receipt size={18} />
              </div>
              <div>
                <h3
                  className={`font-heading text-sm sm:text-base tracking-wider ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                  style={{ fontFamily: "'Bebas Neue', 'Poppins', sans-serif" }}
                >
                  {language === 'en' ? 'OFFICIAL RECEIPT' : 'STRUK PEMBAYARAN RESMI'}
                </h3>
                <p className={`text-[10px] font-sans font-semibold tracking-wide ${
                  isLight ? 'text-slate-500' : 'text-gray-400'
                }`}>{receiptNumber}</p>
              </div>
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className={`w-9 h-9 rounded-full active:scale-95 flex items-center justify-center transition-colors cursor-pointer border ${
                  isLight
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/10'
                }`}
                title={language === 'en' ? 'Close' : 'Tutup'}
              >
                <X size={18} />
              </button>
            )}
          </div>

          {/* Payment Complete Highlight Banner (when opened right after payment) */}
          {successBanner && (
            <div className={`no-print border p-3.5 rounded-2xl flex items-center gap-3 shadow-xl backdrop-blur-xl ${
              isLight
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-100'
            }`}>
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-500 flex items-center justify-center shrink-0">
                <CheckCircle size={19} />
              </div>
              <div className="min-w-0 flex-1">
                <p className={`text-xs sm:text-sm font-bold leading-tight ${
                  isLight ? 'text-emerald-800' : 'text-emerald-300'
                }`}>
                  {successBanner.title}
                </p>
                {successBanner.subtitle && (
                  <p className={`text-[11px] mt-0.5 leading-snug ${
                    isLight ? 'text-emerald-700' : 'text-emerald-100/80'
                  }`}>
                    {successBanner.subtitle}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Top Action Buttons Toolbar */}
          {showActions && (
            <div className={`no-print border p-3 rounded-2xl flex flex-wrap items-center justify-center sm:justify-between gap-2 shadow-xl ${
              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#1a1222] border-white/15 text-white'
            }`}>
              {renderActionButtons()}
            </div>
          )}

          {/* Actual Receipt Paper for Print & Image Capture */}
          {receiptContent}

          {/* Bottom Close Button */}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="no-print w-full py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold uppercase tracking-wider text-white transition-all cursor-pointer"
            >
              {language === 'en' ? 'Close Receipt' : 'Tutup Struk'}
            </button>
          )}
        </div>
      </div>,
      document.body
    );
  }

  // Default Card Mode
  return (
    <div className="w-full space-y-3">
      {receiptContent}
      {showActions && (
        <div className="no-print p-3 sm:p-4 bg-black/40 border border-white/10 rounded-2xl flex flex-wrap items-center justify-center sm:justify-between gap-2">
          {renderActionButtons()}
        </div>
      )}
    </div>
  );
}
