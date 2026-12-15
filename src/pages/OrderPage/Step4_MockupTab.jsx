import { useState, useEffect, useRef } from 'react';
import { Lock, RotateCw, Pause, ZoomIn, ZoomOut, RotateCcw, Image as ImageIcon, Layers } from 'lucide-react';
import { useLanguageStore } from '../../store/languageStore';
import { useThemeStore } from '../../store/themeStore';
import ShirtRenderer from '../../components/design-studio/ShirtRenderer';
import { getImageUrl } from '../../utils/getImageUrl';
import { PRINT_SIZES, PRINT_POSITIONS, resolveShirtColorHex } from '../../constants/printPlacements';

const COLOR_HEX_LABELS = [
  { label: 'Putih', hex: '#ffffff' },
  { label: 'Hitam', hex: '#141417' },
  { label: 'Abu-abu', hex: '#8c929c' },
  { label: 'Navy', hex: '#172554' },
  { label: 'Merah', hex: '#dc2626' },
  { label: 'Maroon', hex: '#7f1d1d' },
  { label: 'Biru Royal', hex: '#2563eb' },
  { label: 'Biru Muda', hex: '#60a5fa' },
  { label: 'Hijau Army', hex: '#4a5c3a' },
  { label: 'Hijau Botol', hex: '#166534' },
  { label: 'Kuning', hex: '#eab308' },
  { label: 'Orange', hex: '#f97316' },
  { label: 'Cream', hex: '#fef3c7' },
  { label: 'Coklat', hex: '#6b4226' },
  { label: 'Ungu', hex: '#7c3aed' },
  { label: 'Pink', hex: '#ec4899' },
];

const getViewPresets = (language) => [
  { id: 'front', label: language === 'en' ? 'Front' : 'Depan', angle: 0 },
  { id: 'left', label: language === 'en' ? 'Left' : 'Kiri', angle: 90 },
  { id: 'back', label: language === 'en' ? 'Back' : 'Belakang', angle: 180 },
  { id: 'right', label: language === 'en' ? 'Right' : 'Kanan', angle: 270 },
];

const ZOOM_MIN = 0.55;
const ZOOM_MAX = 2.5;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function resolveDesignUrl(url) {
  if (!url) return null;
  if (url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  return getImageUrl(url);
}

function normalizePositionId(id) {
  if (!id) return null;
  return String(id).trim().toLowerCase().replace(/_/g, '-');
}

function isBackPosition(positionId) {
  return ['standar-belakang', 'punggung-atas'].includes(positionId);
}

function angleForPosition(positionId) {
  if (positionId === 'lengan-kiri') return 90;
  if (positionId === 'lengan-kanan') return 270;
  if (isBackPosition(positionId)) return 180;
  return 0;
}

function parseSizeCm(area) {
  const raw = String(area?.printSize || '').trim();
  const lower = raw.toLowerCase();

  if (lower.includes('custom')) {
    const w = parseFloat(area?.customWidth);
    const h = parseFloat(area?.customHeight);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      return { widthCm: w, heightCm: h };
    }
    const inlineMatch = lower.match(/(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)/);
    if (inlineMatch) {
      return { widthCm: parseFloat(inlineMatch[1]), heightCm: parseFloat(inlineMatch[2]) };
    }
    return { widthCm: 20, heightCm: 13 };
  }

  const presetAlias = PRINT_SIZES.find((s) => s.id === lower);
  if (presetAlias) {
    return { widthCm: presetAlias.widthCm, heightCm: presetAlias.heightCm };
  }

  const m = lower.match(/(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)/);
  if (m) {
    return { widthCm: parseFloat(m[1]), heightCm: parseFloat(m[2]) };
  }

  return { widthCm: 20, heightCm: 13 };
}

