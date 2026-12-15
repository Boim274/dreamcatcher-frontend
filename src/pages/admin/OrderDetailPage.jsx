import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { adminService } from '../../services/adminService';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Ban,
  CreditCard,
  Wallet,
  Copy,
  Check,
  X,
  Sparkles,
  ZoomIn,
  ExternalLink,
  Image as ImageIcon,
  User,
  Mail,
  Phone,
  MapPin,
  Truck,
  FileText,
  Clock,
  Layers,
  ShoppingBag,
  RefreshCw,
  AlertTriangle,
  Receipt,
  Printer,
  Lock,
  Download,
  Loader2,
  Grid,
  MessageCircle,
} from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { formatRupiah } from '../../utils/formatRupiah';
import { getImageUrl } from '../../utils/getImageUrl';
import OptimizedImage from '../../components/ui/OptimizedImage';
import ErrorBoundary from '../../components/ui/ErrorBoundary';
import OrderReceipt from '../../components/common/OrderReceipt';
import OrderKwitansi from '../../components/common/OrderKwitansi';
import { canViewKwitansi } from '../../utils/orderReceiptHelper';

const statusConfig = {
  pending: { label: 'Pesanan Diterima', color: 'gray' },
  waiting_payment: { label: 'Menunggu Pembayaran', color: 'yellow' },
  waiting_verification: { label: 'Menunggu Verifikasi', color: 'yellow' },
  ready_to_process: { label: 'Siap Diproses', color: 'blue' },
  processing: { label: 'Sedang Diproses', color: 'purple' },
  ready_for_pickup: { label: 'Siap Diambil / Dikirim', color: 'purple' },
  completed: { label: 'Selesai', color: 'green' },
  cancelled: { label: 'Dibatalkan', color: 'red' },
  cancel_requested: { label: 'Menunggu Pembatalan', color: 'orange' },
};

const validTransitions = {
  pending: [],
  waiting_payment: [],
  waiting_verification: ['processing', 'ready_for_pickup'],
  ready_to_process: ['processing', 'ready_for_pickup'],
  processing: ['ready_for_pickup'],
  ready_for_pickup: ['completed'],
  cancel_requested: ['cancelled', 'waiting_payment'],
};

const transitionLabels = {
  'waiting_verification->processing': 'Verifikasi & Mulai Produksi',
  'waiting_verification->ready_for_pickup': 'Verifikasi & Siap Diambil/Dikirim',
  'ready_to_process->processing': 'Mulai Pengerjaan Sablon',
  'ready_to_process->ready_for_pickup': 'Langsung Siap Diambil/Dikirim',
  'processing->ready_for_pickup': 'Selesaikan Produksi (Siap Diambil/Dikirim)',
  'ready_for_pickup->completed': 'Konfirmasi Pesanan Selesai',
};

const getTransitionLabel = (fromStatus, toStatus, deliveryMethod) => {
  if (toStatus === 'ready_for_pickup') {
    const methodText =
      deliveryMethod === 'pickup'
        ? 'Siap Diambil'
        : deliveryMethod === 'delivery'
        ? 'Dikirim'
        : 'Siap Diambil / Dikirim';
    if (fromStatus === 'waiting_verification') return `Verifikasi & ${methodText}`;
    if (fromStatus === 'ready_to_process') return `Langsung ${methodText}`;
    if (fromStatus === 'processing') return `Selesaikan Produksi (${methodText})`;
    return methodText;
  }
  const key = `${fromStatus}->${toStatus}`;
  return transitionLabels[key] || statusConfig[toStatus]?.label || toStatus;
};

const paymentRowStatusBadge = {
  verified: 'completed',
  pending: 'waiting_payment',
  paid: 'paid',
  dp: 'dp',
  rejected: 'rejected',
};

