import { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useOrderStore } from '../store/orderStore';
import {
  ChevronDown,
  Sparkles,
  Zap,
  Eye,
  Camera,
  ArrowRight,
  ArrowDown,
  ShieldCheck,
  Layers,
  Package,
  CreditCard,
  Truck,
  HelpCircle,
  MessageCircle,
  Search,
  X,
  Check,
  Headphones,
  MapPin,
  Shirt,
  Clock,
  Award
} from 'lucide-react';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import ScrollToTop from '../components/common/ScrollToTop';
import Spinner from '../components/ui/Spinner';
import Icon from '../components/ui/Icon';
import OptimizedImage from '../components/ui/OptimizedImage';
import ServiceIcon from '../components/ui/ServiceIcons';
import ScrollReveal from '../components/ui/ScrollReveal';
import PortfolioCarousel from '../components/common/PortfolioCarousel';
import TestimonialCarousel from '../components/common/TestimonialCarousel';
import HeroCarousel from '../components/common/HeroCarousel';
import { useLanguageStore } from '../store/languageStore';
import { useThemeStore } from '../store/themeStore';
import api from '../services/api';
import { formatRupiah, getMinPrice, isServiceComingSoon } from '../utils/formatRupiah';
import { getWhatsAppUrl } from '../constants/whatsapp';

const marqueeItemsId = [
  'KONVEKSI & CUSTOM APPAREL', 'SABLON DTF HIGH DEFINITION', 'PLASTISOL PEKAT & AWET', 'BORDIR KOMPUTER', 'AI DESIGN ASSISTANT', '3D MOCKUP PREVIEW', 'STANDAR KUALITAS TERUJI'
];

const marqueeItemsEn = [
  'CUSTOM APPAREL & GARMENT', 'HIGH DEFINITION DTF', 'DURABLE PLASTISOL', 'COMPUTER EMBROIDERY', 'AI DESIGN ASSISTANT', '3D MOCKUP PREVIEW', 'TESTED QUALITY STANDARDS'
];

export const SERVICE_IMAGES = {
  sablon: '/services/service-sablon.jpg',
  banner: '/services/service-banner.jpg?v=2',
  stiker: '/services/service-stiker.jpg',
  bordir: '/services/service-bordir.jpg?v=2',
};

export function getServiceImage(service) {
  if (service?.thumbnail) return service.thumbnail;
  const name = (service?.name || '').toLowerCase();
  if (name.includes('sablon') || name.includes('kaos')) return SERVICE_IMAGES.sablon;
  if (name.includes('banner') || name.includes('spanduk')) return SERVICE_IMAGES.banner;
  if (name.includes('stiker') || name.includes('sticker')) return SERVICE_IMAGES.stiker;
  if (name.includes('bordir') || name.includes('embroidery')) return SERVICE_IMAGES.bordir;
  return SERVICE_IMAGES.sablon;
}

const FAQ_DATA = [
  {
    id: 1,
    categoryKey: 'Harga & Biaya',
    icon: CreditCard,
    question: {
      id: 'Berapa harga sablon kaos di Dreamcatcher?',
      en: 'How much does custom t-shirt printing cost at Dreamcatcher?'
    },
    answer: {
      id: 'Harga paket komplit kaos Cotton Combed 30s/24s + sablon sangat terjangkau dan transparan: Rp 60.000 untuk kaos lengan pendek dan Rp 67.000 untuk kaos lengan panjang (ukuran S–XL). Untuk ukuran besar terdapat penyesuaian XXL (+Rp 5.000), 3XL (+Rp 10.000), dan 4XL (+Rp 17.000).',
      en: 'Complete Cotton Combed 30s/24s t-shirt + printing packages are affordable and transparent: IDR 60,000 for short sleeve and IDR 67,000 for long sleeve (sizes S–XL). Larger sizes carry surcharges: XXL (+IDR 5,000), 3XL (+IDR 10,000), and 4XL (+IDR 17,000).'
    },
    highlights: {
      id: ['Lengan Pendek Rp 60.000', 'Lengan Panjang Rp 67.000', 'Sudah Kaos + Sablon'],
      en: ['Short Sleeve IDR 60k', 'Long Sleeve IDR 67k', 'Shirt + Print Included']
    },
  },
  {
    id: 2,
    categoryKey: 'Pemesanan',
    icon: Package,
    question: {
      id: 'Apakah bisa pesan sablon kaos satuan atau tanpa minimal order?',
      en: 'Can I order a single piece (1 pcs) custom printed t-shirt?'
    },
    answer: {
      id: 'Tentu bisa! Kami melayani pemesanan mulai dari satuan (1 pcs tanpa minimal order) maupun lusinan untuk kebutuhan event, komunitas, atau brand clothing. Baik satuan maupun lusinan mendapatkan kualitas bahan Cotton Combed dan hasil cetak presisi yang sama.',
      en: 'Absolutely! We accept orders starting from 1 piece (no minimum order) as well as wholesale dozens for events, communities, or clothing brands—all with the same premium Cotton Combed quality and crisp printing.'
    },
    highlights: {
      id: ['Bisa Satuan (1 Pcs)', 'Melayani Lusinan & Partai', 'Kualitas Standar Distro'],
      en: ['Single Piece (1 Pcs)', 'Wholesale & Bulk Ready', 'Distro Grade Quality']
    },
  },
  {
    id: 3,
    categoryKey: 'Teknik Sablon',
    icon: Layers,
    question: {
      id: 'Apa perbedaan sablon DTF dan Plastisol?',
      en: 'What is the difference between DTF and Plastisol screen printing?'
    },
    answer: {
      id: 'Sablon DTF (Direct to Film) menggunakan cetak tinta digital resolusi tinggi, cocok untuk desain full color, foto, atau gradasi rumit tanpa batas warna. Sedangkan sablon Plastisol menggunakan tinta berbasis minyak/karet bertekstur padat khas distro yang sangat awet, elastis, dan tidak mudah retak.',
      en: 'DTF (Direct to Film) uses high-resolution digital ink transfer, ideal for full-color graphics, photos, and gradients with no color limits. Plastisol uses dense rubberized distro-grade ink that is highly durable, flexible, and crack-resistant.'
    },
    highlights: {
      id: ['DTF: Full Color & Foto', 'Plastisol: Standar Distro', 'Lentur & Tahan Cuci'],
      en: ['DTF: Full Color & Photos', 'Plastisol: Distro Standard', 'Soft & Wash Resistant']
    },
  },
  {
    id: 4,
    categoryKey: 'Desain & Konsultasi',
    icon: Sparkles,
    question: {
      id: 'Apakah bisa pakai desain sendiri atau dibantu dibuatkan AI?',
      en: 'Can I upload my own design or generate one with AI?'
    },
    answer: {
      id: 'Sangat bisa! Anda dapat mengunggah file desain milik Anda (PNG transparan resolusi tinggi, PDF, AI, CDR, atau PSD). Jika belum punya desain, Anda bisa membuatnya langsung lewat AI Design Studio kami serta mengecek posisi cetak lewat preview 3D Mockup dan AR sebelum diproduksi.',
      en: 'Definitely! Upload your own design files (high-res transparent PNG, PDF, AI, CDR, or PSD). If you do not have artwork yet, generate one using our AI Design Studio and preview print placement via 3D Mockup and AR before production.'
    },
    highlights: {
      id: ['Upload Desain Sendiri', 'Gratis AI Design Studio', 'Preview 3D & AR Try-On'],
      en: ['Upload Your Own Artwork', 'Free AI Design Studio', '3D & AR Preview']
    },
  },
  {
    id: 5,
    categoryKey: 'Pemesanan',
    icon: Clock,
    question: {
      id: 'Berapa lama proses produksi sablon dan konveksi?',
      en: 'How long does production turnaround take?'
    },
    answer: {
      id: 'Proses produksi standar untuk sablon kaos berkisar antara 2 hingga 5 hari kerja setelah pembayaran terkonfirmasi dan desain final disetujui. Untuk pesanan partai besar ratusan pcs, estimasi pengerjaan adalah 7–14 hari kerja sesuai kesepakatan deadline.',
      en: 'Standard production turnaround for printed t-shirts is 2 to 5 business days after payment confirmation and final artwork approval. Bulk orders of hundreds of pieces typically take 7–14 business days.'
    },
    highlights: {
      id: ['Standar: 2–5 Hari Kerja', 'Partai Besar: 7–14 Hari', 'Tepat Waktu Sesuai Deadline'],
      en: ['Standard: 2–5 Business Days', 'Bulk: 7–14 Business Days', 'On-Time Delivery']
    },
  },
  {
    id: 6,
    categoryKey: 'Harga & Pengiriman',
    icon: Truck,
    question: {
      id: 'Bagaimana cara pemesanan, pembayaran, dan pengirimannya?',
      en: 'How do ordering, payment, and delivery work?'
    },
    answer: {
      id: 'Pemesanan bisa dilakukan 100% online di website: pilih layanan, atur konfigurasi kaos, pilih jumlah & ukuran, upload/buat desain, lalu checkout dengan opsi DP 50% atau bayar lunas. Pesanan dapat diambil langsung di workshop Cikarang atau dikirim via kurir ke Jabodetabek dan seluruh Indonesia.',
      en: 'Orders can be placed 100% online: select service, configure apparel, choose sizes & quantities, upload/generate design, and checkout with 50% deposit or full payment. Pick up at our Cikarang workshop or ship nationwide.'
    },
    highlights: {
      id: ['Pesan 100% Online', 'Bisa DP 50% atau Lunas', 'Ambil di Toko / Kirim Kurir'],
      en: ['100% Online Order', '50% DP or Full Payment', 'Pickup / Nationwide Shipping']
    },
  },
];

