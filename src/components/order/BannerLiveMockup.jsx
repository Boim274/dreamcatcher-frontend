import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Image as ImageIcon, Layers, ZoomIn, ZoomOut, RotateCcw, X, MoveHorizontal, MoveVertical } from 'lucide-react';
import {
  BANNER_MATERIAL,
  BANNER_ORIENTATIONS,
  calculateBannerAreaSqm,
  formatBannerArea,
  parsePositiveBannerNumber,
} from '../../utils/bannerPricing';

/**
 * Realistic, responsive Flexi vinyl banner live mockup preview.
 * Supports Horizontal (Ke Samping) and Vertical (Lurus Ke Bawah) orientations,
 * preserves exact proportional aspect ratio, and provides an interactive Zoom Lightbox (50%-300%).
 */
export default function BannerLiveMockup({
  lengthCm,
  widthCm,
  orientation = BANNER_ORIENTATIONS.LANDSCAPE,
  imageUrl,
  fileName,
  material = BANNER_MATERIAL,
  compact = false,
  isLight = false,
  language = 'id',
}) {
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomPct, setZoomPct] = useState(120);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setZoomOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomOpen]);

  const isPortrait = orientation === BANNER_ORIENTATIONS.PORTRAIT;
  const fallbackL = isPortrait ? 80 : 200;
  const fallbackW = isPortrait ? 200 : 100;

  const parsedL = parsePositiveBannerNumber(lengthCm);
  const parsedW = parsePositiveBannerNumber(widthCm);
  const hasValidDims = parsedL > 0 && parsedW > 0;

  const safeL = parsedL || fallbackL;
  const safeW = parsedW || fallbackW;
  const areaSqm = hasValidDims ? calculateBannerAreaSqm(safeL, safeW) : 0;
  const isActuallyPortrait = safeW > safeL || (safeW === safeL && isPortrait);

  const STAGE_RATIO = isActuallyPortrait ? 1.15 : 1.55;
  const bannerRatio = safeL / safeW;
  const isWiderThanStage = bannerRatio >= STAGE_RATIO;

  const eyeletCols = bannerRatio >= 2.2 ? 4 : bannerRatio >= 1.2 ? 3 : 2;
  const eyeletXPositions = Array.from({ length: eyeletCols }, (_, i) =>
    eyeletCols === 2 ? (i === 0 ? 4 : 96) : (i / (eyeletCols - 1)) * 92 + 4
  );

  // Reusable stretched Flexi banner sheet component used in both inline card and Zoom modal
  const renderBannerSheet = (isZoomModal = false) => (
    <div
      className={`relative bg-white rounded-[4px] ring-1 ring-black/20 overflow-hidden flex items-center justify-center transition-all duration-300 ${
        isZoomModal ? 'shadow-[0_24px_64px_rgba(0,0,0,0.65)]' : 'shadow-[0_18px_42px_rgba(0,0,0,0.45)]'
      }`}
      style={
        isZoomModal
          ? {
              aspectRatio: `${safeL} / ${safeW}`,
              width: isWiderThanStage
                ? `${Math.round(580 * (zoomPct / 100))}px`
                : 'auto',
              height: isWiderThanStage
                ? 'auto'
                : `${Math.round(520 * (zoomPct / 100))}px`,
            }
          : {
              aspectRatio: `${safeL} / ${safeW}`,
              width: isWiderThanStage ? '94%' : 'auto',
              height: isWiderThanStage ? 'auto' : '94%',
              maxWidth: '94%',
              maxHeight: '94%',
            }
      }
    >
      {/* Vinyl Woven Micro-Texture Overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.06] z-10"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, #000 0px, #000 1px, transparent 1px, transparent 4px), repeating-linear-gradient(90deg, #000 0px, #000 1px, transparent 1px, transparent 4px)',
        }}
      />

      {/* Welded Hem Border (Lipatan Pinggir Banner) */}
      <div className="absolute inset-[3px] border border-dashed border-slate-400/35 rounded-[2px] pointer-events-none z-10" />

      {/* Artwork Image OR Placeholder */}
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={fileName || 'Mockup Desain Banner'}
          className="w-full h-full object-contain relative z-0 transition-opacity duration-300 select-none"
          draggable={false}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center text-center p-3 bg-gradient-to-br from-slate-50 via-white to-slate-100 text-slate-500">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center mb-2">
            <ImageIcon size={20} />
          </div>
          <p className="text-[11px] sm:text-xs font-bold text-slate-700 leading-tight">
            {language === 'en' ? 'Flexi Banner Canvas' : 'Area Cetak Flexi Banner'}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5 font-mono">
            {hasValidDims ? `${safeL} × ${safeW} cm` : `${fallbackL} × ${fallbackW} cm`}
          </p>
          {!compact && (
            <p className="text-[10px] text-slate-400 mt-1 max-w-[200px]">
              {language === 'en'
                ? 'Upload PNG/JPG/JPEG design to see live preview here'
                : 'Upload desain PNG/JPG/JPEG untuk melihat preview di sini'}
            </p>
          )}
        </div>
      )}

      {/* Top & Bottom Metal Grommets (Mata Ayam) */}
      {eyeletXPositions.map((leftPct, idx) => (
        <span
          key={`top-${idx}`}
          title={language === 'en' ? 'Metal Eyelet' : 'Eyelet / Mata Ayam'}
          className="absolute top-[5px] -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-gradient-to-b from-zinc-200 to-zinc-500 ring-1 ring-zinc-700/60 shadow-sm flex items-center justify-center pointer-events-none z-20"
          style={{ left: `${leftPct}%` }}
        >
          <span className="w-1 h-1 rounded-full bg-zinc-800" />
        </span>
      ))}
      {eyeletXPositions.map((leftPct, idx) => (
        <span
          key={`bot-${idx}`}
          title={language === 'en' ? 'Metal Eyelet' : 'Eyelet / Mata Ayam'}
          className="absolute bottom-[5px] -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-gradient-to-b from-zinc-200 to-zinc-500 ring-1 ring-zinc-700/60 shadow-sm flex items-center justify-center pointer-events-none z-20"
          style={{ left: `${leftPct}%` }}
        >
          <span className="w-1 h-1 rounded-full bg-zinc-800" />
        </span>
      ))}

      {/* Middle Edge Eyelets for Tall Vertical Banners */}
      {isActuallyPortrait && (
        <>
          <span className="absolute left-[5px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-gradient-to-b from-zinc-200 to-zinc-500 ring-1 ring-zinc-700/60 shadow-sm flex items-center justify-center pointer-events-none z-20">
            <span className="w-1 h-1 rounded-full bg-zinc-800" />
          </span>
          <span className="absolute right-[5px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-gradient-to-b from-zinc-200 to-zinc-500 ring-1 ring-zinc-700/60 shadow-sm flex items-center justify-center pointer-events-none z-20">
            <span className="w-1 h-1 rounded-full bg-zinc-800" />
          </span>
        </>
      )}

      {/* Subtle Lighting Highlight Across Stretched Vinyl */}
      <div
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          background:
            'linear-gradient(125deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 42%, rgba(0,0,0,0.06) 100%)',
        }}
      />
    </div>
  );

  return (
    <div
      className={`rounded-2xl border overflow-hidden transition-colors ${
        isLight
          ? 'bg-slate-100/90 border-slate-200 text-slate-800'
          : 'bg-[#0b0710]/90 border-white/10 text-white'
      }`}
    >
      {/* Top Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b ${
          isLight ? 'bg-white border-slate-200' : 'bg-white/[0.03] border-white/10'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="w-7 h-7 rounded-lg bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
            <Maximize2 size={13} />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary leading-none">
              {language === 'en' ? 'Live Banner Mockup' : 'Live Mockup Banner'}
            </p>
            <p className={`text-[11px] mt-1 leading-snug ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
              {isActuallyPortrait
                ? (language === 'en' ? 'Vertical (Standing) Flexi preview' : 'Preview banner lurus ke bawah (Vertikal)')
                : (language === 'en' ? 'Horizontal (Wide) Flexi preview' : 'Preview banner lurus ke samping (Horizontal)')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <span
            className={`text-[10px] font-mono font-bold px-2 py-1 rounded-full border ${
              isLight
                ? 'bg-slate-100 border-slate-200 text-slate-700'
                : 'bg-white/5 border-white/10 text-zinc-200'
            }`}
          >
            {hasValidDims ? `${safeL} × ${safeW} cm` : `${fallbackL} × ${fallbackW} cm`}
          </span>
          {hasValidDims && (
            <span className="text-[10px] font-mono font-bold px-2 py-1 rounded-full bg-primary/15 border border-primary/25 text-primary">
              {formatBannerArea(areaSqm, language)} m²
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setZoomPct(120);
              setZoomOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary text-white text-[10px] font-bold shadow-sm shadow-primary/30 hover:brightness-110 transition-all cursor-pointer"
          >
            <ZoomIn size={12} />
            <span>{language === 'en' ? 'Zoom Mockup' : 'Zoom Mockup'}</span>
          </button>
        </div>
      </div>

      {/* Canvas Stage */}
      <div className={`relative ${compact ? 'p-4 sm:p-5' : 'p-5 sm:p-8'}`}>
        <div
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage: isLight
              ? 'radial-gradient(circle at 1px 1px, rgba(15,23,42,0.16) 1px, transparent 0)'
              : 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.14) 1px, transparent 0)',
            backgroundSize: '18px 18px',
          }}
        />

        <div className="relative z-10 flex flex-col items-center">
          {/* Top Horizontal Dimension Label */}
          <div className="flex items-center gap-2 mb-2 text-[11px] font-mono font-semibold text-primary">
            <span className="h-[1px] w-6 bg-primary/40" />
            <span className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20">
              {language === 'en' ? 'Width' : 'Ke Samping'}: {hasValidDims ? `${safeL} cm` : '—'}
            </span>
            <span className="h-[1px] w-6 bg-primary/40" />
          </div>

          {/* Clickable Viewport Stage */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              setZoomPct(120);
              setZoomOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setZoomPct(120);
                setZoomOpen(true);
              }
            }}
            title={language === 'en' ? 'Click to zoom mockup' : 'Klik untuk memperbesar (Zoom) mockup'}
            className="w-full flex items-center justify-center gap-2 sm:gap-3 group cursor-zoom-in"
          >
            <div
              className="w-full flex items-center justify-center relative"
              style={{
                aspectRatio: compact
                  ? (isActuallyPortrait ? '4 / 5' : '16 / 9')
                  : (isActuallyPortrait ? '1 / 1' : '16 / 10'),
                maxHeight: compact ? '260px' : '400px',
              }}
            >
              {renderBannerSheet(false)}

              {/* Subtle Hover Zoom Indicator */}
              <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-full bg-black/75 text-white text-[11px] font-semibold flex items-center gap-1.5 backdrop-blur-md border border-white/15 shadow-lg">
                <ZoomIn size={13} className="text-primary" />
                <span>{language === 'en' ? 'Click to Zoom Preview' : 'Klik untuk Zoom Mockup'}</span>
              </div>
            </div>

            {/* Right Vertical Dimension Label */}
            <div className="shrink-0 flex flex-col items-center gap-1 text-[10px] font-mono font-semibold text-primary">
              <span className="w-[1px] h-5 bg-primary/40" />
              <span className="px-1.5 py-1 rounded-md bg-primary/10 border border-primary/20 whitespace-nowrap [writing-mode:vertical-rl] rotate-180">
                {language === 'en' ? 'Height' : 'Ke Bawah'}: {hasValidDims ? `${safeW} cm` : '—'}
              </span>
              <span className="w-[1px] h-5 bg-primary/40" />
            </div>
          </div>

          {/* Bottom Material & Finishing Metadata */}
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 text-[10px]">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-medium ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-600'
                  : 'bg-white/5 border-white/10 text-zinc-300'
              }`}
            >
              {isActuallyPortrait ? <MoveVertical size={11} className="text-primary" /> : <MoveHorizontal size={11} className="text-primary" />}
              <span>
                {isActuallyPortrait
                  ? (language === 'en' ? 'Vertical (Portrait)' : 'Lurus ke Bawah')
                  : (language === 'en' ? 'Horizontal (Landscape)' : 'Lurus ke Samping')}
              </span>
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-medium ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-600'
                  : 'bg-white/5 border-white/10 text-zinc-300'
              }`}
            >
              <Layers size={11} className="text-primary" />
              <span>{material}</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-medium ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-600'
                  : 'bg-white/5 border-white/10 text-zinc-300'
              }`}
            >
              <span>
                {language === 'en' ? 'Finishing: Eyelets + Hem' : 'Finishing: Mata Ayam + Lipat Pinggir'}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Fullscreen Zoom Mockup Modal */}
      {zoomOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex flex-col p-3 sm:p-6 animate-fade-in"
          onClick={() => setZoomOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={language === 'en' ? 'Zoom Banner Mockup' : 'Zoom Mockup Banner'}
        >
          {/* Top Toolbar inside Modal */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl mx-auto mb-3 rounded-2xl bg-[#180f1e]/95 border border-white/15 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-white shadow-xl"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-primary/20 border border-primary/35 text-primary flex items-center justify-center shrink-0">
                <ZoomIn size={16} />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-bold tracking-wide text-white truncate">
                  {language === 'en' ? 'ZOOM MOCKUP BANNER' : 'ZOOM MOCKUP BANNER'}
                </h3>
                <p className="text-[11px] font-mono text-zinc-400 truncate">
                  {safeL} × {safeW} cm ({hasValidDims ? `${formatBannerArea(areaSqm, language)} m²` : 'Preview'}) •{' '}
                  {isActuallyPortrait
                    ? (language === 'en' ? 'Vertical' : 'Lurus ke Bawah')
                    : (language === 'en' ? 'Horizontal' : 'Lurus ke Samping')}{' '}
                  • {material}
                </p>
              </div>
            </div>

            {/* Zoom Controls (-, slider, +, 100%, Close) */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setZoomPct((p) => Math.max(50, p - 25))}
                disabled={zoomPct <= 50}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white flex items-center justify-center cursor-pointer transition-colors"
                aria-label={language === 'en' ? 'Zoom out' : 'Perkecil'}
              >
                <ZoomOut size={16} />
              </button>

              <input
                type="range"
                min="50"
                max="300"
                step="10"
                value={zoomPct}
                onChange={(e) => setZoomPct(Number(e.target.value))}
                className="w-24 sm:w-32 accent-primary cursor-pointer"
                aria-label="Zoom Percentage"
              />

              <span className="text-xs font-mono font-bold w-12 text-center text-primary">
                {zoomPct}%
              </span>

              <button
                type="button"
                onClick={() => setZoomPct((p) => Math.min(300, p + 25))}
                disabled={zoomPct >= 300}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white flex items-center justify-center cursor-pointer transition-colors"
                aria-label={language === 'en' ? 'Zoom in' : 'Perbesar'}
              >
                <ZoomIn size={16} />
              </button>

              <button
                type="button"
                onClick={() => setZoomPct(100)}
                className="px-2.5 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-zinc-200 flex items-center gap-1 cursor-pointer transition-colors"
                title="Reset 100%"
              >
                <RotateCcw size={13} />
                <span>100%</span>
              </button>

              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="w-9 h-9 rounded-xl bg-pink-500/20 border border-pink-500/35 text-pink-300 hover:bg-pink-500 hover:text-white flex items-center justify-center cursor-pointer transition-colors ml-1"
                aria-label={language === 'en' ? 'Close' : 'Tutup'}
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Scrollable Zoom Viewport */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex-1 w-full max-w-5xl mx-auto rounded-2xl border border-white/10 bg-[#0d0812]/95 overflow-auto p-6 sm:p-10 flex items-center justify-center"
            style={{
              backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.12) 1px, transparent 0)',
              backgroundSize: '20px 20px',
            }}
          >
            <div className="m-auto flex flex-col items-center">
              <div className="mb-3 px-3 py-1 rounded-full bg-primary/15 border border-primary/30 text-primary text-xs font-mono font-bold">
                {language === 'en' ? 'Width' : 'Ke Samping'}: {safeL} cm × {language === 'en' ? 'Height' : 'Ke Bawah'}: {safeW} cm
              </div>
              {renderBannerSheet(true)}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
