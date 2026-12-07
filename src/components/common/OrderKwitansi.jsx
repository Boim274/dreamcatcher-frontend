import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { toPng } from 'html-to-image';
import { Download, Printer, X, FileText, Loader2 } from 'lucide-react';
import { useToast } from '../ui/Toast';
import { RECEIPT_FONTS_BASE64 } from '../../utils/receiptFontsBase64';

const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const INDONESIAN_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'Nopember', 'Desember',
];

function formatNumberDot(num) {
  return Math.round(Number(num) || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function formatNumberComma(num) {
  return Math.round(Number(num) || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function numberToTerbilang(n) {
  const num = Math.floor(Math.abs(Number(n) || 0));
  if (num === 0) return 'Nol';

  const units = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];

  const convert = (val) => {
    if (val < 12) return units[val];
    if (val < 20) return `${convert(val - 10)} Belas`;
    if (val < 100) {
      const tens = Math.floor(val / 10);
      const rest = val % 10;
      return `${convert(tens)} Puluh${rest ? ` ${convert(rest)}` : ''}`;
    }
    if (val < 200) {
      const rest = val - 100;
      return `Seratus${rest ? ` ${convert(rest)}` : ''}`;
    }
    if (val < 1000) {
      const hundreds = Math.floor(val / 100);
      const rest = val % 100;
      return `${convert(hundreds)} Ratus${rest ? ` ${convert(rest)}` : ''}`;
    }
    if (val < 2000) {
      const rest = val - 1000;
      return `Seribu${rest ? ` ${convert(rest)}` : ''}`;
    }
    if (val < 1000000) {
      const thousands = Math.floor(val / 1000);
      const rest = val % 1000;
      return `${convert(thousands)} Ribu${rest ? ` ${convert(rest)}` : ''}`;
    }
    if (val < 1000000000) {
      const millions = Math.floor(val / 1000000);
      const rest = val % 1000000;
      return `${convert(millions)} Juta${rest ? ` ${convert(rest)}` : ''}`;
    }
    const billions = Math.floor(val / 1000000000);
    const rest = val % 1000000000;
    return `${convert(billions)} Miliar${rest ? ` ${convert(rest)}` : ''}`;
  };

  return convert(num).replace(/\s+/g, ' ').trim();
}

function formatIndoDate(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getDate()} ${INDONESIAN_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function formatIndoDatePadded(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) return '-';
  const day = String(d.getDate()).padStart(2, '0');
  return `${day} ${INDONESIAN_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function extractMaterial(item, orderNotes = '') {
  const sources = [item?.variant_label || '', orderNotes || ''];
  for (const src of sources) {
    const bahanMatch = src.match(/Bahan:\s*([^·,\n]+)/i);
    if (bahanMatch) return bahanMatch[1].trim();
    const combedMatch = src.match(/(Cotton Combed\s*\d*s)/i);
    if (combedMatch) return combedMatch[1].trim();
  }
  return '';
}

function getSleeveShort(shirtModel = '') {
  const lower = shirtModel.toLowerCase();
  if (lower.includes('panjang')) return 'Panjang';
  if (lower.includes('pendek')) return 'Pendek';
  return '';
}

function buildKwitansiGroups(order) {
  const items = order?.items || [];
  if (!items.length) return [];

  const groupMap = new Map();

  items.forEach((item) => {
    const serviceName = item.service?.name || item.product?.name || item.product_name || 'Sablon Kaos';
    const shirtModel = item.shirt_model || '';
    const color = item.selected_color || '';
    const sablonType = item.sablon_type || '';
    const material = extractMaterial(item, order?.notes || '');

    const groupKey = `${item.service_id || ''}|${item.product_id || ''}|${shirtModel}|${color}|${sablonType}|${material}|${serviceName}`;
    if (!groupMap.has(groupKey)) {
      groupMap.set(groupKey, {
        serviceName,
        shirtModel,
        color,
        sablonType,
        material,
        printAreas: new Set(),
        sizes: new Map(),
      });
    }

    const grp = groupMap.get(groupKey);
    if (item.print_area) {
      grp.printAreas.add(item.print_area);
    }

    const sizeKey = item.size || item.variant_label || 'Standar';
    const qty = Number(item.quantity || 0);
    const sub = Number(item.subtotal || Number(item.unit_price || 0) * qty);

    if (!grp.sizes.has(sizeKey)) {
      grp.sizes.set(sizeKey, {
        size: sizeKey,
        qty,
        subtotal: sub,
      });
    } else {
      const existing = grp.sizes.get(sizeKey);
      // Items with the same size in multiple print areas represent the same physical shirts
      existing.qty = Math.max(existing.qty, qty);
      existing.subtotal += sub;
    }
  });

  return Array.from(groupMap.values()).map((grp) => {
    const sleeveShort = getSleeveShort(grp.shirtModel);
    const areaCount = grp.printAreas.size;
    const isKaos = grp.serviceName.toLowerCase().includes('kaos') || Boolean(grp.shirtModel) || Boolean(grp.sablonType);

    let title = grp.serviceName;
    if (isKaos) {
      const matPart = grp.material || 'Cotton Combed';
      const parts = [`Kaos ${matPart}`];
      if (sleeveShort) parts.push(sleeveShort);
      if (grp.color) parts.push(grp.color.toUpperCase());
      const baseTitle = parts.join(' . ');
      const sablonPart = grp.sablonType
        ? ` + Sablon ${grp.sablonType}${areaCount > 0 ? ` (${areaCount} Sisi)` : ''}`
        : '';
      title = `${baseTitle}${sablonPart}`;
    }

    const rows = Array.from(grp.sizes.values()).map((r) => ({
      label: sleeveShort ? `Size ${r.size} ( ${sleeveShort} )` : `Size ${r.size}`,
      qty: r.qty,
      unitPrice: r.qty > 0 ? Math.round(r.subtotal / r.qty) : 0,
      subtotal: r.subtotal,
    }));

    const groupQty = rows.reduce((sum, r) => sum + r.qty, 0);
    const groupSubtotal = rows.reduce((sum, r) => sum + r.subtotal, 0);

    return {
      title,
      rows,
      groupQty,
      groupSubtotal,
    };
  });
}

export default function OrderKwitansi({
  order = null,
  mode = 'modal', // 'modal' | 'card'
  onClose = null,
  language = 'id',
}) {
  const toast = useToast();
  const sheetRef = useRef(null);
  const [downloading, setDownloading] = useState(false);

  if (!order) return null;

  const createdDate = order.created_at ? new Date(order.created_at) : new Date();
  const romanMonth = ROMAN_MONTHS[createdDate.getMonth()] || 'I';
  const year = createdDate.getFullYear();
  const seqNumber = String(order.id || 1).padStart(3, '0');
  const kwitansiNumber = `KW/DC/${seqNumber}/${romanMonth}/${year}`;

  const groups = buildKwitansiGroups(order);
  const totalQty = groups.reduce((s, g) => s + g.groupQty, 0) || (order.items || []).reduce((s, it) => s + Number(it.quantity || 0), 0);
  const subtotalAmount = Number(order.subtotal || groups.reduce((s, g) => s + g.groupSubtotal, 0));
  const shippingCost = Number(order.shipping_cost || 0);
  const grandTotal = subtotalAmount;
  const totalWithShipping = Number(order.total_price || grandTotal + shippingCost);
  const paidAmount = Number(order.paid_amount || 0);
  const remainingAmount = order.remaining_amount !== undefined
    ? Number(order.remaining_amount)
    : Math.max(totalWithShipping - paidAmount, 0);

  const dpPayment = (order.payments || []).find(
    (p) => p.payment_type === 'dp' && ['verified', 'dp', 'paid'].includes(p.payment_status)
  );
  const pelunasanPayment = (order.payments || []).find(
    (p) => p.payment_type === 'pelunasan' && ['verified', 'paid'].includes(p.payment_status)
  );
  const fullOrLatestPayment = (order.payments || []).find(
    (p) => ['verified', 'paid', 'dp'].includes(p.payment_status)
  );

  const estimatedDp = Math.round(totalWithShipping * 0.5);
  const terbilangText = `${numberToTerbilang(grandTotal)} Rupiah`;

  const handleDownloadImage = async () => {
    try {
      if (!sheetRef.current) return;
      setDownloading(true);
      if (typeof document !== 'undefined' && document.fonts) {
        await document.fonts.ready;
      }

      const node = sheetRef.current;
      const width = Math.ceil(Math.max(node.scrollWidth, node.offsetWidth, 820));
      const height = Math.ceil(Math.max(node.scrollHeight, node.offsetHeight));

      const imageUri = await toPng(node, {
        width,
        height,
        canvasWidth: width * 2,
        canvasHeight: height * 2,
        quality: 0.99,
        backgroundColor: '#ffffff',
        cacheBust: true,
        fontEmbedCSS: RECEIPT_FONTS_BASE64,
        style: {
          width: `${width}px`,
          height: `${height}px`,
          margin: '0',
        },
      });

      const link = document.createElement('a');
      link.download = `Kwitansi-${order.order_code || seqNumber}.png`;
      link.href = imageUri;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(language === 'en' ? 'Kwitansi image downloaded!' : 'Gambar kwitansi berhasil diunduh!');
    } catch (err) {
      console.error('Download kwitansi error:', err);
      toast.error(language === 'en' ? 'Failed to download kwitansi' : 'Gagal mengunduh kwitansi');
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const kwitansiSheet = (
    <div className="w-full overflow-x-auto pb-1">
      <div
        ref={sheetRef}
        className="mx-auto bg-white text-[#111111] border border-[#2b2b2b] shadow-2xl select-text"
        style={{
          width: '820px',
          minWidth: '820px',
          padding: '22px 28px 24px 28px',
          fontFamily: "'Calibri', 'Segoe UI', 'Inter', Arial, sans-serif",
        }}
      >
        {/* TOP HEADER */}
        <div className="flex items-start justify-between gap-4 pb-3">
          {/* Left Company Brand */}
          <div className="flex items-center gap-3.5 w-[55%]">
            <img
              src="/logo-kwitansi.png"
              alt="Kaos Polos & Sablon Cikarang"
              className="w-[74px] h-[74px] object-contain shrink-0"
            />

            <div className="leading-tight min-w-0">
              <h1
                className="font-bold tracking-tight"
                style={{ fontSize: '20px', color: '#c4161c', lineHeight: '1.15' }}
              >
                Kaos Polos &amp; Sablon Cikarang
              </h1>
              <p style={{ fontSize: '11.5px', color: '#dc2626', marginTop: '3px', fontWeight: 500 }}>
                Desain Grafis, Screen Printing, Visual Improvement
              </p>
              <p style={{ fontSize: '11.5px', color: '#dc2626', fontWeight: 500 }}>
                Kaos Polos, Bendera, Tas, Banner, Sticker, Label, dll.
              </p>
              <p style={{ fontSize: '8.5px', color: '#374151', marginTop: '3px', letterSpacing: '0.1px' }}>
                Jl. Safir 1, Mutiara Bekasi Jaya, A2/6 Sindang Mulya, Cibarusah, Kab. Bekasi, Jawa Barat 17340
              </p>
            </div>
          </div>

          {/* Vertical Divider + KWITANSI Title */}
          <div
            className="flex-1 flex flex-col items-center pl-5"
            style={{ borderLeft: '1.5px solid #222222' }}
          >
            <div className="text-center w-full max-w-[230px]">
              <div
                className="font-bold uppercase tracking-[3px]"
                style={{ fontSize: '23px', color: '#111111', borderBottom: '2.5px solid #111111', paddingBottom: '2px' }}
              >
                KWITANSI
              </div>
              <div
                className="italic uppercase tracking-[2px] mt-0.5"
                style={{ fontSize: '18px', color: '#1f2937', fontWeight: 600 }}
              >
                RECEIPT
              </div>
            </div>

            <div className="w-full flex items-center justify-end gap-3 mt-4" style={{ fontSize: '13px' }}>
              <span className="text-[#222222]">Nomor</span>
              <span>:</span>
              <span className="font-semibold tracking-wide text-[#111111]">{kwitansiNumber}</span>
            </div>
          </div>
        </div>

        {/* MAIN FORM ROWS */}
        <div className="mt-2 space-y-2.5" style={{ fontSize: '13px' }}>
          {/* Telah terima dari */}
          <div className="flex items-start">
            <div className="w-[155px] shrink-0">
              <div className="underline text-[#111111] font-medium" style={{ fontSize: '12.5px' }}>
                Telah terima dari
              </div>
              <div className="italic" style={{ fontSize: '11px', color: '#b91c1c' }}>
                Received from
              </div>
            </div>
            <div className="w-[18px] shrink-0 font-semibold text-center">:</div>
            <div className="flex-1 font-bold text-[#111111]" style={{ fontSize: '14px' }}>
              {order.customer_name || '-'}
            </div>
          </div>

          {/* Sejumlah Uang */}
          <div className="flex items-start">
            <div className="w-[155px] shrink-0">
              <div className="underline text-[#111111] font-medium" style={{ fontSize: '12.5px' }}>
                Sejumlah Uang
              </div>
              <div className="italic" style={{ fontSize: '11px', color: '#b91c1c' }}>
                Amount received
              </div>
            </div>
            <div className="w-[18px] shrink-0 font-semibold text-center">:</div>
            <div
              className="flex-1 px-2.5 py-1 italic font-bold text-[#111111]"
              style={{
                backgroundColor: '#f6f3d0',
                fontSize: '13.5px',
                borderTop: '1px solid #e5e0b8',
                borderBottom: '1px solid #e5e0b8',
              }}
            >
              # {terbilangText} #
            </div>
          </div>

          {/* Untuk Pembayaran + Itemized Breakdown Table */}
          <div className="flex items-start pt-0.5">
            <div className="w-[155px] shrink-0">
              <div className="underline text-[#111111] font-medium" style={{ fontSize: '12.5px' }}>
                Untuk Pembayaran
              </div>
              <div className="italic" style={{ fontSize: '11px', color: '#b91c1c' }}>
                In payment of
              </div>
            </div>
            <div className="w-[18px] shrink-0 font-semibold text-center">:</div>

            {/* Itemized Table matching photo */}
            <div className="flex-1 min-w-0">
              <table className="w-full border-collapse" style={{ fontSize: '12.5px' }}>
                <tbody>
                  {groups.map((group, gIdx) => (
                    <FragmentGroup key={gIdx} group={group} isLast={gIdx === groups.length - 1} />
                  ))}

                  {/* GRAND TOTAL ROW */}
                  <tr
                    style={{
                      borderTop: '1.5px solid #111111',
                      borderBottom: '4px double #111111',
                    }}
                  >
                    <td colSpan={2} className="py-1.5 pl-6 font-bold tracking-wide" style={{ fontSize: '13px' }}>
                      GRAND TOTAL
                    </td>
                    <td className="py-1.5 text-right font-bold pr-2" style={{ fontSize: '13px' }}>
                      {totalQty}
                    </td>
                    <td colSpan={3} className="py-1.5 font-semibold text-left" style={{ fontSize: '12.5px' }}>
                      Pcs
                    </td>
                    <td className="py-1.5 text-center font-bold" style={{ fontSize: '13px' }}>
                      Rp
                    </td>
                    <td className="py-1.5 text-right font-bold pr-2 tabular-nums" style={{ fontSize: '13.5px' }}>
                      {formatNumberDot(grandTotal)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* BOTTOM FOOTER: AMOUNT BOX + NOTES + BCA | DATE + SIGNATURE */}
        <div className="mt-5 flex items-start justify-between gap-6">
          {/* Left Column */}
          <div className="w-[54%] space-y-2.5">
            {/* Highlighted Rp Total Box */}
            <div
              className="flex items-center justify-between px-3 py-1 font-bold"
              style={{
                width: '235px',
                backgroundColor: '#f6f3d0',
                fontSize: '15px',
                borderTop: '1px solid #d9d4a6',
                borderBottom: '1px solid #d9d4a6',
              }}
            >
              <span>Rp</span>
              <span className="tabular-nums">{formatNumberDot(grandTotal)}</span>
            </div>

            {/* Payment & Shipping Italic Notes */}
            <div className="space-y-0.5 italic pt-1" style={{ fontSize: '11.5px', color: '#111111' }}>
              {dpPayment && pelunasanPayment ? (
                <>
                  <p>
                    * Pembayaran DP = Rp. {formatNumberComma(dpPayment.amount)}.-{' '}
                    <span className="ml-2">{formatIndoDatePadded(dpPayment.verified_at || dpPayment.paid_at || dpPayment.created_at)}</span>
                  </p>
                  <p>
                    * Pelunasan = Rp. {formatNumberComma(pelunasanPayment.amount)}.-{' '}
                    <span className="ml-2">{formatIndoDatePadded(pelunasanPayment.verified_at || pelunasanPayment.paid_at || pelunasanPayment.created_at)} (Lunas)</span>
                  </p>
                </>
              ) : paidAmount > 0 && remainingAmount > 0 ? (
                <>
                  <p>
                    * Pembayaran DP = Rp. {formatNumberComma(paidAmount)}.-{' '}
                    <span className="ml-2">{formatIndoDatePadded(dpPayment?.verified_at || dpPayment?.paid_at || dpPayment?.created_at || order.updated_at)}</span>
                  </p>
                  <p>* Pelunasan = Rp. {formatNumberComma(remainingAmount)}.-</p>
                </>
              ) : paidAmount > 0 || order.payment_status === 'paid' || order.status === 'completed' ? (
                <p>
                  * Pembayaran Lunas = Rp. {formatNumberComma(paidAmount || totalWithShipping)}.-{' '}
                  <span className="ml-2">{formatIndoDatePadded(fullOrLatestPayment?.verified_at || fullOrLatestPayment?.paid_at || order.updated_at || order.created_at)}</span>
                </p>
              ) : (
                <>
                  <p>* Pembayaran DP (50%) = Rp. {formatNumberComma(estimatedDp)}.-</p>
                  <p>* Pelunasan = Rp. {formatNumberComma(Math.max(totalWithShipping - estimatedDp, 0))}.-</p>
                </>
              )}

              {shippingCost > 0 ? (
                <p style={{ color: '#c4161c' }}>
                  * Harga diatas belum termasuk ongkir (Rp. {formatNumberComma(shippingCost)}.-)
                </p>
              ) : (
                <p style={{ color: '#c4161c' }}>
                  * Pengiriman: Ambil di Toko (Ongkir Rp. 0.-)
                </p>
              )}
            </div>

            {/* BCA Bank Account Footer */}
            <div className="flex items-center gap-3 pt-2">
              <img
                src="/banks/bca.png"
                alt="BCA"
                className="h-7 w-auto object-contain shrink-0"
              />
              <div className="leading-snug" style={{ fontSize: '11.5px', color: '#111111' }}>
                <div>Nomor Rekening BCA</div>
                <div className="font-semibold tracking-wide">5222383498</div>
                <div>Ihsan Putra Ramadhan</div>
              </div>
            </div>
          </div>

          {/* Right Column: Bekasi Date & Signature */}
          <div className="w-[40%] flex flex-col items-end justify-between min-h-[175px] pt-1" style={{ fontSize: '12px' }}>
            <div className="text-right pr-2">
              Bekasi, {formatIndoDate(order.created_at)}
            </div>
            <div className="text-center pr-6 mt-4">
              <div>Hormat kami</div>
              <div className="h-16" />
              <div className="tracking-widest text-[#222222]">(.................................)</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (mode === 'modal') {
    if (typeof document === 'undefined') return null;

    return createPortal(
      <div
        className="fixed inset-0 z-[99999] bg-black/85 backdrop-blur-md overflow-y-auto overscroll-contain flex flex-col items-center justify-start p-2.5 sm:p-6 py-5 sm:py-8 animate-fade-in"
        onClick={(e) => {
          if (e.target === e.currentTarget && onClose) onClose();
        }}
      >
        <div className="relative w-full max-w-[870px] my-auto space-y-3 pb-8">
          {/* Modal Toolbar */}
          <div className="no-print bg-[#1a1222] border border-white/15 p-3.5 sm:p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center text-primary">
                <FileText size={18} />
              </div>
              <div>
                <h3
                  className="font-heading text-sm sm:text-base text-white tracking-wider"
                  style={{ fontFamily: "'Bebas Neue', 'Poppins', sans-serif" }}
                >
                  {language === 'en' ? 'OFFICIAL KWITANSI / RECEIPT' : 'KWITANSI RESMI PEMESANAN'}
                </h3>
                <p className="text-[10px] text-gray-400 font-semibold tracking-wide">
                  {kwitansiNumber} · {order.order_code}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadImage}
                disabled={downloading}
                className="btn-gradient-primary px-3.5 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 disabled:opacity-50 cursor-pointer min-h-[38px]"
              >
                {downloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                <span>{downloading ? (language === 'en' ? 'Saving...' : 'Menyimpan...') : (language === 'en' ? 'Download Kwitansi' : 'Unduh Kwitansi')}</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 border border-white/10 cursor-pointer min-h-[38px]"
              >
                <Printer size={14} className="text-primary" />
                <span>{language === 'en' ? 'Print / PDF' : 'Cetak / PDF'}</span>
              </button>

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/10 cursor-pointer"
                  title={language === 'en' ? 'Close' : 'Tutup'}
                >
                  <X size={17} />
                </button>
              )}
            </div>
          </div>

          {/* Printable White Kwitansi Sheet */}
          {kwitansiSheet}
        </div>
      </div>,
      document.body
    );
  }

  return kwitansiSheet;
}

function FragmentGroup({ group }) {
  return (
    <>
      <tr>
        <td colSpan={8} className="pt-1.5 pb-1 font-bold text-[#111111]" style={{ fontSize: '12.5px' }}>
          {group.title}
        </td>
      </tr>
      {group.rows.map((row, idx) => (
        <tr key={idx} style={{ borderBottom: '1px dotted #9ca3af' }}>
          <td className="py-1 pl-2 w-[24px] text-left">{idx + 1}</td>
          <td className="py-1 pr-3 text-left">{row.label}</td>
          <td className="py-1 pr-2 text-right tabular-nums w-[52px]">{row.qty}</td>
          <td className="py-1 px-1.5 text-center w-[20px]">x</td>
          <td className="py-1 pl-1 text-left w-[26px]">Rp</td>
          <td className="py-1 pr-3 text-right tabular-nums w-[80px]">{formatNumberDot(row.unitPrice)}</td>
          <td className="py-1 px-1.5 text-center w-[24px]">=</td>
          <td className="py-1 text-right pr-2 tabular-nums font-medium">
            <span className="inline-flex items-center justify-between w-full max-w-[115px]">
              <span>Rp</span>
              <span>{formatNumberDot(row.subtotal)}</span>
            </span>
          </td>
        </tr>
      ))}
      <tr style={{ borderTop: '1px solid #222222' }}>
        <td colSpan={2} className="py-1 pl-8 font-medium text-[#111111]" style={{ fontSize: '12px' }}>
          SUB TOTAL
        </td>
        <td className="py-1 pr-2 text-right font-medium tabular-nums" style={{ fontSize: '12.5px' }}>
          {group.groupQty}
        </td>
        <td colSpan={5} />
      </tr>
    </>
  );
}