function formatSizeDisplay(area, language) {
  const raw = String(area?.printSize || '').trim();
  const lower = raw.toLowerCase();
  const dims = parseSizeCm(area);
  if (!dims) return '-';
  const tagMap = { '20x13': 'A5', '28x20': 'A4', '28x40': 'A3', a5: 'A5', a4: 'A4', a3: 'A3' };
  if (lower.includes('custom')) {
    return `${dims.widthCm} × ${dims.heightCm} cm (${language === 'en' ? 'Custom' : 'Kustom'})`;
  }
  const tag = tagMap[lower];
  return tag ? `${dims.widthCm} × ${dims.heightCm} cm (${tag})` : `${dims.widthCm} × ${dims.heightCm} cm`;
}

function getPositionLabel(area, index, td) {
  const posId = normalizePositionId(area?.position);
  const found = posId ? PRINT_POSITIONS.find((p) => p.id === posId) : null;
  const label = found?.label || `Area ${index + 1}`;
  return td ? td(label) : label;
}

function createInitialLayer(area, areaIndex) {
  const positionId = normalizePositionId(area?.position) || 'standar-depan';
  const uv = PRINT_POSITIONS.find((p) => p.id === positionId) || PRINT_POSITIONS[0];
  const isBack = isBackPosition(positionId);
  const sizeCm = parseSizeCm(area);

  // Conservative approximate pre-load scale matching typical bodyW (~0.7*spanX / 55cm)
  const fallbackScale = clamp((sizeCm.widthCm / 55) * 0.66, 0.08, 0.5);

  return {
    id: `preview-area-${areaIndex}-${positionId}-${area?.printSize || ''}`,
    areaIndex,
    image: resolveDesignUrl(area?.design?.imageUrl),
    position_x: uv?.uvX ?? 0.5,
    position_y: uv?.uvY ?? 0.45,
    scale: fallbackScale,
    rotation: 0,
    side: isBack ? 'back' : 'front',
    positionId,
    _sizeCm: sizeCm,
    _customWidth: area?.customWidth || '',
    _customHeight: area?.customHeight || '',
  };
}