function FAQItem({ faq, isOpen, onToggle, language, isLight }) {
  const isEn = language === 'en';
  const question = isEn ? faq.question.en : faq.question.id;
  const answer = isEn ? faq.answer.en : faq.answer.id;
  const highlights = isEn ? faq.highlights.en : faq.highlights.id;

  return (
    <div
      className={`rounded-2xl border transition-all duration-200 overflow-hidden relative ${
        isLight
          ? isOpen
            ? 'bg-white border-primary/40 shadow-sm ring-1 ring-primary/20'
            : 'bg-white/90 hover:bg-white border-slate-200/90 hover:border-slate-300 shadow-sm'
          : isOpen
            ? 'bg-[#1a1122] border-primary/40 shadow-md shadow-black/40'
            : 'bg-[#150d1a]/80 hover:bg-[#180f1e] border-white/10 hover:border-white/20'
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between p-4 sm:p-5 text-left cursor-pointer select-none gap-3.5 group"
        aria-expanded={isOpen}
      >
        <div className="min-w-0 flex-1">
          <h3 className={`font-sans tracking-normal [word-spacing:normal] text-sm sm:text-[15px] font-semibold leading-snug m-0 transition-colors ${
            isLight ? 'text-slate-900 group-hover:text-primary' : 'text-zinc-100 group-hover:text-primary'
          }`}>
            {question}
          </h3>
        </div>

        <div
          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-200 shrink-0 ${
            isOpen
              ? 'rotate-180 bg-primary/10 text-primary'
              : isLight
              ? 'text-slate-400 group-hover:text-primary group-hover:bg-slate-100'
              : 'text-zinc-400 group-hover:text-primary group-hover:bg-white/5'
          }`}
        >
          <ChevronDown className="w-4 h-4" />
        </div>
      </button>

      {isOpen && (
        <div className={`px-4 pb-5 sm:px-5 sm:pb-5 border-t pt-4 animate-in fade-in duration-150 ${
          isLight ? 'border-slate-100' : 'border-white/5'
        }`}>
          <p className={`text-xs sm:text-sm leading-relaxed mb-3.5 ${
            isLight ? 'text-slate-600' : 'text-zinc-300'
          }`}>
            {answer}
          </p>

          {highlights && (
            <div className={`flex flex-wrap items-center gap-2 pt-2.5 border-t ${
              isLight ? 'border-slate-100' : 'border-white/5'
            }`}>
              {highlights.map((tag, i) => (
                <span
                  key={i}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-700'
                      : 'bg-white/5 border-white/10 text-zinc-300'
                  }`}
                >
                  <Check size={11} className="text-primary shrink-0" />
                  <span>{tag}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function LandingPage() {
  const { t, td, language } = useLanguageStore();
  const { theme } = useThemeStore();
  const isEn = language === 'en';
  const isLight = theme === 'light';
  const navigate = useNavigate();
  const selectService = useOrderStore((s) => s.selectService);
  const setStep = useOrderStore((s) => s.setStep);

  const handleSelectService = (service) => {
    if (isServiceComingSoon(service)) return;
    selectService(service);
    const sName = (service.name || '').toLowerCase();
    const isKaos = sName.includes('kaos');
    if (isKaos) {
      navigate('/layanan/kaos');
      return;
    }
    setStep(2);
    navigate(`/pesan?service=${service.id}`);
  };

  const [services, setServices] = useState([]);
  const [portfolios, setPortfolios] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openFAQ, setOpenFAQ] = useState(1);
  const [faqSearch, setFaqSearch] = useState('');

  const steps = useMemo(() => [
    { num: '01', icon: 'shirt', title: t('steps.step1Title', 'Pilih Apparel & Layanan'), desc: t('steps.step1Desc', 'Pilih produk apparel (seperti Kaos Premium) atau tentukan metode produksi sablon dan bordir.') },
    { num: '02', icon: 'edit-3', title: t('steps.step2Title', 'Siapkan Desain'), desc: t('steps.step2Desc', 'Gunakan artwork desain milik Anda sendiri atau buat konsep visual baru bersama asisten AI.') },
    { num: '03', icon: 'zap', title: t('steps.step3Title', 'Simulasi Mockup 3D'), desc: t('steps.step3Desc', 'Atur posisi cetak dan lihat preview realistis pakaian secara 3D atau AR sebelum masuk produksi.') },
    { num: '04', icon: 'layers', title: t('steps.step4Title', 'Tentukan Spesifikasi'), desc: t('steps.step4Desc', 'Pilih detail ukuran, warna kain, varian bahan, dan jumlah pesanan dengan kalkulasi biaya transparan.') },
    { num: '05', icon: 'check-circle', title: t('steps.step5Title', 'Pemesanan & Produksi'), desc: t('steps.step5Desc', 'Konfirmasi pesanan dengan opsi pembayaran fleksibel (DP 50% / Lunas), diproduksi rapi dan dikirim aman.') },
  ], [t]);

  const filteredFAQs = useMemo(() => {
    return FAQ_DATA.filter((faq) => {
      const q = (isEn ? faq.question.en : faq.question.id).toLowerCase();
      const a = (isEn ? faq.answer.en : faq.answer.id).toLowerCase();
      const hl = (isEn ? faq.highlights.en : faq.highlights.id).join(' ').toLowerCase();
      const s = faqSearch.toLowerCase().trim();

      return !s || q.includes(s) || a.includes(s) || hl.includes(s);
    });
  }, [faqSearch, isEn]);

  useEffect(() => {
    Promise.all([
      api.get('/services').catch(() => ({ data: { services: [] } })),
      api.get('/portfolios/featured').catch(() => ({ data: { portfolios: [] } })),
      api.get('/testimonials').catch(() => ({ data: { testimonials: [] } })),
    ])
      .then(([svcRes, portRes, testimonialRes]) => {
        setServices(svcRes.data.services || []);
        setPortfolios(portRes.data.portfolios || []);
        setTestimonials(testimonialRes.data.testimonials || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const currentMarquee = isEn ? marqueeItemsEn : marqueeItemsId;

  return (
    <div className="min-h-screen flex flex-col bg-[#120b16] text-white selection:bg-primary selection:text-white">
      <Navbar />

      {/* ==================== HERO SECTION ==================== */}
      <section className="relative min-h-[calc(100vh-76px)] flex items-center overflow-hidden py-10 sm:py-12 lg:py-14 px-[5%]">
        {/* Ambient Decorative Neon Glows */}
        <div className="pointer-events-none absolute top-1/4 -left-32 w-96 h-96 bg-primary/20 rounded-full blur-[120px]" />
        <div className="pointer-events-none absolute top-1/3 -right-32 w-96 h-96 bg-purple-600/15 rounded-full blur-[120px]" />
        <div className="pointer-events-none absolute -bottom-20 left-1/2 -translate-x-1/2 w-[600px] h-40 bg-primary/10 rounded-full blur-[90px]" />

        <div className="relative z-10 w-full max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">

            {/* KIRI: TEKS & CTA */}
            <div className="lg:col-span-7 space-y-5 text-left">
              <ScrollReveal direction="up" delay={200}>
                {isEn ? (
                  <h1 className="font-heading text-[clamp(26px,3.2vw,42px)] leading-[1.06] tracking-wide text-white m-0">
                    CUSTOM APPAREL <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-[#ff60a8] to-primary">&amp; GARMENT</span><br />
                    BRING YOUR DESIGNS TO LIFE
                  </h1>
                ) : (
                  <h1 className="font-heading text-[clamp(26px,3.2vw,42px)] leading-[1.06] tracking-wide text-white m-0">
                    KONVEKSI &amp; <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-[#ff60a8] to-primary">CUSTOM APPAREL</span><br />
                    UNTUK WUJUDKAN DESAINMU
                  </h1>
                )}
              </ScrollReveal>

              <ScrollReveal direction="blur" delay={400}>
                <p className="text-zinc-300 text-xs sm:text-sm leading-relaxed max-w-lg">
                  {t('hero.subtitle', 'Pesan kaos dan produk apparel kustom dengan proses desain interaktif, visualisasi mockup 3D, serta pengerjaan produksi terstandarisasi dalam satu platform.')}
                </p>
              </ScrollReveal>

              <ScrollReveal direction="up" delay={550}>
                <div className="flex items-center gap-3 flex-wrap pt-1">
                  <Link to="/layanan" className="btn-gradient-primary text-xs sm:text-[13px] font-bold tracking-wider py-3 px-6 shadow-lg shadow-primary/30 hover:scale-105 active:scale-95 transition-transform">
                    <span>{isEn ? 'Start Custom Apparel' : 'Mulai Custom Apparel'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link to="/design-studio" className="btn-glass text-xs sm:text-[13px] font-semibold tracking-wider py-3 px-5 hover:border-primary/50 transition-all">
                    <Zap className="w-4 h-4 text-primary" />
                    <span>{t('nav.studio', isEn ? 'Design Studio' : 'Studio Desain')}</span>
                  </Link>
                </div>
              </ScrollReveal>

              {/* STATS BADGES */}
              <ScrollReveal direction="up" delay={700}>
                <div className="pt-3 grid grid-cols-3 gap-2.5 sm:gap-3 max-w-md">
                  <div className="p-2.5 sm:p-3 rounded-2xl bg-white/[0.04] border border-white/10 text-center backdrop-blur-md">
                    <p className="font-heading text-lg sm:text-xl text-primary leading-none">3.000+</p>
                    <p className="text-[9px] sm:text-[11px] text-zinc-400 uppercase tracking-wider mt-1">{isEn ? 'Orders Done' : 'Pesanan Selesai'}</p>
                  </div>
                  <div className="p-2.5 sm:p-3 rounded-2xl bg-white/[0.04] border border-white/10 text-center backdrop-blur-md">
                    <p className="font-heading text-lg sm:text-xl text-primary leading-none">99%</p>
                    <p className="text-[9px] sm:text-[11px] text-zinc-400 uppercase tracking-wider mt-1">{isEn ? 'Satisfied' : 'Puas & Repeat'}</p>
                  </div>
                  <div className="p-2.5 sm:p-3 rounded-2xl bg-white/[0.04] border border-white/10 text-center backdrop-blur-md">
                    <p className="font-heading text-lg sm:text-xl text-primary leading-none">{isEn ? '5 YRS' : '5 TH'}</p>
                    <p className="text-[9px] sm:text-[11px] text-zinc-400 uppercase tracking-wider mt-1">{isEn ? 'Experience' : 'Pengalaman'}</p>
                  </div>
                </div>
              </ScrollReveal>
            </div>

            {/* KANAN: SHOWCASE PRODUK / HERO CAROUSEL */}
            <div className="lg:col-span-5 relative">
              <ScrollReveal direction="right" delay={400}>
                <HeroCarousel isEn={isEn} />
              </ScrollReveal>
            </div>

          </div>
        </div>
      </section>

      {/* ==================== MARQUEE STRIP ==================== */}
      <div className="relative py-4 bg-gradient-to-r from-primary via-[#ff58a0] to-primary overflow-hidden shadow-lg">
        <div className="flex w-[200%] animate-[marquee_25s_linear_infinite] whitespace-nowrap">
          {[...currentMarquee, ...currentMarquee].map((item, i) => (
            <span key={i} className="inline-flex items-center gap-4 mx-6 text-white font-heading text-sm sm:text-base tracking-[1.5px]">
              <span>{item}</span>
              <span className="text-white/60 text-sm">&#10022;</span>
            </span>
          ))}
        </div>
      </div>

      {/* ==================== LAYANAN KAMI ==================== */}
      <section className="px-[5%] py-24 relative bg-[#150d1a]">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <ScrollReveal>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-wider mb-3">
                {isEn ? 'Services & Production' : 'Layanan & Produksi'}
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl lg:text-[34px] text-white tracking-wide leading-tight">
                {isEn ? 'CUSTOM APPAREL & PRODUCTION SERVICES' : 'LAYANAN KONVEKSI & PRODUKSI APPAREL CIKARANG'}
              </h2>
              <div className="w-16 h-1 bg-gradient-to-r from-primary to-[#ff60a8] rounded-full mx-auto my-4" />
              <p className="text-zinc-400 text-xs sm:text-sm leading-relaxed">
                {isEn
                  ? 'Four precision apparel production and printing services in Cikarang area tailored for corporate uniforms, community merchandise, clothing brands, and custom orders.'
                  : 'Layanan konveksi apparel dan cetak sablon presisi di area Cikarang untuk kebutuhan seragam kerja, merchandise komunitas, brand apparel, hingga pesanan kustom satuan.'}
              </p>
            </ScrollReveal>
          </div>

          {loading ? (
            <div className="py-20 flex justify-center"><Spinner size="lg" /></div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {services.map((service, index) => {
                const sName = (service.name || '').toLowerCase();
                const comingSoon = isServiceComingSoon(service);
                const rawUnit = sName.includes('banner') ? 'm²' : sName.includes('stiker') ? 'lbr' : 'pcs';
                const unit = isEn ? (rawUnit === 'm²' ? 'sqm' : rawUnit === 'lbr' ? 'sheet' : 'pcs') : rawUnit;
                const minOrder = service.minimum_order || 1;
                const startingPrice = service.pricing_type === 'tiered'
                  ? formatRupiah(getMinPrice(service))
                  : formatRupiah(service.base_price || service.price_per_unit);

                return (
                  <ScrollReveal key={service.id} direction="up" delay={index * 100}>
                    <div 
                      onClick={() => !comingSoon && handleSelectService(service)}
                      aria-disabled={comingSoon}
                      className={`group relative h-full flex flex-col justify-between rounded-3xl border transition-all duration-300 shadow-xl overflow-hidden ${
                        comingSoon
                          ? 'bg-white/[0.02] border-white/10 opacity-80 cursor-not-allowed select-none'
                          : 'bg-white/[0.03] hover:bg-white/[0.06] border-white/10 hover:border-primary/50 hover:-translate-y-2 hover:shadow-[0_20px_40px_rgba(236,74,150,0.18)] cursor-pointer'
                      }`}
                    >
                      {/* Image Banner with Floating Icon */}
                      <div className="relative w-full h-44 sm:h-48 overflow-hidden bg-black/40">
                        <img
                          src={getServiceImage(service)}
                          alt={service.name}
                          className={`w-full h-full object-cover transition-transform duration-500 ${
                            comingSoon ? 'grayscale-[45%] brightness-75' : 'group-hover:scale-105'
                          }`}
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#150d1a] via-[#150d1a]/25 to-transparent pointer-events-none" />

                        {/* Floating Service Icon */}
                        <div className={`absolute top-3 left-3 w-10 h-10 rounded-xl border backdrop-blur-md flex items-center justify-center transition-all duration-300 shadow-md ${
                          comingSoon
                            ? (isLight ? 'bg-white/95 border-slate-200 text-slate-400' : 'bg-black/60 border-white/20 text-zinc-400')
                            : (isLight ? 'bg-white/95 border-slate-200/90 text-primary group-hover:bg-primary group-hover:text-white' : 'bg-black/60 border-white/20 text-primary group-hover:bg-primary group-hover:text-white')
                        }`}>
                          <ServiceIcon name={service.name} size={20} />
                        </div>

                        {/* Index Number or Coming Soon Badge */}
                        {comingSoon ? (
                          <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 backdrop-blur-md shadow-md">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                              Coming Soon
                            </span>
                          </div>
                        ) : (
                          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/60 border border-white/15 backdrop-blur-md">
                            <span className="font-mono text-xs font-bold text-white/70 group-hover:text-primary transition-colors">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Card Content */}
                      <div className="p-6 pt-3 flex flex-col justify-between flex-1">
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-primary">
                              {service.pricing_type === 'tiered' ? (isEn ? 'Wholesale Price' : 'Harga Grosir') : (isEn ? 'Fixed Price' : 'Harga Tetap')}
                            </span>
                            {comingSoon && (
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/30 text-amber-300">
                                Coming Soon
                              </span>
                            )}
                          </div>

                          <h3 className={`font-heading text-lg sm:text-xl tracking-wide mb-2 transition-colors ${
                            comingSoon ? 'text-white/80' : 'text-white group-hover:text-primary'
                          }`}>
                            {td(service.name)}
                          </h3>
                          <p className="text-zinc-400 text-xs sm:text-[13px] leading-relaxed line-clamp-3 mb-5">
                            {td(service.description)}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-white/10">
                          <div className="flex items-baseline justify-between mb-1">
                            <span className="text-[10px] text-zinc-400 uppercase tracking-wider font-semibold">{isEn ? 'Starts From' : 'Harga Mulai'}</span>
                            <span className="text-[11px] font-medium text-zinc-400 bg-white/5 border border-white/10 px-2 py-0.5 rounded-lg">
                              Min. {minOrder} {unit}
                            </span>
                          </div>
                          <div className="flex items-baseline gap-1 mb-4">
                            <span className={`font-bold text-lg sm:text-xl font-mono ${comingSoon ? 'text-zinc-400' : 'text-primary'}`}>
                              {startingPrice}
                            </span>
                            <span className="text-zinc-400 text-xs font-medium">/ {unit}</span>
                          </div>

                          {comingSoon ? (
                            <button
                              type="button"
                              disabled
                              className="block w-full py-2.5 rounded-xl text-center text-xs font-bold uppercase tracking-wider text-amber-300/90 bg-amber-500/10 border border-amber-400/25 cursor-not-allowed select-none"
                            >
                              Coming Soon
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectService(service);
                              }}
                              className="block w-full py-2.5 rounded-xl text-center text-xs font-bold uppercase tracking-wider text-white bg-white/5 hover:bg-primary border border-white/15 hover:border-primary transition-all duration-200 no-underline shadow-md hover:shadow-primary/25 cursor-pointer"
                            >
                              {isEn ? 'Order Now' : 'Pesan Sekarang'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </ScrollReveal>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ==================== CARA PEMESANAN ==================== */}
      <section className={`px-[5%] py-24 relative overflow-hidden transition-colors duration-300 ${
        isLight ? 'bg-slate-50 border-t border-slate-200/70' : 'bg-[#120b16]'
      }`}>
        <div className="max-w-7xl mx-auto relative z-10">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <ScrollReveal>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-wider mb-3">
                {t('steps.badge', 'Praktis & Terstruktur')}
              </div>
              <h2 className={`font-heading text-2xl sm:text-3xl lg:text-[34px] tracking-wide leading-tight ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}>
                {t('steps.title', 'CARA PEMESANAN')}
              </h2>
              <div className="w-16 h-1 bg-gradient-to-r from-primary to-[#ff60a8] rounded-full mx-auto my-4" />
              <p className={`text-xs sm:text-sm leading-relaxed ${
                isLight ? 'text-slate-600' : 'text-zinc-400'
              }`}>
                {t('steps.subtitle', 'Alur praktis dari pemilihan apparel, eksplorasi konsep desain, simulasi mockup, hingga pakaian siap diproduksi.')}
              </p>
            </ScrollReveal>
          </div>

          <div className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-5">
            {/* Desktop connecting flow rail */}
            <div
              aria-hidden="true"
              className="hidden lg:block absolute top-1/2 left-[8%] right-[8%] h-[2px] -translate-y-1/2 bg-gradient-to-r from-primary/20 via-primary/50 to-emerald-400/40 pointer-events-none z-0"
            />

            {steps.map((step, i) => {
              const isLast = i === steps.length - 1;
              return (
                <ScrollReveal key={step.num} direction="up" delay={i * 100} className="relative z-10 h-full">
                  <div className="relative h-full flex flex-col">
                    <div className={`relative flex-1 p-6 rounded-3xl border transition-all duration-300 flex flex-col justify-between group ${
                      isLight
                        ? 'bg-white hover:bg-pink-50/40 border-slate-200/90 hover:border-primary/45 shadow-lg shadow-slate-900/[0.04] hover:shadow-xl hover:shadow-primary/10'
                        : 'bg-[#180f1f]/95 hover:bg-[#1f1328] border-white/10 hover:border-primary/50 shadow-xl hover:shadow-primary/15'
                    }`}>
                      <div>
                        {/* STEP NUMBER & ICON */}
                        <div className="flex items-center justify-between mb-4">
                          <span className={`font-heading text-2xl sm:text-3xl transition-colors ${
                            isLight ? 'text-primary/55 group-hover:text-primary' : 'text-primary/35 group-hover:text-primary'
                          }`}>
                            {step.num}
                          </span>
                          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center text-primary group-hover:scale-110 transition-all ${
                            isLight
                              ? 'bg-primary/10 border-primary/20 group-hover:border-primary/45'
                              : 'bg-white/5 border-white/10 group-hover:border-primary/40'
                          }`}>
                            <Icon name={step.icon} size={20} />
                          </div>
                        </div>

                        <h3 className={`font-heading text-base sm:text-lg tracking-wide mb-2 group-hover:text-primary transition-colors ${
                          isLight ? 'text-slate-900' : 'text-white'
                        }`}>
                          {step.title}
                        </h3>
                        <p className={`text-xs leading-relaxed ${
                          isLight ? 'text-slate-600' : 'text-zinc-400'
                        }`}>
                          {step.desc}
                        </p>
                      </div>

                      <div className={`mt-6 pt-3 border-t flex items-center justify-between text-[10px] uppercase tracking-widest ${
                        isLight ? 'border-slate-100' : 'border-white/5'
                      }`}>
                        <span className={`font-semibold ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                          {isEn ? 'Step' : 'Tahap'} {i + 1}
                        </span>
                        {isLast ? (
                          <span className="inline-flex items-center gap-1 text-emerald-500 font-bold">
                            <Check className="w-3 h-3 stroke-[2.5]" />
                            {isEn ? 'Done' : 'Selesai'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-primary group-hover:translate-x-0.5 transition-all font-bold">
                            <span>{isEn ? 'Next' : 'Lanjut'}</span>
                            <ArrowRight className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Desktop Flow Arrow Connector between cards */}
                    {!isLast && (
                      <div
                        aria-hidden="true"
                        className={`hidden lg:flex items-center justify-center absolute top-1/2 -right-4.5 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-gradient-to-br from-primary to-[#ff60a8] text-white shadow-[0_0_16px_rgba(236,74,150,0.45)] ring-4 pointer-events-none ${
                          isLight ? 'ring-slate-50' : 'ring-[#120b16]'
                        }`}
                      >
                        <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                      </div>
                    )}

                    {/* Mobile Flow Down-Arrow Connector between stacked cards */}
                    {!isLast && (
                      <div
                        aria-hidden="true"
                        className="flex sm:hidden items-center justify-center pt-3 -mb-1 pointer-events-none"
                      >
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-[#ff60a8] text-white flex items-center justify-center shadow-[0_0_12px_rgba(236,74,150,0.45)]">
                          <ArrowDown className="w-3.5 h-3.5 stroke-[2.5]" />
                        </div>
                      </div>
                    )}
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== LOCAL SEO: TEMPAT SABLON CIKARANG ==================== */}
      <section id="tempat-sablon-cikarang" className="px-[5%] py-24 relative bg-[#160e1d] border-t border-white/5 overflow-hidden">
        {/* Ambient glowing backdrop */}
        <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 bg-primary/15 rounded-full blur-[130px]" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 bg-purple-600/15 rounded-full blur-[130px]" />

        <div className="max-w-7xl mx-auto relative z-10">
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-16">
            <ScrollReveal>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/15 border border-primary/30 text-primary text-xs font-bold uppercase tracking-wider mb-3">
                <MapPin size={13} className="text-primary" />
                <span>{isEn ? 'Cikarang Custom Apparel & Screen Printing' : 'Konveksi & Sablon Cikarang'}</span>
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl lg:text-[34px] text-white tracking-wide leading-tight">
                {isEn ? (
                  <>CIKARANG GARMENT &amp; PRINTING FOR <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-[#ff60a8] to-primary">CUSTOM APPAREL</span></>
                ) : (
                  <>KONVEKSI &amp; SABLON CIKARANG UNTUK <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-[#ff60a8] to-primary">APPAREL CUSTOM BERKUALITAS</span></>
                )}
              </h2>
              <div className="w-20 h-1 bg-gradient-to-r from-primary to-[#ff60a8] rounded-full mx-auto my-4" />
              <p className="text-zinc-300 text-xs sm:text-sm leading-relaxed">
                {isEn
                  ? 'Dreamcatcher is a modern custom apparel and garment printing platform serving Cikarang and Bekasi. We combine digital design exploration, 3D mockup previews, and standardized production for single orders, community merch, and corporate workwear.'
                  : 'Dreamcatcher hadir sebagai platform konveksi apparel dan cetak sablon di Cikarang. Kami menggabungkan kemudahan eksplorasi desain digital, visualisasi mockup 3D, dan pengerjaan produksi terstandarisasi untuk kebutuhan apparel satuan, komunitas, hingga seragam perusahaan.'}
              </p>
            </ScrollReveal>
          </div>

          {/* 4 Value Pillars Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            <ScrollReveal direction="up" delay={100}>
              <div className="h-full p-6 sm:p-7 rounded-3xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-primary/40 transition-all duration-300 backdrop-blur-md flex flex-col justify-between group">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
                    <Layers size={24} />
                  </div>
                  <h3 className="font-heading text-base sm:text-lg text-white tracking-wide mb-2 group-hover:text-primary transition-colors">
                    {isEn ? 'DTF & Distro Plastisol' : 'Sablon DTF & Plastisol Distro'}
                  </h3>
                  <p className="text-zinc-400 text-xs sm:text-[13px] leading-relaxed">
                    {isEn
                      ? 'From single-piece full color DTF printing to crack-resistant Plastisol rubber inks favored by leading Indonesian streetwear clothing brands.'
                      : 'Pilihan sablon DTF resolusi tinggi tanpa batasan warna (bisa satuan), hingga sablon Plastisol manual standar distro yang pekat, elastis, dan tahan cuci berkali-kali.'}
                  </p>
                </div>
                <div className="pt-4 mt-4 border-t border-white/5">
                  <span className="text-[11px] font-semibold text-primary inline-flex items-center gap-1">
                    <Check size={12} /> {isEn ? 'Satuan & Grosir Lusinan' : 'Satuan & Partai Besar'}
                  </span>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="up" delay={200}>
              <div className="h-full p-6 sm:p-7 rounded-3xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-primary/40 transition-all duration-300 backdrop-blur-md flex flex-col justify-between group">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
                    <Shirt size={24} />
                  </div>
                  <h3 className="font-heading text-base sm:text-lg text-white tracking-wide mb-2 group-hover:text-primary transition-colors">
                    {isEn ? 'Corporate & Community Garments' : 'Konveksi Komunitas & Perusahaan'}
                  </h3>
                  <p className="text-zinc-400 text-xs sm:text-[13px] leading-relaxed">
                    {isEn
                      ? 'Specialized in producing company workwear, factory crew uniforms in Cikarang industrial estates, class t-shirts, and community gathering apparel.'
                      : 'Berpengalaman memproduksi kaos event komunitas, gathering keluarga, seragam panitia, hingga seragam kaos kerja pabrik & kantor di kawasan industri Cikarang.'}
                  </p>
                </div>
                <div className="pt-4 mt-4 border-t border-white/5">
                  <span className="text-[11px] font-semibold text-primary inline-flex items-center gap-1">
                    <Check size={12} /> {isEn ? 'Kapasitas Ribuan Pcs/Minggu' : 'Kapasitas Ribuan Pcs'}
                  </span>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="up" delay={300}>
              <div className="h-full p-6 sm:p-7 rounded-3xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-primary/40 transition-all duration-300 backdrop-blur-md flex flex-col justify-between group">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
                    <Award size={24} />
                  </div>
                  <h3 className="font-heading text-base sm:text-lg text-white tracking-wide mb-2 group-hover:text-primary transition-colors">
                    {isEn ? 'Premium 100% Combed Cotton' : 'Bahan Katun Combed Premium'}
                  </h3>
                  <p className="text-zinc-400 text-xs sm:text-[13px] leading-relaxed">
                    {isEn
                      ? 'Crafted with 100% reactive Cotton Combed 24s/30s that feels soft, breathable, and sweat-absorbent, paired with export-grade chain stitching.'
                      : 'Menggunakan bahan 100% katun Combed 24s dan 30s reaktif yang sejuk, menyerap keringat, halus di kulit, serta dilengkapi jahitan rantai rapi standar ekspor.'}
                  </p>
                </div>
                <div className="pt-4 mt-4 border-t border-white/5">
                  <span className="text-[11px] font-semibold text-primary inline-flex items-center gap-1">
                    <Check size={12} /> {isEn ? 'Kain Nyaman & Tidak Gerah' : 'Adem & Bebas Susut'}
                  </span>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="up" delay={400}>
              <div className="h-full p-6 sm:p-7 rounded-3xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-primary/40 transition-all duration-300 backdrop-blur-md flex flex-col justify-between group">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
                    <Clock size={24} />
                  </div>
                  <h3 className="font-heading text-base sm:text-lg text-white tracking-wide mb-2 group-hover:text-primary transition-colors">
                    {isEn ? 'Fast Production & 100% Guarantee' : 'Produksi Cepat & Garansi 100%'}
                  </h3>
                  <p className="text-zinc-400 text-xs sm:text-[13px] leading-relaxed">
                    {isEn
                      ? 'Standard turnaround time of 2-5 business days. Every single piece is inspected with strict QC and protected by our 100% reprint/refund guarantee.'
                      : 'Estimasi pengerjaan cepat 2-5 hari kerja. Melalui 3 tahap Quality Control ketat dengan Garansi 100% ganti baru jika ada cacat cetak atau kain rusak.'}
                  </p>
                </div>
                <div className="pt-4 mt-4 border-t border-white/5">
                  <span className="text-[11px] font-semibold text-primary inline-flex items-center gap-1">
                    <Check size={12} /> {isEn ? 'Garansi Kualitas Bebas Cacat' : 'Garansi Cacat Produksi'}
                  </span>
                </div>
              </div>
            </ScrollReveal>
          </div>

          {/* Coverage Areas & Local Context Box */}
          <ScrollReveal direction="up" delay={200}>
            <div className={`p-6 sm:p-8 rounded-3xl border backdrop-blur-xl transition-colors ${
              isLight
                ? 'bg-gradient-to-br from-pink-50 via-white to-purple-50 border-slate-200 shadow-xl shadow-slate-900/5'
                : 'bg-gradient-to-r from-purple-950/30 via-black/40 to-primary/15 border-white/10'
            }`}>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-8 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                    <MapPin size={16} />
                    <span>{isEn ? 'Coverage & Service Areas' : 'Wilayah Jangkauan Layanan Sablon Cikarang'}</span>
                  </div>
                  <h3 className="font-heading text-xl sm:text-2xl text-white tracking-wide">
                    {isEn
                      ? 'Serving Cikarang, Industrial Parks & Bekasi Regency'
                      : 'Melayani Pemesanan se-Cikarang, Kawasan Industri & Sekitarnya'}
                  </h3>
                  <p className="text-zinc-300 text-xs sm:text-sm leading-relaxed">
                    {isEn
                      ? 'Dreamcatcher provides pickup, delivery, and express courier shipments to businesses, communities, and individuals across all Cikarang districts:'
                      : 'Dreamcatcher siap melayani pengiriman pesanan kaos sablon dan konveksi langsung ke alamat Anda dengan opsi pengiriman instan, sameday, maupun kargo hemat untuk seluruh area:'}
                  </p>

                  {/* Area Pills */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {[
                      'Cikarang Selatan',
                      'Cikarang Utara',
                      'Cikarang Barat',
                      'Cikarang Timur',
                      'Cikarang Pusat',
                      'Lippo Cikarang',
                      'Kawasan Industri Jababeka',
                      'Kawasan EJIP & MM2100',
                      'Delta Silicon & GIIC',
                      'Cibarusah & Sekitarnya'
                    ].map((loc, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-medium bg-white/5 border border-white/10 text-zinc-300 hover:border-primary/40 hover:text-white transition-colors"
                      >
                        <MapPin size={12} className="text-primary shrink-0" />
                        <span>{loc}</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3 justify-center">
                  <Link
                    to="/layanan/kaos"
                    className="btn-gradient-primary py-3.5 px-6 text-xs font-bold tracking-wider text-center shadow-lg shadow-primary/25 hover:scale-105 transition-transform"
                  >
                    <span>{isEn ? 'Order Custom T-Shirts' : 'Mulai Pesan Kaos Custom'}</span>
                    <ArrowRight className="w-4 h-4 ml-1 inline" />
                  </Link>
                  <Link
                    to="/pricelist"
                    className="btn-glass py-3.5 px-6 text-xs font-semibold tracking-wider text-center hover:border-primary/50 transition-all"
                  >
                    <span>{isEn ? 'View Pricing & Specs' : 'Cek Daftar Harga Sablon'}</span>
                  </Link>
                  <a
                    href={getWhatsAppUrl('general')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`py-3.5 px-6 rounded-xl border text-xs font-semibold tracking-wider text-center transition-all flex items-center justify-center gap-2 ${
                      isLight
                        ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white shadow-md shadow-emerald-600/20'
                        : 'bg-emerald-600/20 hover:bg-emerald-600/30 border-emerald-500/40 text-emerald-300 hover:text-white'
                    }`}
                  >
                    <MessageCircle size={15} />
                    <span>{isEn ? 'Consultation on WhatsApp' : 'Konsultasi Desain & Bahan'}</span>
                  </a>
                </div>
              </div>

              {/* Natural SEO Internal Links Navigation Strip */}
              <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
                <span className="font-semibold text-zinc-300">{isEn ? 'Explore Dreamcatcher:' : 'Jelajahi Layanan Kami:'}</span>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Link to="/layanan" className="hover:text-primary transition-colors underline-offset-4 hover:underline">
                    {isEn ? 'All Screen Printing Services' : 'Lihat Layanan Sablon Kaos'}
                  </Link>
                  <span>•</span>
                  <Link to="/produk" className="hover:text-primary transition-colors underline-offset-4 hover:underline">
                    {isEn ? 'Custom T-Shirt Catalog' : 'Jelajahi Produk Kaos Custom'}
                  </Link>
                  <span>•</span>
                  <Link to="/design-studio" className="hover:text-primary transition-colors underline-offset-4 hover:underline">
                    {isEn ? 'AI Design Studio & 3D Mockup' : 'Studio Desain Kaos AI'}
                  </Link>
                  <span>•</span>
                  <Link to="/about" className="hover:text-primary transition-colors underline-offset-4 hover:underline">
                    {isEn ? 'About Our Cikarang Workshop' : 'Tentang Workshop Dreamcatcher'}
                  </Link>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ==================== PORTFOLIO SHOWCASE ==================== */}
      <section id="portfolio" className="px-[5%] py-24 relative bg-[#120b16]">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <ScrollReveal>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-wider mb-3">
                {t('portfolio.badge', 'Karya Terbaik')}
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl lg:text-[34px] text-white tracking-wide leading-tight">
                {t('portfolio.title', 'HASIL PORTFOLIO')}
              </h2>
              <div className="w-16 h-1 bg-gradient-to-r from-primary to-[#ff60a8] rounded-full mx-auto my-4" />
              <p className="text-zinc-400 text-xs sm:text-sm leading-relaxed">
                {t('portfolio.subtitle', 'Bukti kualitas nyata sablon DTF, plastisol, dan bordir yang telah dipercaya oleh berbagai komunitas dan brand.')}
              </p>
            </ScrollReveal>
          </div>

          {loading ? (
            <div className="py-16 flex justify-center"><Spinner size="lg" /></div>
          ) : (
            <PortfolioCarousel portfolios={portfolios} />
          )}
        </div>
      </section>

      {/* ==================== TESTIMONIALS ==================== */}
      <section className="px-[5%] py-24 relative bg-[#150d1a] overflow-hidden">
        {/* Ambient background glows */}
        <div className="ambient-glow bg-primary/10 w-96 h-96 -top-24 -left-24 pointer-events-none" />
        <div className="ambient-glow bg-purple-600/10 w-96 h-96 -bottom-24 -right-24 pointer-events-none" />

        <div className="max-w-7xl mx-auto relative z-10">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <ScrollReveal>
              <div className="inline-flex items-center px-3.5 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-wider mb-3">
                {t('testimonials.badge', 'Kepuasan Pelanggan')}
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl lg:text-[34px] text-white tracking-wide leading-tight">
                {t('testimonials.title', 'KATA MEREKA')}
              </h2>
              <div className="w-16 h-1 bg-gradient-to-r from-primary to-[#ff60a8] rounded-full mx-auto my-4" />
              <p className="text-zinc-400 text-xs sm:text-sm leading-relaxed">
                {t('testimonials.subtitle', 'Ulasan jujur dari pelanggan setia Dreamcatcher tentang kualitas sablon presisi, bahan premium, dan ketepatan waktu kami.')}
              </p>

              {/* Social Proof Metric Pill */}
              <div className="inline-flex items-center gap-3 mt-5 px-4 py-2 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md">
                <div className="flex text-amber-400 text-xs">
                  {'★★★★★'}
                </div>
                <span className="text-white text-xs font-bold font-heading">4.9 / 5.0</span>
                <span className="text-zinc-500 text-xs">•</span>
                <span className="text-zinc-300 text-xs font-medium">{t('testimonials.verifiedReviews', '500+ Ulasan Terverifikasi')}</span>
              </div>
            </ScrollReveal>
          </div>

          <TestimonialCarousel testimonials={testimonials} />
        </div>
      </section>

      {/* ==================== FAQ ACCORDION ==================== */}
      <section id="faq" className={`px-[5%] py-20 relative transition-colors duration-300 ${
        isLight ? 'bg-slate-50 border-t border-slate-200/70 text-slate-900' : 'bg-[#120b16] border-t border-white/5 text-white'
      }`}>
        <div className="max-w-6xl mx-auto">
          {/* Section Header */}
          <div className="text-center max-w-2xl mx-auto mb-9">
            <ScrollReveal>
              <div className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider mb-2.5 border ${
                isLight ? 'bg-primary/10 text-primary border-primary/20' : 'bg-primary/15 text-primary border-primary/25'
              }`}>
                <HelpCircle size={13} className="text-primary" />
                <span>{t('faq.badge', 'Pusat Bantuan & Pertanyaan')}</span>
              </div>
              <h2 className={`font-heading text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-wide sm:tracking-wider mb-3 ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}>
                FREQUENTLY ASKED <span className="text-primary">QUESTIONS</span>
              </h2>
              <p className={`text-xs sm:text-sm leading-relaxed max-w-lg mx-auto ${
                isLight ? 'text-slate-600' : 'text-zinc-400'
              }`}>
                {t('faq.subtitle', 'Jawaban lengkap, jelas, dan transparan seputar proses sablon, batas minimal order, generator AI, garansi retur, hingga pengiriman.')}
              </p>
            </ScrollReveal>

            {/* Quick Search Input */}
            <ScrollReveal direction="up" delay={100}>
              <div className="mt-6 max-w-md mx-auto relative">
                <div className="relative flex items-center">
                  <Search className={`absolute left-3.5 w-4 h-4 pointer-events-none ${isLight ? 'text-slate-400' : 'text-zinc-500'}`} />
                  <input
                    type="text"
                    value={faqSearch}
                    onChange={(e) => setFaqSearch(e.target.value)}
                    placeholder={t('faq.searchPlaceholder', 'Cari pertanyaan sablon, DP, minimal order, AI...')}
                    className={`w-full pl-10 pr-9 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:border-primary transition-all ${
                      isLight
                        ? 'bg-white border-slate-200 text-slate-800 placeholder-slate-400 shadow-sm focus:ring-2 focus:ring-primary/10'
                        : 'bg-white/[0.04] border-white/10 text-white placeholder-zinc-500 focus:ring-2 focus:ring-primary/20'
                    }`}
                  />
                  {faqSearch && (
                    <button
                      type="button"
                      onClick={() => setFaqSearch('')}
                      className={`absolute right-2.5 p-1 rounded-lg transition-colors ${
                        isLight ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-100' : 'text-zinc-400 hover:text-white hover:bg-white/10'
                      }`}
                      title={isEn ? 'Clear search' : 'Hapus pencarian'}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </ScrollReveal>
          </div>

          {/* FAQ Accordion Grid or Empty State */}
          {filteredFAQs.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-w-5xl mx-auto items-start">
              {filteredFAQs.map((faq, index) => (
                <ScrollReveal key={faq.id} direction="up" delay={index * 30}>
                  <FAQItem
                    faq={faq}
                    index={index}
                    isOpen={openFAQ === faq.id}
                    onToggle={() => setOpenFAQ(openFAQ === faq.id ? null : faq.id)}
                    language={language}
                    isLight={isLight}
                  />
                </ScrollReveal>
              ))}
            </div>
          ) : (
            <div className={`max-w-md mx-auto text-center py-10 px-6 rounded-2xl border ${
              isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-white/[0.02] border-white/10'
            }`}>
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center mx-auto mb-2.5 ${
                isLight ? 'bg-slate-100 text-slate-400' : 'bg-white/5 text-zinc-400'
              }`}>
                <Search size={20} />
              </div>
              <p className={`font-heading text-base font-bold tracking-[1.5px] mb-1 ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}>
                {t('faq.emptyTitle', 'Pertanyaan Tidak Ditemukan')}
              </p>
              <p className={`text-xs mb-3.5 ${
                isLight ? 'text-slate-500' : 'text-zinc-400'
              }`}>
                {t('faq.emptyDesc', 'Tidak ada FAQ yang cocok dengan kata kunci')} &quot;{faqSearch}&quot;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFaqSearch('');
                }}
                className="px-3.5 py-1.5 rounded-xl bg-primary hover:brightness-110 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
              >
                {t('faq.resetBtn', 'Reset Filter Pencarian')}
              </button>
            </div>
          )}

          {/* Need More Help Consultation Prompt */}
          <ScrollReveal direction="up" delay={200}>
            <div className={`mt-12 max-w-3xl mx-auto p-5 sm:p-6 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left transition-all ${
              isLight
                ? 'bg-white border-slate-200/90 shadow-sm'
                : 'bg-white/[0.025] border-white/10'
            }`}>
              <div className="flex items-center gap-3.5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  isLight
                    ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                    : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                }`}>
                  <Headphones size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2 justify-center sm:justify-start mb-0.5">
                    <p className={`text-xs sm:text-sm font-bold leading-tight m-0 ${
                      isLight ? 'text-slate-900' : 'text-white'
                    }`}>
                      {t('faq.helpTitle', 'Butuh Bantuan atau Custom Order Khusus?')}
                    </p>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      isLight
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                        : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    }`}>
                      {t('faq.helpLive', 'Live CS')}
                    </span>
                  </div>
                  <p className={`text-xs mt-0.5 m-0 ${
                    isLight ? 'text-slate-500' : 'text-zinc-400'
                  }`}>
                    {t('faq.helpDesc', 'Konsultasikan detail bahan, sampel ukuran, atau penawaran harga khusus bersama CS kami 24/7.')}
                  </p>
                </div>
              </div>

              <a
                href={getWhatsAppUrl('general')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition-all no-underline shrink-0 active:scale-95"
              >
                <MessageCircle size={15} />
                <span>{t('faq.chatBtn', 'Chat Customer Support')}</span>
              </a>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ==================== FINAL BOTTOM CTA ==================== */}
      <section className={`px-[5%] py-20 relative text-center transition-colors duration-300 ${
        isLight ? 'bg-slate-50' : 'bg-gradient-to-b from-[#150d1a] to-[#0c070f]'
      }`}>
        <div className={`max-w-4xl mx-auto relative rounded-3xl p-10 sm:p-16 border shadow-2xl backdrop-blur-xl ${
          isLight
            ? 'bg-gradient-to-r from-pink-50 via-purple-50 to-pink-50 border-primary/30 shadow-primary/10'
            : 'bg-gradient-to-r from-primary/20 via-purple-900/20 to-primary/20 border-primary/40'
        }`}>
          <div className="pointer-events-none absolute inset-0 bg-primary/5 rounded-3xl" />
          <h2 className={`font-heading text-2xl sm:text-3xl lg:text-[34px] tracking-wide mb-4 ${
            isLight ? 'text-slate-900' : 'text-white'
          }`}>
            {t('cta.title', 'WUJUDKAN APPAREL CUSTOM SESUAI KONSEP DESAINMU')}
          </h2>
          <p className={`text-xs sm:text-sm max-w-xl mx-auto mb-8 leading-relaxed ${
            isLight ? 'text-slate-600' : 'text-zinc-300'
          }`}>
            {t('cta.subtitle', 'Nikmati kemudahan eksplorasi desain, visualisasi mockup presisi, dan hasil produksi konveksi terpercaya bersama Dreamcatcher.')}
          </p>
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <Link
              to="/layanan"
              className="btn-gradient-primary py-4 px-9 text-sm font-bold tracking-wider hover:scale-105 active:scale-95 transition-transform"
            >
              <span>{t('cta.orderBtn', 'Mulai Custom Apparel')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href={getWhatsAppUrl('general')}
              target="_blank"
              rel="noopener noreferrer"
              className={`py-4 px-7 rounded-2xl text-sm font-semibold tracking-wider transition-all flex items-center justify-center gap-2 border ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-800 hover:border-primary/50 hover:text-primary shadow-sm'
                  : 'btn-glass hover:border-primary/50'
              }`}
            >
              <MessageCircle size={16} className="text-emerald-500" />
              <span>{t('cta.waBtn', 'Konsultasi WhatsApp')}</span>
            </a>
          </div>
        </div>
      </section>

      <Footer />
      <ScrollToTop />
    </div>
  );
}