function formatAreaLabel(area) {
  if (!area) return '';
  return String(area)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatWhatsappUrl(phone, orderCode, customerName) {
  if (!phone) return null;
  const digits = String(phone).replace(/[^0-9]/g, '');
  if (!digits) return null;
  const intl = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  const text = `Halo kak ${customerName || ''}, kami dari Dreamcatcher ingin mengonfirmasi pesanan #${orderCode}.`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

function parseOrderNotes(raw) {
  if (!raw) return [];
  return String(raw)
    .split(/\s*\|\|\s*|\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseCleanExtraSpecs(item) {
  if (!item?.variant_label) return [];
  const parts = String(item.variant_label)
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  return parts.filter((part) => {
    const lower = part.toLowerCase();
    if (item.shirt_model && lower.startsWith('model:')) return false;
    if (item.size && (lower.startsWith('size:') || lower.startsWith('ukuran:'))) return false;
    if (item.selected_color && lower.startsWith('warna:')) return false;
    return true;
  });
}

function DetailSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-6 w-48 bg-white/5 rounded-xl" />
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-56 bg-white/5 rounded-xl" />
          <div className="h-4 w-36 bg-white/5 rounded-xl" />
        </div>
        <div className="h-8 w-28 bg-white/5 rounded-full" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[...Array(2)].map((_, i) => (
          <div key={i} className="bg-[#180f1e]/90 border border-white/10 rounded-3xl p-6 space-y-4">
            <div className="h-6 w-44 bg-white/5 rounded-xl" />
            {[...Array(4)].map((_, j) => (
              <div key={j} className="h-14 w-full bg-white/5 rounded-2xl" />
            ))}
          </div>
        ))}
      </div>
      <div className="bg-[#180f1e]/90 border border-white/10 rounded-3xl p-6 h-40" />
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/admin/pesanan"
      className="inline-flex items-center gap-2 text-zinc-400 hover:text-primary transition-colors mb-6 text-xs font-bold uppercase tracking-wider no-underline"
    >
      <ArrowLeft size={16} />
      <span>Kembali ke Kelola Pesanan</span>
    </Link>
  );
}

function getHdDesignUrl(rawUrl) {
  if (!rawUrl) return '';
  const resolved = getImageUrl(rawUrl);
  // Strip any Cloudinary resize/compression transform segment so original HD asset is downloaded/viewed
  if (resolved.includes('res.cloudinary.com') && resolved.includes('/image/upload/')) {
    const parts = resolved.split('/image/upload/');
    if (parts.length === 2) {
      const rest = parts[1];
      const firstSlash = rest.indexOf('/');
      if (firstSlash > 0) {
        const firstSeg = rest.slice(0, firstSlash);
        if (!/^v\d+$/.test(firstSeg) && (firstSeg.includes(',') || /^(w_|h_|c_|q_|f_)/.test(firstSeg))) {
          return `${parts[0]}/image/upload/${rest.slice(firstSlash + 1)}`;
        }
      }
    }
  }
  return resolved;
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const { theme } = useThemeStore();
  const isLight = theme === 'light';
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [lightboxDims, setLightboxDims] = useState(null);
  const [lightboxChecker, setLightboxChecker] = useState(true);
  const [confirmStatus, setConfirmStatus] = useState({ show: false, status: null, label: '' });
  const [confirmCancelAction, setConfirmCancelAction] = useState({ show: false, action: null });
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showKwitansiModal, setShowKwitansiModal] = useState(false);
  const [downloadingDesignKey, setDownloadingDesignKey] = useState(null);
  const [activeViewMode, setActiveViewMode] = useState('table'); // 'table' | 'receipt' | 'kwitansi'

  useEffect(() => {
    const controller = new AbortController();
    fetchOrder(controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const fetchOrder = async (signal) => {
    setLoading(true);
    try {
      setError(false);
      const data = await adminService.getOrder(id, signal);
      setOrder(data);
    } catch (err) {
      if (err?.name !== 'CanceledError') {
        console.error('Failed to fetch order:', err);
        setError(true);
        toast.error('Gagal memuat detail pesanan.');
      }
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = (newStatus) => {
    const totalPaidVal = Number(order?.paid_amount || 0);
    const remainingVal = Math.max(
      Number(order?.remaining_amount ?? (Number(order?.total_price || 0) - totalPaidVal)),
      0
    );
    const hasDpOrPaidVal = totalPaidVal > 0 || ['dp', 'paid'].includes(order?.payment_status);
    const isFullyPaidVal = order?.payment_status === 'paid' && remainingVal <= 0;

    if (['ready_to_process', 'processing', 'ready_for_pickup', 'completed'].includes(newStatus) && !hasDpOrPaidVal) {
      toast.error('Pesanan belum dapat diproses sebelum pelanggan mengirimkan dan memverifikasi DP atau pembayaran.');
      return;
    }

    if (newStatus === 'completed' && !isFullyPaidVal) {
      toast.error('Pesanan belum dapat diselesaikan sebelum pelanggan melunasi sisa pembayaran.');
      return;
    }

    const label = getTransitionLabel(order?.status, newStatus, order?.delivery_method);
    setConfirmStatus({ show: true, status: newStatus, label });
  };

  const handleConfirmStatus = async () => {
    const newStatus = confirmStatus.status;
    const label = confirmStatus.label;
    setUpdating(true);
    try {
      await adminService.updateOrderStatus(id, newStatus);
      toast.success(`Status pesanan diubah menjadi "${label}"`);
      setConfirmStatus({ show: false, status: null, label: '' });
      await fetchOrder();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal memperbarui status');
    } finally {
      setUpdating(false);
    }
  };

  const handleApproveCancel = async () => {
    setUpdating(true);
    try {
      await adminService.updateOrderStatus(id, 'cancelled', 'Pembatalan disetujui oleh admin studio');
      toast.success('Permintaan pembatalan pesanan disetujui.');
      setConfirmCancelAction({ show: false, action: null });
      await fetchOrder();
    } catch (error) {
      toast.error('Gagal memproses pembatalan');
    } finally {
      setUpdating(false);
    }
  };

  const handleRejectCancel = async () => {
    setUpdating(true);
    try {
      await adminService.updateOrderStatus(id, 'waiting_payment', 'Pembatalan ditolak oleh admin studio');
      toast.success('Permintaan pembatalan ditolak, pesanan kembali ke status menunggu pembayaran.');
      setConfirmCancelAction({ show: false, action: null });
      await fetchOrder();
    } catch (error) {
      toast.error('Gagal memproses penolakan');
    } finally {
      setUpdating(false);
    }
  };

  const copyOrderCode = async () => {
    try {
      await navigator.clipboard.writeText(order.order_code);
      setCopied(true);
      toast.success('Kode pesanan berhasil disalin!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  const openLightbox = (url, meta = {}) => {
    const hdUrl = getHdDesignUrl(url);
    if (!hdUrl) return;
    setLightboxDims(null);
    setLightboxImage({
      url: hdUrl,
      title: meta.title || 'Pratinjau Gambar HD',
      filename: meta.filename || `Desain-${order?.order_code || 'Dreamcatcher'}`,
      isDesign: Boolean(meta.isDesign),
    });
  };

  const handleDownloadDesignHd = async (rawUrl, filenameBase, key) => {
    const hdUrl = getHdDesignUrl(rawUrl);
    if (!hdUrl) return;
    setDownloadingDesignKey(key || hdUrl);
    const cleanBase = String(filenameBase || `Desain-${order?.order_code || 'HD'}`)
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');

    try {
      const response = await fetch(hdUrl, { mode: 'cors' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const mime = (blob.type || '').toLowerCase();
      let ext = 'png';
      if (mime.includes('jpeg') || mime.includes('jpg')) ext = 'jpg';
      else if (mime.includes('webp')) ext = 'webp';
      else if (mime.includes('svg')) ext = 'svg';
      else {
        const urlMatch = hdUrl.split('?')[0].match(/\.(png|jpe?g|webp|svg)$/i);
        if (urlMatch) ext = urlMatch[1].toLowerCase().replace('jpeg', 'jpg');
      }

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `${cleanBase}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      toast.success('File desain HD berhasil diunduh!');
    } catch {
      // Fallback: Cloudinary fl_attachment or direct anchor download
      let fallbackUrl = hdUrl;
      if (hdUrl.includes('res.cloudinary.com') && hdUrl.includes('/image/upload/')) {
        fallbackUrl = hdUrl.replace('/image/upload/', `/image/upload/fl_attachment:${cleanBase}/`);
      }
      const link = document.createElement('a');
      link.href = fallbackUrl;
      link.download = `${cleanBase}.png`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.info('Mengunduh file desain HD...');
    } finally {
      setDownloadingDesignKey(null);
    }
  };

  if (loading) {
    return (
      <ErrorBoundary>
        <DetailSkeleton />
      </ErrorBoundary>
    );
  }

  if (error || !order) {
    return (
      <ErrorBoundary>
        <div>
          <BackLink />
          <div className="bg-[#180f1e]/90 border border-white/10 rounded-3xl py-16 text-center shadow-2xl backdrop-blur-xl">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-3">
              <AlertTriangle size={28} />
            </div>
            <p className="text-white font-bold text-base">Pesanan Tidak Ditemukan</p>
            <p className="text-zinc-400 text-xs mt-1">Periksa koneksi Anda atau pastikan ID pesanan valid.</p>
            <div className="flex items-center justify-center gap-3 mt-5">
              <button
                onClick={() => fetchOrder()}
                className="btn-gradient-primary px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider"
              >
                Coba Lagi
              </button>
              <Link
                to="/admin/pesanan"
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-bold uppercase tracking-wider no-underline"
              >
                Kembali
              </Link>
            </div>
          </div>
        </div>
      </ErrorBoundary>
    );
  }

  const availableTransitions = validTransitions[order.status] || [];
  const totalPaid = Number(order.paid_amount || 0);
  const remainingAmount = Math.max(
    Number(order.remaining_amount ?? (Number(order.total_price || 0) - totalPaid)),
    0
  );
  const hasDpOrPaid = totalPaid > 0 || ['dp', 'paid'].includes(order.payment_status);
  const isFullyPaid = order.payment_status === 'paid' && remainingAmount <= 0;
  const hasPendingPaymentProof =
    order.payment_status === 'waiting_verification' ||
    order.payments?.some((p) => p.payment_status === 'pending');

  const waUrl = formatWhatsappUrl(order.phone, order.order_code, order.customer_name);
  const parsedNotes = parseOrderNotes(order.notes || order.description);
  const workflowSteps = [
    { key: 'pending', label: 'Diterima' },
    { key: 'waiting_payment', label: 'Pembayaran' },
    { key: 'waiting_verification', label: 'Verifikasi' },
    { key: 'processing', label: 'Diproses' },
    {
      key: 'ready_for_pickup',
      label: order.delivery_method === 'pickup' ? 'Siap Diambil' : order.delivery_method === 'delivery' ? 'Dikirim' : 'Siap Ambil/Kirim',
    },
    { key: 'completed', label: 'Selesai' },
  ];
  const currentStepIdx = workflowSteps.findIndex((s) => s.key === order.status);

  return (
    <ErrorBoundary>
      <div className="space-y-5">
        <BackLink />

        {/* Top Header Banner */}
        <div className="bg-[#180f1e]/90 backdrop-blur-2xl border border-white/10 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
              <Clock size={13} className="text-primary" />
              <span>Dibuat: {new Date(order.created_at).toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-heading text-xl sm:text-2xl text-white tracking-[1px]">
                Detail Pesanan
              </h1>
              <div className="flex items-center gap-1.5 bg-black/40 px-3 py-1 rounded-xl border border-white/10">
                <span className="font-mono font-bold text-primary text-sm sm:text-base">
                  #{order.order_code}
                </span>
                <button
                  type="button"
                  onClick={copyOrderCode}
                  className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                  title="Salin Kode Pesanan"
                >
                  {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                </button>
              </div>
              <StatusBadge status={order.status} deliveryMethod={order.delivery_method} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowReceiptModal(true)}
              className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-primary to-[#ff60a8] hover:brightness-110 active:scale-95 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-primary/30 transition-all cursor-pointer border-none whitespace-nowrap"
              title="Lihat & Cetak Struk Belanja"
            >
              <Receipt size={15} />
              <span>Lihat Struk</span>
            </button>
            <button
              type="button"
              onClick={() => setShowKwitansiModal(true)}
              className={`px-4 py-2.5 rounded-2xl active:scale-95 text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                canViewKwitansi(order)
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 shadow-lg shadow-emerald-950/20'
                  : 'bg-white/5 hover:bg-white/10 border border-white/15 text-zinc-200'
              }`}
              title={canViewKwitansi(order) ? 'Lihat & Unduh Kwitansi Resmi (Lunas)' : 'Preview Kwitansi Pesanan'}
            >
              <FileText size={15} />
              <span>Lihat Kwitansi</span>
            </button>
            <button
              onClick={() => fetchOrder()}
              className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white transition-all cursor-pointer"
              title="Refresh Data"
            >
              <RefreshCw size={15} className={updating ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Update Status & Workflow Section (Prioritized at top for easy management) */}
        <div className="bg-[#180f1e]/90 backdrop-blur-xl border border-white/10 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Layers size={18} className="text-primary" />
              <h2 className="font-heading text-lg sm:text-xl text-white tracking-wide">
                Manajemen Alur Status Pesanan
              </h2>
            </div>
            {!['cancelled', 'cancel_requested'].includes(order.status) && (
              <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5">
                {workflowSteps.map((st, idx) => {
                  const isDone = currentStepIdx > idx;
                  const isCurrent = currentStepIdx === idx || (order.status === 'ready_to_process' && st.key === 'waiting_verification');
                  return (
                    <div key={st.key} className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap border ${
                          isCurrent
                            ? 'bg-primary text-white border-primary shadow-sm'
                            : isDone
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : isLight
                            ? 'bg-slate-100 text-slate-400 border-slate-200'
                            : 'bg-white/5 text-zinc-500 border-white/10'
                        }`}
                      >
                        {isDone ? '✓ ' : `${idx + 1}. `}{st.label}
                      </span>
                      {idx < workflowSteps.length - 1 && (
                        <span className={`w-3 h-px ${isDone ? 'bg-emerald-400' : isLight ? 'bg-slate-200' : 'bg-white/15'}`} />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cancellation Request Alert Box */}
          {order.status === 'cancel_requested' && (
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl space-y-3">
              <div className="flex items-center gap-2.5">
                <Ban className="w-5 h-5 text-amber-400 animate-pulse" />
                <p className="text-amber-300 font-bold text-sm">Permintaan Pembatalan dari Pelanggan</p>
              </div>
              <p className="text-amber-200/80 text-xs leading-relaxed">
                Pelanggan mengajukan permohonan pembatalan pesanan ini. Silakan konfirmasi tindakan berikut:
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  onClick={() => setConfirmCancelAction({ show: true, action: 'approve' })}
                  disabled={updating}
                  className="px-4 py-2.5 bg-rose-500 hover:bg-rose-600 active:scale-95 text-white font-bold rounded-xl transition-all text-xs flex items-center gap-2 shadow-lg shadow-rose-950/40 cursor-pointer border-none"
                >
                  <XCircle size={15} />
                  <span>Setujui Pembatalan (Cancel)</span>
                </button>
                <button
                  onClick={() => setConfirmCancelAction({ show: true, action: 'reject' })}
                  disabled={updating}
                  className="px-4 py-2.5 bg-gradient-to-r from-primary to-[#ff60a8] hover:brightness-110 active:scale-95 text-white font-bold rounded-xl transition-all text-xs flex items-center gap-2 shadow-lg shadow-primary/30 cursor-pointer border-none"
                >
                  <CheckCircle2 size={15} />
                  <span>Tolak Pembatalan & Lanjutkan</span>
                </button>
              </div>
            </div>
          )}

          {/* Payment Requirement Lock Notice */}
          {!hasDpOrPaid && !['completed', 'cancelled', 'cancel_requested'].includes(order.status) && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                  <Lock size={17} />
                </div>
                <div className="space-y-1">
                  <p className="text-amber-300 font-bold text-sm">
                    {hasPendingPaymentProof
                      ? 'Menunggu Verifikasi Pembayaran DP / Lunas'
                      : 'Pesanan Belum Dapat Diproses'}
                  </p>
                  <p className="text-amber-200/80 text-xs leading-relaxed">
                    {hasPendingPaymentProof
                      ? 'Pelanggan sudah mengunggah bukti pembayaran. Silakan verifikasi DP atau pembayaran lunas di menu Verifikasi Pembayaran sebelum memproses pesanan.'
                      : 'Admin belum dapat memproses pesanan sebelum pelanggan mengirimkan dan memverifikasi pembayaran DP atau lunas.'}
                  </p>
                </div>
              </div>
              {hasPendingPaymentProof && (
                <Link
                  to="/admin/pembayaran"
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap no-underline inline-flex items-center gap-1.5 shadow-lg shrink-0"
                >
                  <span>Verifikasi Pembayaran</span>
                  <ExternalLink size={14} />
                </Link>
              )}
            </div>
          )}

          {hasDpOrPaid && order.status === 'ready_for_pickup' && !isFullyPaid && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0 mt-0.5">
                  <Lock size={17} />
                </div>
                <div className="space-y-1">
                  <p className="text-rose-300 font-bold text-sm">
                    {hasPendingPaymentProof
                      ? 'Menunggu Verifikasi Pelunasan'
                      : 'Pelunasan Diperlukan Sebelum Selesai'}
                  </p>
                  <p className="text-rose-200/80 text-xs leading-relaxed">
                    {hasPendingPaymentProof
                      ? 'Pelanggan telah mengunggah bukti pelunasan. Verifikasi pelunasan terlebih dahulu sebelum menyelesaikan pesanan.'
                      : `Pesanan masih memiliki sisa tagihan ${formatRupiah(remainingAmount)}. Pelanggan harus melunasi pembayarannya sebelum pesanan dapat diselesaikan.`}
                  </p>
                </div>
              </div>
              {hasPendingPaymentProof && (
                <Link
                  to="/admin/pembayaran"
                  className="px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs whitespace-nowrap no-underline inline-flex items-center gap-1.5 shadow-lg shrink-0"
                >
                  <span>Verifikasi Pelunasan</span>
                  <ExternalLink size={14} />
                </Link>
              )}
            </div>
          )}

          {/* Step Actions */}
          {(availableTransitions.length > 0 || ['completed', 'cancelled'].includes(order.status)) && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {availableTransitions.map((status) => {
                const label = getTransitionLabel(order.status, status, order.delivery_method);
                const requiresDp = ['ready_to_process', 'processing', 'ready_for_pickup', 'completed'].includes(status);
                const requiresPaid = status === 'completed';
                const isLockedByPayment = (requiresDp && !hasDpOrPaid) || (requiresPaid && !isFullyPaid);

                return (
                  <button
                    key={status}
                    onClick={() => updateStatus(status)}
                    disabled={updating || isLockedByPayment}
                    title={
                      isLockedByPayment
                        ? requiresPaid && hasDpOrPaid
                          ? 'Menunggu pelunasan pembayaran pelanggan'
                          : 'Menunggu pembayaran DP atau lunas diverifikasi'
                        : label
                    }
                    className={`px-5 py-3 rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all ${
                      isLockedByPayment
                        ? 'bg-white/5 text-zinc-400 border border-white/10 cursor-not-allowed opacity-75'
                        : 'border-none bg-gradient-to-r from-primary to-[#ff60a8] hover:brightness-110 active:scale-95 text-white shadow-lg shadow-primary/30 cursor-pointer disabled:opacity-50'
                    }`}
                  >
                    {isLockedByPayment ? <Lock size={15} /> : <CheckCircle2 size={16} />}
                    <span>{label}</span>
                  </button>
                );
              })}

              {availableTransitions.length === 0 && ['completed', 'cancelled'].includes(order.status) && (
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold py-1">
                  <CheckCircle2 size={15} />
                  <span>
                    Pesanan telah mencapai status akhir ({statusConfig[order.status]?.label || order.status}).
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2-Column Info: Customer & Payment */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          {/* Card 1: Informasi Customer & Pengiriman */}
          <div className="bg-[#180f1e]/90 backdrop-blur-xl border border-white/10 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 border-b border-white/10 pb-3">
              <User size={18} className="text-primary" />
              <h2 className="font-heading text-lg sm:text-xl text-white tracking-wide">
                Informasi Pemesan & Pengiriman
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-black/40 border border-white/5">
                <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary shrink-0">
                  <User size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-zinc-400 text-[10px] uppercase font-bold tracking-wider">Nama Pemesan</p>
                  <p className="font-bold text-white text-sm truncate mt-0.5">{order.customer_name}</p>
                </div>
              </div>

              <div className="flex items-start justify-between gap-2 p-3.5 rounded-2xl bg-black/40 border border-white/5">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary shrink-0">
                    <Phone size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-zinc-400 text-[10px] uppercase font-bold tracking-wider">No. WhatsApp</p>
                    <p className="font-bold text-white text-sm truncate mt-0.5">{order.phone || '-'}</p>
                  </div>
                </div>
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold no-underline shrink-0 transition-colors"
                    title="Hubungi customer via WhatsApp"
                  >
                    <MessageCircle size={12} />
                    <span>Chat</span>
                  </a>
                )}
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-black/40 border border-white/5">
                <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary shrink-0">
                  <Mail size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-zinc-400 text-[10px] uppercase font-bold tracking-wider">Email Customer</p>
                  <p className="font-bold text-white text-xs sm:text-sm truncate mt-0.5">{order.customer_email || '-'}</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-black/40 border border-white/5">
                <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary shrink-0">
                  {order.delivery_method === 'pickup' ? <MapPin size={16} /> : <Truck size={16} />}
                </div>
                <div className="min-w-0">
                  <p className="text-zinc-400 text-[10px] uppercase font-bold tracking-wider">Metode Pengiriman</p>
                  <p className="font-bold text-white text-xs sm:text-sm mt-0.5">
                    {order.delivery_method === 'pickup' ? 'Ambil Sendiri di Toko' : 'Pengiriman Kurir ke Alamat'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-black/40 border border-white/5 sm:col-span-2">
                <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary shrink-0">
                  <MapPin size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-zinc-400 text-[10px] uppercase font-bold tracking-wider">
                    {order.delivery_method === 'pickup' ? 'Lokasi Pengambilan' : 'Alamat Pengiriman'}
                  </p>
                  <p className="text-zinc-200 text-xs leading-relaxed mt-0.5 whitespace-pre-wrap">
                    {order.delivery_method === 'pickup' && (!order.address || order.address.trim().toLowerCase() === 'oke')
                      ? 'Diambil langsung di Studio Dreamcatcher'
                      : order.address || '-'}
                  </p>
                </div>
              </div>

              {parsedNotes.length > 0 && (
                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-black/40 border border-white/5 sm:col-span-2">
                  <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary shrink-0">
                    <FileText size={16} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-zinc-400 text-[10px] uppercase font-bold tracking-wider">Catatan Pesanan</p>
                    <div className="space-y-1.5">
                      {parsedNotes.map((line, i) => (
                        <div
                          key={i}
                          className={`text-xs leading-relaxed px-2.5 py-1.5 rounded-lg border ${
                            isLight ? 'bg-white border-slate-200 text-slate-700' : 'bg-white/[0.03] border-white/5 text-zinc-200'
                          }`}
                        >
                          {line}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Card 2: Informasi Pembayaran & Tagihan */}
          <div className="bg-[#180f1e]/90 backdrop-blur-xl border border-white/10 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                <CreditCard size={18} className="text-primary" />
                <h2 className="font-heading text-lg sm:text-xl text-white tracking-wide">
                  Informasi Pembayaran
                </h2>
              </div>

              <div className="flex items-center justify-between p-3.5 bg-black/40 border border-white/5 rounded-2xl">
                <div className="flex items-center gap-2.5">
                  <CreditCard className="w-5 h-5 text-primary" />
                  <span className="text-zinc-400 text-xs font-semibold">Status Pembayaran</span>
                </div>
                <StatusBadge
                  status={
                    order.payment_status === 'pending' || !order.payment_status
                      ? 'waiting_payment'
                      : order.payment_status
                  }
                />
              </div>

              <div className="flex items-center justify-between p-3.5 bg-black/40 border border-white/5 rounded-2xl">
                <div className="flex items-center gap-2.5">
                  <Wallet className="w-5 h-5 text-primary" />
                  <span className="text-zinc-400 text-xs font-semibold">Total Nilai Tagihan</span>
                </div>
                <span className="font-bold text-xl text-white font-mono whitespace-nowrap">
                  {formatRupiah(order.total_price)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl">
                  <span className="text-emerald-300 text-[11px] font-semibold block">Sudah Terbayar / Terverifikasi</span>
                  <span className="font-bold text-lg text-emerald-400 font-mono mt-0.5 block">
                    {formatRupiah(totalPaid)}
                  </span>
                </div>

                <div
                  className={`p-3.5 rounded-2xl border ${
                    remainingAmount > 0
                      ? 'bg-amber-500/10 border-amber-500/20'
                      : 'bg-emerald-500/10 border-emerald-500/20'
                  }`}
                >
                  <span className={`text-[11px] font-semibold block ${remainingAmount > 0 ? 'text-amber-300' : 'text-emerald-300'}`}>
                    Sisa Tagihan (Pelunasan)
                  </span>
                  <span className={`font-bold text-lg font-mono mt-0.5 block ${remainingAmount > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {remainingAmount > 0 ? formatRupiah(remainingAmount) : 'Rp 0 (Lunas)'}
                  </span>
                </div>
              </div>

              {order.payments?.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-black/40 border border-white/5 space-y-2">
                  <p className="text-zinc-400 text-[10px] uppercase font-bold tracking-wider">Ringkasan Transaksi</p>
                  <div className="space-y-1.5">
                    {order.payments.map((p, idx) => (
                      <div key={p.id || idx} className="flex items-center justify-between text-xs gap-2">
                        <span className="text-zinc-300 font-medium">
                          {idx + 1}. {p.payment_type === 'dp' ? 'DP (Uang Muka)' : p.payment_type === 'pelunasan' ? 'Pelunasan' : 'Bayar Lunas'}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold text-white">{formatRupiah(p.amount)}</span>
                          <StatusBadge status={paymentRowStatusBadge[p.payment_status] || 'cancelled'} showDot={false} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Link to payment verification */}
            <div className="pt-3 border-t border-white/10">
              <Link
                to="/admin/pembayaran"
                className="flex items-center justify-between p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-bold transition-all no-underline group"
              >
                <span>Buka Menu Verifikasi Pembayaran</span>
                <ExternalLink size={14} className="group-hover:translate-x-0.5 text-primary transition-transform" />
              </Link>
            </div>
          </div>
        </div>

        {/* Order Items Table & Design Previews */}
        <div className="bg-[#180f1e]/90 backdrop-blur-xl border border-white/10 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5">
          <div className="flex flex-wrap items-center justify-between border-b border-white/10 pb-3 gap-3">
            <div className="flex items-center gap-2">
              <ShoppingBag size={18} className="text-primary" />
              <h2 className="font-heading text-lg sm:text-xl text-white tracking-wide">
                Rincian Item & Desain Sablon
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center p-1 rounded-xl bg-black/40 border border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveViewMode('table')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    activeViewMode === 'table' ? 'bg-primary text-white shadow' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Tabel Item
                </button>
                <button
                  type="button"
                  onClick={() => setActiveViewMode('receipt')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeViewMode === 'receipt' ? 'bg-primary text-white shadow' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Receipt size={13} />
                  <span>Struk Belanja</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveViewMode('kwitansi')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeViewMode === 'kwitansi' ? 'bg-emerald-500 text-white shadow' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <FileText size={13} />
                  <span>Kwitansi</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => activeViewMode === 'kwitansi' ? setShowKwitansiModal(true) : setShowReceiptModal(true)}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                title={activeViewMode === 'kwitansi' ? 'Buka Kwitansi Lengkap & Unduh' : 'Buka Struk Lengkap & Cetak'}
              >
                <Printer size={13} className="text-primary" />
                <span className="hidden sm:inline">{activeViewMode === 'kwitansi' ? 'Cetak Kwitansi' : 'Cetak Struk'}</span>
              </button>
            </div>
          </div>

          {activeViewMode === 'receipt' ? (
            <div className="py-2">
              <OrderReceipt order={order} mode="card" showActions={true} />
            </div>
          ) : activeViewMode === 'kwitansi' ? (
            <div className="py-2 space-y-3">
              {!canViewKwitansi(order) && (
                <div className="px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs font-medium">
                  Catatan Admin: Pembayaran pesanan ini belum berstatus Lunas (pelanggan belum dapat melihat kwitansi sebelum lunas). Berikut adalah pratinjau kwitansi admin.
                </div>
              )}
              <OrderKwitansi order={order} mode="card" showActions={true} />
            </div>
          ) : (
            <>
              {/* Mobile Card List (< lg) */}
              <div className="lg:hidden space-y-3">
                {order.items?.map((item, idx) => {
                  const isSablon = Boolean(item.service_id || item.sablon_type || item.design_type || item.design_id);
                  const fallbackOrderImg = order.items?.find((i) => i.design?.image_url)?.design?.image_url;
                  const fallbackOrderThumb = order.items?.find((i) => i.design?.thumbnail_url)?.design?.thumbnail_url;
                  const rawOriginal = item.design?.image_url || item.product?.images?.[0]?.image_url || (isSablon ? fallbackOrderImg : null);
                  const fullImg = rawOriginal ? getHdDesignUrl(rawOriginal) : null;
                  const thumbImg = item.design?.thumbnail_url || item.product?.images?.[0]?.thumbnail_url || (isSablon ? fallbackOrderThumb : null) || fullImg;
                  const isAiDesign = item.design_type === 'ai_generated' || item.design?.design_type === 'ai_generated';
                  const designMeta = {
                    title: `${item.product_name || 'Desain'}${item.print_area ? ` — ${item.print_area}` : ''}`,
                    filename: `Desain-HD-${order.order_code}-${item.print_area || item.product_name || `Item${idx + 1}`}`,
                    isDesign: Boolean(item.design?.image_url || isSablon),
                  };
                  const dlKey = `m-${item.id || idx}`;

                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2 border-b border-white/5 pb-2.5">
                        <div className="min-w-0">
                          <span className="text-[10px] text-zinc-400 uppercase tracking-wider block font-semibold">
                            {item.service?.name || (item.product_id ? 'Produk Pakaian' : 'Layanan Sablon')}
                          </span>
                          <p className="font-bold text-white text-sm mt-0.5 truncate">{item.product_name}</p>
                        </div>
                        {isSablon && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-lg shrink-0 font-semibold">
                            {isAiDesign ? <Sparkles size={11} className="text-amber-400" /> : <ImageIcon size={11} className="text-blue-400" />}
                            <span>{isAiDesign ? 'Desain AI' : 'Desain Upload'}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-start gap-3">
                        {fullImg ? (
                          <div className="relative group/img shrink-0 w-16 h-16 rounded-xl overflow-hidden bg-black/50 border border-white/10 shadow-md">
                            <OptimizedImage
                              src={fullImg}
                              thumbnailSrc={thumbImg}
                              variant="thumbnail"
                              alt={item.product_name || 'Desain'}
                              containerClassName="w-full h-full cursor-pointer"
                              className="w-full h-full object-contain"
                              onClick={() => openLightbox(fullImg, designMeta)}
                            />
                            <button
                              type="button"
                              onClick={() => openLightbox(fullImg, designMeta)}
                              className="absolute inset-0 bg-black/60 opacity-0 active:opacity-100 flex items-center justify-center text-white"
                            >
                              <ZoomIn size={14} />
                            </button>
                          </div>
                        ) : isSablon ? (
                          <div className="w-16 h-16 rounded-xl bg-black/50 border border-white/10 flex flex-col items-center justify-center shrink-0 text-zinc-500">
                            <ImageIcon size={18} className="text-zinc-600 mb-0.5" />
                            <span className="text-[9px]">No File</span>
                          </div>
                        ) : null}

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex flex-wrap gap-1.5 text-[10px]">
                            {item.shirt_model && (
                              <span className="px-2 py-0.5 rounded-md bg-purple-500/15 border border-purple-500/25 text-purple-300 font-bold">
                                {item.shirt_model}
                              </span>
                            )}
                            {(item.variant_label || item.size) && (
                              <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-zinc-200">
                                Size: {item.size || item.variant_label}
                              </span>
                            )}
                            {item.selected_color && (
                              <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-zinc-200">
                                {item.selected_color}
                              </span>
                            )}
                            {item.sablon_type && (
                              <span className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-primary font-bold">
                                {item.sablon_type}
                              </span>
                            )}
                            {item.print_area && (
                              <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-zinc-300">
                                {formatAreaLabel(item.print_area)}
                              </span>
                            )}
                          </div>

                          {fullImg && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => openLightbox(fullImg, designMeta)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-zinc-200 font-semibold cursor-pointer"
                              >
                                <ZoomIn size={12} className="text-primary" /> Lihat HD
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadDesignHd(fullImg, designMeta.filename, dlKey)}
                                disabled={downloadingDesignKey === dlKey}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] text-emerald-300 font-bold cursor-pointer disabled:opacity-60"
                              >
                                {downloadingDesignKey === dlKey ? (
                                  <Loader2 size={12} className="animate-spin" />
                                ) : (
                                  <Download size={12} />
                                )}
                                <span>Download HD</span>
                              </button>
                              <a
                                href={fullImg}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] text-zinc-400 hover:text-white inline-flex items-center gap-1 font-semibold no-underline"
                              >
                                <ExternalLink size={12} /> Tab Baru
                              </a>
                            </div>
                          )}
                        </div>
                      </div>

                      {item.design?.prompt && (
                        <p className="text-zinc-400 text-xs italic bg-black/50 p-2 rounded-xl border border-white/5 leading-relaxed">
                          &ldquo;{item.design.prompt}&rdquo;
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs">
                        <span className="text-zinc-400 font-medium">
                          {item.quantity} pcs × {formatRupiah(item.unit_price)}
                        </span>
                        <span className="font-mono font-bold text-white text-sm">
                          {formatRupiah(item.subtotal)}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {/* Mobile Financial Summary Card */}
                <div className="p-4 rounded-2xl bg-black/60 border border-white/15 space-y-2 mt-3">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Subtotal Item</span>
                    <span className="font-mono text-zinc-200">{formatRupiah(order.subtotal)}</span>
                  </div>
                  {order.shipping_cost > 0 && (
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>Biaya Pengiriman</span>
                      <span className="font-mono text-zinc-200">{formatRupiah(order.shipping_cost)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <span className="text-xs uppercase font-heading font-bold text-white">Grand Total Tagihan</span>
                    <span className="font-mono font-bold text-primary text-base">{formatRupiah(order.total_price)}</span>
                  </div>
                </div>
              </div>

              {/* Desktop Table (>= lg) */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-black/50 border-b border-white/10 text-[11px] font-bold text-zinc-400 uppercase tracking-wider font-heading">
                    <tr>
                      <th className="px-4 py-3.5 whitespace-nowrap">Layanan</th>
                      <th className="px-4 py-3.5 min-w-[290px]">Pratinjau Desain &amp; Nama Item</th>
                      <th className="px-4 py-3.5 min-w-[230px]">Spesifikasi Sablon</th>
                      <th className="px-4 py-3.5 text-right whitespace-nowrap">Qty</th>
                      <th className="px-4 py-3.5 text-right whitespace-nowrap">Harga Satuan</th>
                      <th className="px-4 py-3.5 text-right whitespace-nowrap">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-sm">
                    {order.items?.map((item, idx) => {
                      const isSablon = Boolean(item.service_id || item.sablon_type || item.design_type || item.design_id);
                      const fallbackOrderImg = order.items?.find((i) => i.design?.image_url)?.design?.image_url;
                      const fallbackOrderThumb = order.items?.find((i) => i.design?.thumbnail_url)?.design?.thumbnail_url;
                      const rawOriginal = item.design?.image_url || item.product?.images?.[0]?.image_url || (isSablon ? fallbackOrderImg : null);
                      const fullImg = rawOriginal ? getHdDesignUrl(rawOriginal) : null;
                      const thumbImg = item.design?.thumbnail_url || item.product?.images?.[0]?.thumbnail_url || (isSablon ? fallbackOrderThumb : null) || fullImg;
                      const isAiDesign = item.design_type === 'ai_generated' || item.design?.design_type === 'ai_generated';
                      const designMeta = {
                        title: `${item.product_name || 'Desain'}${item.print_area ? ` — ${formatAreaLabel(item.print_area)}` : ''}`,
                        filename: `Desain-HD-${order.order_code}-${item.print_area || item.product_name || `Item${idx + 1}`}`,
                        isDesign: Boolean(item.design?.image_url || isSablon),
                      };
                      const extraSpecs = parseCleanExtraSpecs(item);
                      const dlKey = `d-${item.id || idx}`;

                      return (
                        <tr key={item.id} className="hover:bg-white/[0.03] transition-colors">
                          <td className="px-4 py-4 align-top whitespace-nowrap">
                            <div className="flex flex-col gap-1.5">
                              <span className="font-bold text-white text-xs">
                                {item.service?.name || (item.product_id ? 'Produk Pakaian' : 'Layanan Sablon')}
                              </span>
                              {isSablon && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-lg w-fit font-semibold whitespace-nowrap">
                                  {isAiDesign ? <Sparkles size={11} className="text-amber-400" /> : <ImageIcon size={11} className="text-blue-400" />}
                                  <span>{isAiDesign ? 'Desain AI' : 'Desain Upload'}</span>
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-4 align-top">
                            <div className="flex items-start gap-3.5">
                              {fullImg ? (
                                <div className={`relative group/img shrink-0 w-20 h-20 rounded-2xl overflow-hidden border hover:border-primary transition-all shadow-sm p-1 ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-black/40 border-white/15'}`}>
                                  <OptimizedImage
                                    src={fullImg}
                                    thumbnailSrc={thumbImg}
                                    variant="thumbnail"
                                    alt={item.product_name || 'Desain'}
                                    containerClassName="w-full h-full cursor-pointer"
                                    className="w-full h-full object-contain"
                                    onClick={() => openLightbox(fullImg, designMeta)}
                                    title="Klik untuk melihat desain HD"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => openLightbox(fullImg, designMeta)}
                                    className="absolute inset-0 bg-black/60 opacity-0 group-hover/img:opacity-100 rounded-2xl flex items-center justify-center text-white transition-opacity cursor-pointer z-10"
                                    title="Lihat desain HD"
                                  >
                                    <ZoomIn size={17} />
                                  </button>
                                </div>
                              ) : isSablon ? (
                                <div className="w-20 h-20 rounded-2xl bg-black/40 border border-white/10 flex flex-col items-center justify-center shrink-0 text-zinc-500">
                                  <ImageIcon size={20} className="text-zinc-600 mb-0.5" />
                                  <span className="text-[9px]">No File</span>
                                </div>
                              ) : null}

                              <div className="min-w-0 flex-1 space-y-1.5">
                                <p className="font-bold text-white text-sm leading-snug">{item.product_name}</p>
                                {item.design?.prompt && (
                                  <p className="text-zinc-400 text-xs italic bg-black/40 p-2 rounded-xl border border-white/5 leading-relaxed">
                                    &ldquo;{item.design.prompt}&rdquo;
                                  </p>
                                )}
                                {fullImg && (
                                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                    <button
                                      type="button"
                                      onClick={() => openLightbox(fullImg, designMeta)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-zinc-200 font-semibold cursor-pointer transition-colors whitespace-nowrap"
                                    >
                                      <ZoomIn size={12} className="text-primary" /> Lihat HD
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadDesignHd(fullImg, designMeta.filename, dlKey)}
                                      disabled={downloadingDesignKey === dlKey}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] text-emerald-300 font-bold cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
                                      title="Download file desain resolusi asli HD untuk sablon"
                                    >
                                      {downloadingDesignKey === dlKey ? (
                                        <Loader2 size={12} className="animate-spin" />
                                      ) : (
                                        <Download size={12} />
                                      )}
                                      <span>Download HD</span>
                                    </button>
                                    <a
                                      href={fullImg}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-zinc-400 hover:text-white font-semibold no-underline whitespace-nowrap"
                                      title="Buka gambar asli di tab baru"
                                    >
                                      <ExternalLink size={12} />
                                    </a>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-4 align-top">
                            <div className="flex flex-wrap gap-1.5 text-[11px]">
                              {item.shirt_model && (
                                <span className="px-2 py-0.5 rounded-md bg-purple-500/10 border border-purple-500/20 text-purple-300 font-bold whitespace-nowrap">
                                  {item.shirt_model}
                                </span>
                              )}
                              {item.size && (
                                <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-zinc-200 font-semibold whitespace-nowrap">
                                  Ukuran: {item.size}
                                </span>
                              )}
                              {item.sablon_type && (
                                <span className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-primary font-bold whitespace-nowrap">
                                  {item.sablon_type}
                                </span>
                              )}
                              {item.selected_color && (
                                <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-zinc-200 whitespace-nowrap">
                                  Warna: <strong className="text-white">{item.selected_color}</strong>
                                </span>
                              )}
                              {item.print_area && (
                                <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-zinc-300 whitespace-nowrap">
                                  Area: {formatAreaLabel(item.print_area)}
                                </span>
                              )}
                              {item.print_size && (
                                <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-zinc-300 whitespace-nowrap">
                                  Dimensi: {item.print_size} cm
                                </span>
                              )}
                              {extraSpecs.map((spec, sIdx) => (
                                <span
                                  key={sIdx}
                                  className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-zinc-300 whitespace-nowrap"
                                >
                                  {spec}
                                </span>
                              ))}
                            </div>
                          </td>

                          <td className="px-4 py-4 text-right font-mono font-bold text-white align-top text-xs whitespace-nowrap">
                            {item.quantity} pcs
                          </td>
                          <td className="px-4 py-4 text-right font-mono text-zinc-300 align-top text-xs whitespace-nowrap">
                            {formatRupiah(item.unit_price)}
                          </td>
                          <td className="px-4 py-4 text-right font-mono font-bold text-white align-top text-xs whitespace-nowrap">
                            {formatRupiah(item.subtotal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-black/50 border-t border-white/10 font-bold text-xs text-white">
                    <tr>
                      <td colSpan="5" className="px-4 py-3 text-right text-zinc-400">Subtotal Item</td>
                      <td className="px-4 py-3 text-right font-mono text-white whitespace-nowrap">{formatRupiah(order.subtotal)}</td>
                    </tr>
                    {order.shipping_cost > 0 && (
                      <tr>
                        <td colSpan="5" className="px-4 py-3 text-right text-zinc-400">Biaya Pengiriman</td>
                        <td className="px-4 py-3 text-right font-mono text-white whitespace-nowrap">{formatRupiah(order.shipping_cost)}</td>
                      </tr>
                    )}
                    <tr className="border-t border-white/10">
                      <td colSpan="5" className="px-4 py-4 text-right text-sm sm:text-base uppercase font-heading text-primary whitespace-nowrap">
                        GRAND TOTAL TAGIHAN
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-primary text-base sm:text-lg font-heading whitespace-nowrap">
                        {formatRupiah(order.total_price)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Payment History & Proof Card */}
        {order.payments?.length > 0 && (
          <div className="bg-[#180f1e]/90 backdrop-blur-xl border border-white/10 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 border-b border-white/10 pb-3">
              <CreditCard size={18} className="text-primary" />
              <h2 className="font-heading text-lg sm:text-xl text-white tracking-wide">
                Riwayat & Bukti Pembayaran
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {order.payments.map((payment) => (
                <div key={payment.id} className="p-4 bg-black/40 border border-white/10 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-white text-sm">
                        {payment.payment_method?.replace('_', ' ')?.toUpperCase() || 'TRANSFER BANK'}
                      </p>
                      <p className="text-zinc-400 text-xs mt-0.5">
                        Tipe: <strong className="text-primary uppercase">{payment.payment_type === 'dp' ? 'DP (Uang Muka)' : payment.payment_type === 'full' ? 'Lunas Penuh' : 'Pelunasan'}</strong>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-bold text-base text-white">{formatRupiah(payment.amount)}</p>
                      <StatusBadge status={paymentRowStatusBadge[payment.payment_status] || 'cancelled'} />
                    </div>
                  </div>

                  {payment.payment_proof && (
                    <div className="pt-2 border-t border-white/5">
                      <p className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider mb-1.5">Bukti Transfer</p>
                      <button
                        type="button"
                        onClick={() => openLightbox(payment.payment_proof, {
                          title: `Bukti Pembayaran #${order.order_code}`,
                          filename: `Bukti-Bayar-${order.order_code}-${payment.id}`,
                          isDesign: false,
                        })}
                        className={`relative group/proof block w-full h-52 rounded-xl overflow-hidden border hover:border-primary p-2 transition-all cursor-pointer ${isLight ? 'bg-slate-100/90 border-slate-200' : 'bg-black/50 border-white/10'}`}
                      >
                        <OptimizedImage
                          src={payment.payment_proof}
                          thumbnailSrc={payment.thumbnail_url}
                          variant="medium"
                          alt="Bukti pembayaran"
                          containerClassName="w-full h-full"
                          className="w-full h-full object-contain group-hover/proof:scale-[1.02] transition-transform duration-300"
                        />
                        <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-black/75 text-white text-[10px] font-bold flex items-center gap-1 opacity-0 group-hover/proof:opacity-100 transition-opacity">
                          <ZoomIn size={11} /> Perbesar Bukti
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Lightbox Zoom Modal */}
        {lightboxImage && (() => {
          const lbUrl = typeof lightboxImage === 'string' ? lightboxImage : lightboxImage.url;
          const lbTitle = typeof lightboxImage === 'string' ? 'Pratinjau Gambar HD' : lightboxImage.title;
          const lbFilename = typeof lightboxImage === 'string' ? `Desain-HD-${order.order_code}` : lightboxImage.filename;
          const lbIsDesign = typeof lightboxImage === 'object' && lightboxImage.isDesign;

          return (
            <div
              className="fixed inset-0 bg-black/92 z-[100] flex flex-col items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-200"
              onClick={() => setLightboxImage(null)}
            >
              <div
                className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-2 mb-3 px-2"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <p className="text-white font-heading font-bold text-sm sm:text-base truncate">{lbTitle}</p>
                  {lightboxDims && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-[11px] font-bold shrink-0">
                      {lightboxDims.w} × {lightboxDims.h} px (HD)
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {lbIsDesign && (
                    <button
                      type="button"
                      onClick={() => setLightboxChecker((v) => !v)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
                        lightboxChecker
                          ? 'bg-primary/20 border-primary/40 text-primary'
                          : 'bg-white/10 border-white/15 text-zinc-200 hover:bg-white/15'
                      }`}
                      title="Ganti latar transparan / gelap"
                    >
                      <Grid size={13} />
                      <span>{lightboxChecker ? 'Latar Transparan' : 'Latar Gelap'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDownloadDesignHd(lbUrl, lbFilename, 'lightbox')}
                    disabled={downloadingDesignKey === 'lightbox'}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-lg disabled:opacity-60 border-none"
                  >
                    {downloadingDesignKey === 'lightbox' ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Download size={14} />
                    )}
                    <span>Download HD</span>
                  </button>
                  <a
                    href={lbUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer no-underline"
                  >
                    <ExternalLink size={14} />
                    <span>Buka Penuh</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setLightboxImage(null)}
                    aria-label="Tutup"
                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
              <div
                className="relative max-h-[82vh] max-w-5xl rounded-2xl border border-white/20 p-3 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
                style={
                  lbIsDesign && lightboxChecker
                    ? {
                        backgroundColor: '#1a1a1f',
                        backgroundImage:
                          'linear-gradient(45deg, #2a2a32 25%, transparent 25%), linear-gradient(-45deg, #2a2a32 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #2a2a32 75%), linear-gradient(-45deg, transparent 75%, #2a2a32 75%)',
                        backgroundSize: '20px 20px',
                        backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                      }
                    : { backgroundColor: 'rgba(20, 11, 25, 0.9)' }
                }
                onClick={(e) => e.stopPropagation()}
              >
                <img
                  src={lbUrl}
                  alt={lbTitle}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (img.naturalWidth && img.naturalHeight) {
                      setLightboxDims({ w: img.naturalWidth, h: img.naturalHeight });
                    }
                  }}
                  className="max-h-[76vh] max-w-full rounded-xl object-contain"
                />
              </div>
            </div>
          );
        })()}

        {/* Modal Konfirmasi Ubah Status */}
        <ConfirmDialog
          isOpen={confirmStatus.show}
          onClose={() => setConfirmStatus({ show: false, status: null, label: '' })}
          onConfirm={handleConfirmStatus}
          title="Ubah Status Pesanan?"
          message={`Apakah Anda yakin ingin memindahkan pesanan #${order.order_code} ke tahap "${confirmStatus.label}"?`}
          confirmLabel="Ya, Perbarui Status"
          loading={updating}
        />

        {/* Modal Konfirmasi Pembatalan */}
        <ConfirmDialog
          isOpen={confirmCancelAction.show}
          onClose={() => setConfirmCancelAction({ show: false, action: null })}
          onConfirm={confirmCancelAction.action === 'approve' ? handleApproveCancel : handleRejectCancel}
          title={confirmCancelAction.action === 'approve' ? 'Setujui Pembatalan Pesanan?' : 'Tolak Permintaan Pembatalan?'}
          message={
            confirmCancelAction.action === 'approve'
              ? `Pesanan #${order.order_code} akan dibatalkan secara resmi dan produksi dihentikan.`
              : `Permintaan pembatalan akan ditolak dan pesanan #${order.order_code} dikembalikan ke status Menunggu Pembayaran.`
          }
          confirmLabel={confirmCancelAction.action === 'approve' ? 'Ya, Setujui Pembatalan' : 'Ya, Tolak Pembatalan'}
          variant={confirmCancelAction.action === 'approve' ? 'danger' : 'primary'}
          loading={updating}
        />

        {/* Modal Struk Belanja Lengkap */}
        {showReceiptModal && (
          <OrderReceipt
            mode="modal"
            order={order}
            showActions={true}
            onClose={() => setShowReceiptModal(false)}
          />
        )}

        {/* Modal Kwitansi Resmi */}
        {showKwitansiModal && (
          <OrderKwitansi
            mode="modal"
            order={order}
            showActions={true}
            onClose={() => setShowKwitansiModal(false)}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}