export default function Step4MockupTab({
  printAreas = [],
  shirtColor = '#ffffff',
  shirtColorName,
  shirtModelName,
  sablonType,
  isLongSleeve = false,
}) {
  const { td, language } = useLanguageStore();
  const { theme } = useThemeStore();
  const isLight = theme === 'light';

  const modelSrc = isLongSleeve ? 'long_sleeve' : 'low_poly';
  const areas = printAreas || [];
  const resolvedHex = resolveShirtColorHex(shirtColorName || shirtColor, shirtColor || '#ffffff');

  const [selectedAreaIndex, setSelectedAreaIndex] = useState(0);
  const [layers, setLayers] = useState([]);
  const [zoom, setZoom] = useState(1);
  const [activeAngle, setActiveAngle] = useState(() => {
    const firstPos = normalizePositionId(areas[0]?.position);
    return angleForPosition(firstPos);
  });
  const [autoRotate, setAutoRotate] = useState(false);
  const [aspectTick, setAspectTick] = useState(0);

  const viewContainerRef = useRef(null);
  const rendererApiRef = useRef(null);
  const spinYRef = useRef(activeAngle);
  const zoomRef = useRef(1);
  const dragRef = useRef(null);
  const aspectMapRef = useRef(new Map());
  const calibratedKeysRef = useRef(new Set());

  // Sync layers strictly to Step 2 position/size + Step 3 uploaded/AI image
  const areasSignature = areas
    .map((a) => `${a.design?.imageUrl || ''}|${a.position || ''}|${a.printSize || ''}|${a.customWidth || ''}|${a.customHeight || ''}`)
    .join('||');

  useEffect(() => {
    calibratedKeysRef.current.clear();
    setLayers(areas.map((area, i) => createInitialLayer(area, i)));
  }, [areasSignature, modelSrc]);

  // Preload natural image aspect ratios so scale fits proportionally inside selected W x H cm
  useEffect(() => {
    let cancelled = false;
    areas.forEach((area) => {
      const url = resolveDesignUrl(area?.design?.imageUrl);
      if (!url || aspectMapRef.current.has(url)) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        const aspect = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1;
        aspectMapRef.current.set(url, aspect);
        setAspectTick((v) => v + 1);
      };
      img.onerror = () => {
        if (!cancelled && !aspectMapRef.current.has(url)) {
          aspectMapRef.current.set(url, 1);
        }
      };
      img.src = url;
    });
    return () => { cancelled = true; };
  }, [areasSignature]);

  // Apply exact 3D garment placement (including sleeve zones) & chosen W x H cm scale once 3D frame + image aspect load
  useEffect(() => {
    const hasImg = layers.some((l) => l.image);
    if (!hasImg) return undefined;

    let cancelled = false;
    let timer = null;

    const tryCalibrate = () => {
      const api = rendererApiRef.current;
      const ff = api?.getFrameFactors?.();
      const zones = api?.getZones?.();
      if (!ff) return false;

      let changed = false;
      setLayers((prev) =>
        prev.map((l) => {
          if (!l.image) return l;
          const imgAspect = aspectMapRef.current.get(l.image) || api?.getLayerMetrics?.(l.id)?.aspect || 1;
          const calKey = `${modelSrc}|${l.id}|${imgAspect.toFixed(3)}`;
          if (calibratedKeysRef.current.has(calKey)) return l;

          calibratedKeysRef.current.add(calKey);
          const posId = l.positionId;
          const uv = PRINT_POSITIONS.find((p) => p.id === posId) || PRINT_POSITIONS[0];
          let posX = uv.uvX;
          let posY = uv.uvY;

          if ((posId === 'lengan-kiri' || posId === 'lengan-kanan') && zones) {
            const z = zones.front?.[posId === 'lengan-kiri' ? 'leftSleeve' : 'rightSleeve'];
            if (z) {
              posX = (((z.minX + z.maxX) / 2) - ff.minX) / (ff.spanX || 1);
              posY = (((z.minY + z.maxY) / 2) - ff.minY) / (ff.spanY || 1);
            }
          } else if (isLongSleeve && (posId === 'dada-kiri' || posId === 'dada-kanan')) {
            // Keep chest pocket logos anchored to torso width rather than outer sleeve span
            const bodyRatio = (ff.bodyW || ff.spanX * 0.52) / (ff.spanX || 1);
            const relFromCenter = (uv.uvX - 0.5) / 0.60;
            posX = 0.5 + relFromCenter * bodyRatio;
          }

          const sizeCm = l._sizeCm || { widthCm: 20, heightCm: 13 };
          const maxWCan = sizeCm.widthCm * ff.factorX;
          const maxHCan = sizeCm.heightCm * ff.factorY;
          const fittedWCan = Math.min(maxWCan, maxHCan * imgAspect);
          const exactScale = clamp(fittedWCan / (ff.spanX || 1), 0.05, 1.5);

          changed = true;
          return {
            ...l,
            position_x: posX,
            position_y: posY,
            scale: exactScale,
          };
        }),
      );
      return changed || layers.every((l) => !l.image || calibratedKeysRef.current.has(`${modelSrc}|${l.id}|${(aspectMapRef.current.get(l.image) || 1).toFixed(3)}`));
    };

    if (tryCalibrate()) return undefined;
    timer = setInterval(() => {
      if (cancelled) return;
      if (tryCalibrate()) clearInterval(timer);
    }, 100);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [layers.length, areasSignature, aspectTick, modelSrc]);

  // Smooth auto-rotate loop when toggled on
  useEffect(() => {
    if (!autoRotate) return undefined;
    let frameId = null;
    const tick = () => {
      if (!dragRef.current) {
        let next = (spinYRef.current + 0.45) % 360;
        if (next < 0) next += 360;
        spinYRef.current = next;
      }
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => {
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [autoRotate]);

  // Wheel = zoom
  useEffect(() => {
    const el = viewContainerRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const next = clamp(zoomRef.current * (e.deltaY > 0 ? 0.92 : 1.08), ZOOM_MIN, ZOOM_MAX);
      zoomRef.current = next;
      setZoom(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const setZoomClamped = (nextVal) => {
    const next = clamp(nextVal, ZOOM_MIN, ZOOM_MAX);
    zoomRef.current = next;
    setZoom(next);
  };

  const setCameraPreset = (angle) => {
    setAutoRotate(false);
    spinYRef.current = angle;
    setActiveAngle(angle);
  };

  // Read-only pointer interaction: dragging anywhere ALWAYS rotates the shirt 360° (never edits decals)
  const handlePointerDown = (e) => {
    setAutoRotate(false);
    dragRef.current = { startX: e.clientX, baseAngle: spinYRef.current };
  };

  const handlePointerMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    let next = (d.baseAngle + (e.clientX - d.startX) * 0.55) % 360;
    if (next < 0) next += 360;
    spinYRef.current = next;
    const nearest = Math.round(next / 90) * 90 % 360;
    if (Math.abs(((next - nearest + 540) % 360) - 180) <= 20) {
      setActiveAngle(nearest);
    } else {
      setActiveAngle(null);
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleSelectArea = (index) => {
    setSelectedAreaIndex(index);
    const posId = normalizePositionId(areas[index]?.position);
    setCameraPreset(angleForPosition(posId));
  };

  const hasDesigns = layers.some((l) => l.image);
  const activeArea = areas[selectedAreaIndex] || areas[0] || {};
  const activeLayer = layers[selectedAreaIndex] || layers[0] || null;
  const resolvedColorLabel =
    shirtColorName ||
    COLOR_HEX_LABELS.find((c) => c.hex.toLowerCase() === resolvedHex.toLowerCase())?.label ||
    (language === 'en' ? 'Selected Color' : 'Sesuai Pilihan');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* LEFT / MAIN STAGE: Spacious Studio 3D Showcase (8 cols) */}
      <div
        className={`lg:col-span-8 relative rounded-2xl overflow-hidden border min-h-[470px] sm:min-h-[560px] flex flex-col ${
          isLight
            ? 'border-slate-300 bg-gradient-to-b from-slate-200 via-slate-100 to-slate-300/90 shadow-inner'
            : 'border-white/10 bg-gradient-to-b from-[#1e122c] via-[#10091a] to-[#1a0f26] shadow-2xl'
        }`}
      >
        {/* Studio Lighting & Cyclorama Ambient Layers */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: isLight
              ? 'radial-gradient(ellipse 68% 58% at 50% 44%, rgba(255,255,255,0.92) 0%, rgba(226,232,240,0.4) 55%, rgba(148,163,184,0.22) 100%)'
              : 'radial-gradient(ellipse 64% 56% at 50% 44%, rgba(255,255,255,0.13) 0%, rgba(236,74,150,0.09) 42%, rgba(9,5,15,0.75) 100%)',
          }}
        />

        {/* Subtle Architectural Floor Perspective & Pedestal Ring */}
        <div className="absolute inset-x-0 bottom-0 h-36 pointer-events-none flex flex-col items-center justify-end pb-9">
          <div
            className="w-[72%] max-w-[340px] h-12 rounded-[100%] relative flex items-center justify-center"
            style={{
              background: isLight
                ? 'radial-gradient(ellipse at center, rgba(15,23,42,0.16) 0%, rgba(15,23,42,0.04) 55%, transparent 75%)'
                : 'radial-gradient(ellipse at center, rgba(0,0,0,0.72) 0%, rgba(236,74,150,0.14) 55%, transparent 75%)',
            }}
          >
            <div
              className={`w-[86%] h-7 rounded-[100%] border ${
                isLight ? 'border-slate-400/30' : 'border-primary/25 shadow-[0_0_24px_rgba(236,74,150,0.16)]'
              }`}
            />
          </div>
        </div>

        {/* Top Bar: View Angle Presets & Auto-Rotate (Zero Overlap) */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-3.5 pt-3.5">
          <div
            className={`inline-flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md ${
              isLight ? 'bg-white/85 border-slate-200 shadow-sm' : 'bg-black/45 border-white/10'
            }`}
          >
            {getViewPresets(language).map((p) => {
              const isActive = activeAngle === p.angle && !autoRotate;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setCameraPreset(p.angle)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-primary text-white shadow-sm'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      : 'text-zinc-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-semibold backdrop-blur-md transition-all cursor-pointer ${
              autoRotate
                ? 'bg-primary text-white border-primary shadow-md shadow-primary/25'
                : isLight
                ? 'bg-white/85 border-slate-200 text-slate-700 hover:border-primary/40 shadow-sm'
                : 'bg-black/45 border-white/10 text-zinc-200 hover:border-primary/50 hover:text-white'
            }`}
          >
            {autoRotate ? <Pause size={13} /> : <RotateCw size={13} />}
            <span>{autoRotate ? (language === 'en' ? 'Stop Spin' : 'Hentikan Putar') : (language === 'en' ? 'Auto Spin' : 'Putar Otomatis')}</span>
          </button>
        </div>

        {/* 3D Interactive Canvas Stage (Read-Only Drag-to-Rotate 360°) */}
        <div
          ref={viewContainerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="flex-1 relative z-10 select-none touch-none cursor-grab active:cursor-grabbing"
        >
          {hasDesigns ? (
            <ShirtRenderer
              containerRef={viewContainerRef}
              staticMode
              shirtColor={resolvedHex}
              designLayers={layers.filter((l) => l.image)}
              selectedLayerId={null}
              rendererApiRef={rendererApiRef}
              modelSrc={modelSrc}
              rotationYRef={spinYRef}
              decalDepthTest
              zoomRef={zoomRef}
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-6 text-center">
              <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center ${
                isLight ? 'bg-white/80 border-slate-200 text-slate-400' : 'bg-white/5 border-white/10 text-zinc-500'
              }`}>
                <ImageIcon size={26} />
              </div>
              <p className={`text-sm font-semibold ${isLight ? 'text-slate-700' : 'text-zinc-200'}`}>
                {language === 'en' ? 'No artwork uploaded yet' : 'Belum ada desain yang dipasang'}
              </p>
              <p className={`text-xs max-w-xs ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                {language === 'en'
                  ? 'Upload your artwork or generate with AI first to inspect the 3D mockup.'
                  : 'Upload file desain atau buat lewat AI Generate terlebih dahulu untuk melihat preview kaos 3D.'}
              </p>
            </div>
          )}
        </div>

        {/* Vertical Zoom Toolbar (Right Edge) */}
        <div className="absolute right-3.5 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoomClamped(zoomRef.current * 1.15)}
            className={`w-9 h-9 flex items-center justify-center rounded-xl border backdrop-blur-md transition-all cursor-pointer ${
              isLight
                ? 'bg-white/85 border-slate-200 text-slate-700 hover:border-primary hover:text-primary shadow-sm'
                : 'bg-black/50 border-white/15 text-zinc-200 hover:border-primary hover:text-white'
            }`}
            title={language === 'en' ? 'Zoom in' : 'Perbesar'}
          >
            <ZoomIn size={15} />
          </button>
          <button
            type="button"
            onClick={() => setZoomClamped(zoomRef.current * 0.87)}
            className={`w-9 h-9 flex items-center justify-center rounded-xl border backdrop-blur-md transition-all cursor-pointer ${
              isLight
                ? 'bg-white/85 border-slate-200 text-slate-700 hover:border-primary hover:text-primary shadow-sm'
                : 'bg-black/50 border-white/15 text-zinc-200 hover:border-primary hover:text-white'
            }`}
            title={language === 'en' ? 'Zoom out' : 'Perkecil'}
          >
            <ZoomOut size={15} />
          </button>
          <button
            type="button"
            onClick={() => setZoomClamped(1)}
            className={`w-9 h-9 flex items-center justify-center rounded-xl border text-[10px] font-bold backdrop-blur-md transition-all cursor-pointer ${
              isLight
                ? 'bg-white/85 border-slate-200 text-slate-700 hover:border-primary hover:text-primary shadow-sm'
                : 'bg-black/50 border-white/15 text-zinc-200 hover:border-primary hover:text-white'
            }`}
            title={language === 'en' ? 'Reset zoom' : 'Reset zoom'}
          >
            {zoom === 1 ? <RotateCcw size={13} /> : `${Math.round(zoom * 100)}%`}
          </button>
        </div>

        {/* Bottom Instruction Pill */}
        <div className="relative z-20 flex items-center justify-center px-3.5 pb-3.5 pointer-events-none">
          <div
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-[11px] backdrop-blur-md ${
              isLight
                ? 'bg-white/85 border-slate-200 text-slate-600 shadow-sm'
                : 'bg-black/50 border-white/10 text-zinc-300'
            }`}
          >
            <span>{language === 'en' ? 'Drag anywhere to rotate 360° • Scroll to zoom' : 'Geser layar untuk putar kaos 360° • Scroll untuk zoom'}</span>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Read-Only Configuration Summary (4 cols) */}
      <div
        className={`lg:col-span-4 rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 ${
          isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-ink/70 border-white/10'
        }`}
      >
        <div className="space-y-4">
          {/* Card Header */}
          <div className={`flex items-center justify-between gap-2 pb-3 border-b ${
            isLight ? 'border-slate-200' : 'border-white/10'
          }`}>
            <div>
              <h3 className={`font-heading text-sm font-bold uppercase tracking-wider ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}>
                {language === 'en' ? 'Mockup Summary' : 'Ringkasan Mockup'}
              </h3>
              <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                {language === 'en' ? 'Matches your order configuration' : 'Sesuai posisi, ukuran & warna pilihan'}
              </p>
            </div>
            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold shrink-0 ${
              isLight ? 'bg-white border-slate-200 text-slate-600' : 'bg-white/5 border-white/10 text-zinc-300'
            }`}>
              <Lock size={11} className="text-primary" />
              <span>{language === 'en' ? 'Locked' : 'Terkunci'}</span>
            </span>
          </div>

          {/* Multi-Area Visual Cards (shows all areas at once!) */}
          {areas.length > 1 ? (
            <div className="space-y-2">
              <p className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                isLight ? 'text-slate-600' : 'text-zinc-300'
              }`}>
                <Layers size={13} className="text-primary" />
                {language === 'en' ? `Print Areas (${areas.length})` : `Foto Semua Area (${areas.length})`}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {areas.map((area, i) => {
                  const active = selectedAreaIndex === i;
                  const imgUrl = layers[i]?.image;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleSelectArea(i)}
                      className={`rounded-xl border p-2 text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                        active
                          ? isLight
                            ? 'bg-white border-primary ring-2 ring-primary/15 shadow-sm'
                            : 'bg-primary/10 border-primary'
                          : isLight
                          ? 'bg-white border-slate-200 hover:border-primary/40'
                          : 'bg-black/30 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className={`text-[10px] font-bold uppercase tracking-wider truncate ${
                          active ? 'text-primary' : isLight ? 'text-slate-700' : 'text-zinc-300'
                        }`}>
                          Area {i + 1}
                        </span>
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${imgUrl ? 'bg-emerald-400' : 'bg-amber-400/60'}`} />
                      </div>
                      <p className={`text-[10px] truncate -mt-1 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                        {getPositionLabel(area, i, td)}
                      </p>
                      {imgUrl ? (
                        <div className={`aspect-square w-full rounded-lg border overflow-hidden flex items-center justify-center p-1 ${
                          isLight ? 'bg-slate-50 border-slate-200' : 'bg-black/40 border-white/10'
                        }`}>
                          <img src={imgUrl} alt={`Area ${i + 1}`} className="w-full h-full object-contain" />
                        </div>
                      ) : (
                        <div className={`aspect-square w-full rounded-lg border border-dashed flex items-center justify-center text-[10px] ${
                          isLight ? 'border-slate-300 text-slate-400' : 'border-white/15 text-zinc-500'
                        }`}>
                          {language === 'en' ? 'Empty' : 'Kosong'}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className={`rounded-xl border p-3 ${
              isLight ? 'bg-white border-slate-200' : 'bg-black/30 border-white/10'
            }`}>
              <p className={`text-[10px] font-bold uppercase tracking-wider mb-2 ${
                isLight ? 'text-slate-500' : 'text-zinc-400'
              }`}>
                Area 1: {getPositionLabel(activeArea, 0, td)}
              </p>
              {activeLayer?.image ? (
                <div className={`aspect-square max-h-[155px] mx-auto rounded-lg border overflow-hidden flex items-center justify-center p-2 ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-black/40 border-white/10'
                }`}>
                  <img src={activeLayer.image} alt="Area 1" className="w-full h-full object-contain" />
                </div>
              ) : (
                <div className={`h-24 rounded-lg border border-dashed flex items-center justify-center text-xs ${
                  isLight ? 'border-slate-300 text-slate-400' : 'border-white/15 text-zinc-500'
                }`}>
                  {language === 'en' ? 'No image attached' : 'Belum ada gambar'}
                </div>
              )}
            </div>
          )}

          {/* Read-Only Order Specifications */}
          <dl className="space-y-2.5 text-xs">
            {shirtModelName && (
              <div className="flex items-center justify-between gap-2">
                <dt className={isLight ? 'text-slate-500' : 'text-zinc-400'}>
                  {language === 'en' ? 'Shirt Model' : 'Model Kaos'}
                </dt>
                <dd className={`font-semibold text-right ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  {td(shirtModelName)}
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <dt className={isLight ? 'text-slate-500' : 'text-zinc-400'}>
                {language === 'en' ? 'T-Shirt Color' : 'Warna Kaos'}
              </dt>
              <dd className="flex items-center gap-1.5 font-semibold">
                <span
                  className={`w-3.5 h-3.5 rounded-full border shrink-0 ${
                    isLight ? 'border-slate-300' : 'border-white/30'
                  }`}
                  style={{ backgroundColor: resolvedHex }}
                />
                <span className={isLight ? 'text-slate-900' : 'text-white'}>{td(resolvedColorLabel)}</span>
              </dd>
            </div>
            {sablonType && (
              <div className="flex items-center justify-between gap-2">
                <dt className={isLight ? 'text-slate-500' : 'text-zinc-400'}>
                  {language === 'en' ? 'Print Method' : 'Model Sablon'}
                </dt>
                <dd className={`font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>{sablonType}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <dt className={isLight ? 'text-slate-500' : 'text-zinc-400'}>
                {language === 'en' ? 'Position' : 'Posisi Cetak'}
              </dt>
              <dd className={`font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {getPositionLabel(activeArea, selectedAreaIndex, td)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className={isLight ? 'text-slate-500' : 'text-zinc-400'}>
                {language === 'en' ? 'Print Size' : 'Ukuran Gambar'}
              </dt>
              <dd className={`font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {formatSizeDisplay(activeArea, language)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className={isLight ? 'text-slate-500' : 'text-zinc-400'}>
                {language === 'en' ? 'Side' : 'Sisi Kaos'}
              </dt>
              <dd className={`font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {activeLayer?.side === 'back'
                  ? (language === 'en' ? 'Back' : 'Belakang')
                  : activeArea?.position === 'lengan_kiri' || activeArea?.position === 'lengan-kiri'
                  ? (language === 'en' ? 'Left Sleeve' : 'Lengan Kiri')
                  : activeArea?.position === 'lengan_kanan' || activeArea?.position === 'lengan-kanan'
                  ? (language === 'en' ? 'Right Sleeve' : 'Lengan Kanan')
                  : (language === 'en' ? 'Front' : 'Depan')}
              </dd>
            </div>
          </dl>
        </div>

        {/* Read-Only Guidance Note */}
        <div className={`rounded-xl border p-3 text-[11px] leading-relaxed ${
          isLight
            ? 'bg-white border-slate-200 text-slate-600'
            : 'bg-black/25 border-white/10 text-zinc-400'
        }`}>
          {language === 'en'
            ? 'Preview is locked to your chosen position, print dimensions, and t-shirt color from the previous step. Rotate the 3D shirt freely to inspect front, sides, and back.'
            : 'Tampilan 3D dikunci mengikuti posisi, ukuran gambar, dan warna kaos yang sudah Anda pilih. Anda dapat memutar kaos secara bebas untuk melihat sisi depan, samping, dan belakang.'}
        </div>
      </div>
    </div>
  );
}
