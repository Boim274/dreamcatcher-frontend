import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useOrderStore } from '../../store/orderStore';
import { useLanguageStore } from '../../store/languageStore';
import { useThemeStore } from '../../store/themeStore';
import { designService } from '../../services/designService';
import BannerDesignUploader from '../../components/order/BannerDesignUploader';
import BannerLiveMockup from '../../components/order/BannerLiveMockup';
import BannerOrderSummary from '../../components/order/BannerOrderSummary';
import BannerConfigurator from '../../components/order/BannerConfigurator';
import { BANNER_PRICE_PER_SQM, validateBannerConfig } from '../../utils/bannerPricing';
import { formatRupiah } from '../../utils/formatRupiah';
import { getBannerPricingSummary, formatBannerArea, BANNER_MATERIAL } from '../../utils/bannerPricing';
import { aiChatService } from '../../services/aiChatService';
import { conversationService } from '../../services/conversationService';
import Icon from '../../components/ui/Icon';
import { useToast } from '../../components/ui/Toast';
import { Loader2, Zap, Image, Camera, Clock, ChevronDown, ChevronUp, UploadCloud, Check, Sparkles, Info, Wand2, X } from 'lucide-react';
import { getImageUrl } from '../../utils/getImageUrl';
import { getUserSession } from '../../utils/userSession';
import DesignUpload from '../../components/design-studio/DesignUpload';
import AiChatPanel from '../../components/design-studio/AiChatPanel';
import { QUICK_IDEAS } from '../../components/design-studio/quickIdeas';
import Step4MockupTab from './Step4_MockupTab';
import Step4ARTab from './Step4_ARTab';
import { PRINT_POSITIONS, resolveShirtColorHex } from '../../constants/printPlacements';

const getTabs = (language) => [
  {
    id: 'upload',
    label: language === 'en' ? 'Upload Design' : 'Upload Desain',
    icon: UploadCloud,
    desc: language === 'en' ? 'Upload ready artwork' : 'Upload file desain',
    fullDesc: language === 'en' ? 'Upload ready-to-print artwork (PNG, JPG, WebP, HEIC)' : 'Upload desain kaos siap cetak (PNG, JPG, WebP, HEIC)'
  },
  {
    id: 'ai',
    label: 'AI Generate',
    icon: Zap,
    desc: language === 'en' ? 'Create design with AI' : 'Buat desain dengan AI',
    fullDesc: language === 'en' ? 'Share your idea, AI will generate the artwork' : 'Ceritakan idemu, AI akan membuatkan desainnya'
  },
  {
    id: 'mockup',
    label: 'Mockup 3D',
    icon: Image,
    desc: language === 'en' ? '3D Shirt preview' : 'Preview di kaos 3D',
    fullDesc: language === 'en' ? 'View realistic mockup on t-shirt' : 'Lihat hasil desain di kaos secara realistis'
  },
  {
    id: 'ar',
    label: 'AR Try-On',
    icon: Camera,
    desc: language === 'en' ? 'Try on with camera' : 'Coba pakai dengan kamera',
    fullDesc: language === 'en' ? 'Virtual t-shirt try-on with live camera' : 'Coba kaos virtual dengan kamera langsung'
  },
];

// Normalize design type — backend 'chat_upload' is not accepted by order validation
const normalizeType = (t) => (t === 'chat_upload' ? 'uploaded' : t);

const mapDesign = (d) => ({
  id: d.id,
  imageUrl: getImageUrl(d.image_url),
  prompt: d.prompt || '',
  type: normalizeType(d.design_type),
  isValid: d.is_valid,
  createdAt: d.created_at,
});

function parseReadyReply(text) {
  if (!text) return null;
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fence ? fence[1] : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const obj = JSON.parse(candidate.slice(start, end + 1));
    if (obj && obj.status === 'ready' && obj.final_prompt) return obj;
  } catch { /* not a JSON block */ }
  return null;
}

// Safety net matching Design Studio: if chat model writes "DESAIN FINAL" without JSON block,
// synthesize the ready state so the Generate button still appears reliably.
function parseSummaryFallback(text) {
  if (!text || typeof text !== 'string') return null;
  const t = text.trim();
  if (!t.includes('DESAIN FINAL') || /```questions\b/i.test(t)) return null;
  if (!/^\s*[-*]?\s*(Objek|Objek Grafis|Style|Gaya Seni):/im.test(t)) return null;

  const pick = (label) => {
    const re = new RegExp(`^[-*]?\\s*${label}\\s*:\\s*(.+)$`, 'im');
    const m = t.match(re);
    return m ? m[1].trim() : '';
  };

  const designInfo = {
    object: pick('Objek Grafis') || pick('Objek'),
    style: pick('Gaya Seni') || pick('Style'),
    format: pick('Format Desain') || pick('Format'),
    colors: pick('Palet Warna') || pick('Warna'),
    elements: pick('Elemen Visual') || pick('Komposisi'),
    typography: pick('Tipografi / Teks') || pick('Tipografi') || pick('Teks'),
    print_type: pick('Jenis Sablon'),
    size: pick('Ukuran'),
    position: pick('Posisi'),
  };

  if (!designInfo.object) return null;

  let finalPrompt = '';
  const fpMatch = t.match(/FINAL_PROMPT\s*:?\s*([\s\S]*?)(?:\n\n|\n===|---|```)?\s*$/i);
  if (fpMatch && fpMatch[1]) {
    finalPrompt = fpMatch[1]
      .replace(/^```(?:json|text)?\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
  }
  if (!finalPrompt) {
    const parts = [
      designInfo.object,
      designInfo.style,
      designInfo.format,
      designInfo.colors,
      designInfo.elements,
      designInfo.typography,
    ].filter(Boolean);
    finalPrompt = [
      ...parts,
      'standalone isolated t-shirt graphic artwork, vector illustration logo decal, clean crisp contour edges, solid isolated plain background, DTF screenprinting ready, 2D flat artwork, no human, no person, no model, no clothes, no mannequin, no t-shirt mockup, no photo of person',
    ].join(', ');
  }

  const defaultNegative = 'person, human, model, man, woman, face, body, wearing t-shirt, t-shirt mockup, realistic photo of person, mannequin, clothes, outfit, photography, photo of shirt, wrinkled shirt, 3d shirt mockup, messy background, low quality, blurry, watermark, cropped';

  return {
    ready: { status: 'ready', final_prompt: finalPrompt, negative_prompt: defaultNegative, design_info: designInfo },
    finalPrompt,
    negativePrompt: defaultNegative,
  };
}

const mapAiDesigns = (rawDesigns, fallbackPrompt = '') =>
  (rawDesigns || []).map((d) => ({
    id: d.id,
    imageUrl: getImageUrl(d.image_url),
    prompt: d.prompt || fallbackPrompt,
    isValid: d.is_valid,
    validationMessage: d.validation_message,
    type: normalizeType(d.design_type) || 'ai_generated',
  }));

function DesignSummary({ summary, generating, onGenerate, quota, language, td, isLight }) {
  const [expanded, setExpanded] = useState(true);
  const info = summary.design_info || {};
  const exhausted = !!quota && !quota.generate?.unlimited && (quota.generate?.remaining ?? 1) <= 0;
  const rows = [
    [language === 'en' ? 'Object' : 'Objek', td(info.object)],
    [language === 'en' ? 'Style' : 'Style', td(info.style)],
    [language === 'en' ? 'Colors' : 'Warna', td(info.colors)],
    [language === 'en' ? 'Sablon Type' : 'Jenis Sablon', td(info.print_type)],
    [language === 'en' ? 'Size' : 'Ukuran', td(info.size)],
    [language === 'en' ? 'Position' : 'Posisi', td(info.position)],
  ].filter(([, v]) => v);

  return (
    <div className={`rounded-xl p-3 mb-3 border ${isLight ? 'bg-amber-50/80 border-amber-300' : 'bg-ink border-fire/40'}`}>
      <button type="button" onClick={() => setExpanded((v) => !v)} className="w-full flex items-center justify-between cursor-pointer">
        <p className={`text-[11px] font-bold tracking-[1px] uppercase ${isLight ? 'text-amber-700' : 'text-fire'}`}>
          {language === 'en' ? 'Final Design Ready' : 'Desain Final Siap'}
        </p>
        {expanded ? <ChevronUp className={`w-3.5 h-3.5 ${isLight ? 'text-amber-700' : 'text-fire'}`} /> : <ChevronDown className={`w-3.5 h-3.5 ${isLight ? 'text-amber-700' : 'text-fire'}`} />}
      </button>
      {expanded && (
        <>
          {rows.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 mt-2.5 mb-2.5">
              {rows.map(([k, v]) => (
                <div key={k} className="flex gap-1.5 text-[11px]">
                  <dt className={`shrink-0 ${isLight ? 'text-slate-500' : 'text-gray'}`}>{k}:</dt>
                  <dd className={`truncate font-medium ${isLight ? 'text-slate-900' : 'text-white'}`}>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {summary.final_prompt && (
            <p className={`text-[10px] italic leading-relaxed mb-2.5 line-clamp-2 ${isLight ? 'text-slate-600' : 'text-gray'}`}>{summary.final_prompt}</p>
          )}
        </>
      )}
      <button
        type="button"
        onClick={onGenerate}
        disabled={generating || exhausted}
        className="w-full flex items-center justify-center gap-2 bg-fire text-ink font-bold py-2.5 rounded-xl hover:bg-yellow-400 transition-colors text-[13px] disabled:opacity-50 disabled:cursor-not-allowed mt-1 cursor-pointer"
      >
        {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Icon name="zap" size={18} />}
        {generating
          ? (language === 'en' ? 'Creating design...' : 'Membuat desain...')
          : exhausted
            ? (language === 'en' ? 'Generate Quota Exhausted' : 'Kuota Generate Habis')
            : (language === 'en' ? 'Generate Now' : 'Generate Sekarang')}
      </button>
      {exhausted && (
        <p className={`text-[10px] text-center mt-2 ${isLight ? 'text-slate-500' : 'text-gray'}`}>
          {language === 'en'
            ? `Your AI Generate quota is exhausted (max ${quota.generate.limit} images). Contact admin to add quota.`
            : `Kuota AI Generate Anda telah habis (maksimal ${quota.generate.limit} gambar). Hubungi admin untuk menambah kuota.`}
        </p>
      )}
    </div>
  );
}

export default function Step4Design() {
  const {
    printAreas,
    setAreaDesign,
    bannerConfig,
    setBannerConfig,
    bannerDesign,
    setBannerDesign,
    clearBannerDesign,
    nextStep,
    prevStep,
    selectedService,
    config,
  } = useOrderStore();
  const { t, td, language } = useLanguageStore();
  const { theme } = useThemeStore();
  const isLight = theme === 'light';
  const toast = useToast();

  const isBanner = (selectedService?.name || '').toLowerCase().includes('banner');
  const [bannerUploading, setBannerUploading] = useState(false);
  const [bannerConfigError, setBannerConfigError] = useState(false);
  const [showQuickBannerAdjust, setShowQuickBannerAdjust] = useState(false);

  // DTF/DTG support full-color output, so color/gradient warnings are hidden.
  const isFullColorSablon = /dtf|dtg/i.test((config?.sablonType || '').toLowerCase());
  const isPlastisolSablon = /plastisol/i.test((config?.sablonType || '').toLowerCase());
  const isLongSleeve = config?.shirtModelId === 'long_sleeve' || /panjang/i.test(config?.shirtModel || '');

  const [activeTab, setActiveTab] = useState('upload');
  const [selectedAreaIndex, setSelectedAreaIndex] = useState(0);
  const [activeDesign, setActiveDesign] = useState(null);
  const [shirtColor, setShirtColor] = useState(() => resolveShirtColorHex(config?.color));

  useEffect(() => {
    setShirtColor(resolveShirtColorHex(config?.color));
  }, [config?.color]);
  const [messages, setMessages] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  const conversationIdRef = useRef(null);
  const isChatSendingRef = useRef(false);
  const isUploadingRef = useRef(false);
  const isGeneratingRef = useRef(false);
  const generatedPromptsRef = useRef(new Set());
  const aiFileInputRef = useRef(null);
  const aiUploadTargetRef = useRef(null);
  const [quota, setQuota] = useState(null);
  const [historyDesigns, setHistoryDesigns] = useState([]);
  const [pendingHistoryDesign, setPendingHistoryDesign] = useState(null);
  const [readySummary, setReadySummary] = useState(null);
  const [lastFinalPrompt, setLastFinalPrompt] = useState('');
  const [lastNegativePrompt, setLastNegativePrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [chatResults, setChatResults] = useState([]);
  const [selectedResult, setSelectedResult] = useState(null);
  const [areaEditPrompts, setAreaEditPrompts] = useState({});
  const [editingAreaIdx, setEditingAreaIdx] = useState(null);
  const [enhancingAreaIdx, setEnhancingAreaIdx] = useState(null);
  const [uploadingAreaIndex, setUploadingAreaIndex] = useState(null);

  const refreshQuota = () => {
    designService.getQuota().then((res) => setQuota(res.quota)).catch(() => {});
  };
  const genExhausted = !!quota && !quota.generate?.unlimited && (quota.generate?.remaining ?? 1) <= 0;
  const editExhausted = !!quota && !quota.edit?.unlimited && (quota.edit?.remaining ?? 1) <= 0;

  const options = selectedService?.options_config || {};
  const printPositions = options.print_positions || [];
  const printSizes = options.print_sizes || [];

  const getPositionLabel = (value) => printPositions.find((p) => p.value === value)?.label || value;
  const getSizeLabel = (value) => printSizes.find((s) => s.value === value)?.label || value;
  const getPositionLabelById = (id) => PRINT_POSITIONS.find((p) => p.id === id)?.label || id;

  useEffect(() => {
    refreshQuota();
  }, []);

  const loadHistory = useCallback(async (page = 1) => {
    try {
      const res = await designService.list(getUserSession(), null, { page, per_page: 24 });
      const paginator = res.designs;
      const list = Array.isArray(paginator) ? paginator : paginator?.data || [];
      const designs = list.map(mapDesign);
      setHistoryDesigns((prev) => (page === 1 ? designs : prev.concat(designs)));
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    designService
      .list(getUserSession(), null, { page: 1, per_page: 24 })
      .then((res) => {
        if (cancelled) return;
        const paginator = res.designs;
        const list = Array.isArray(paginator) ? paginator : paginator?.data || [];
        const designs = list.map(mapDesign);
        setHistoryDesigns(designs);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const ensureConversation = async (prompt) => {
    if (conversationIdRef.current) return conversationIdRef.current;
    const res = await conversationService.create({ prompt: prompt || 'Order Chat' });
    const id = res.conversation?.id;
    if (id) conversationIdRef.current = id;
    return id;
  };

  const applyDesignToArea = (areaIndex, designObj) => {
    const resolvedUrl = getImageUrl(designObj.imageUrl || designObj.image_url);
    const payload = {
      id: designObj.id,
      imageUrl: resolvedUrl,
      isValid: designObj.isValid ?? designObj.is_valid ?? true,
      validationMessage: designObj.validationMessage ?? designObj.validation_message ?? null,
      type: normalizeType(designObj.type || designObj.design_type) || 'uploaded',
    };
    setAreaDesign(areaIndex, payload);
    setActiveDesign(payload);
    setSelectedResult({
      id: designObj.id,
      imageUrl: resolvedUrl,
      prompt: designObj.prompt || '',
      isValid: payload.isValid,
      validationMessage: payload.validationMessage,
      type: payload.type,
    });
  };

  const handleSendMessage = async (text) => {
    const message = (text || '').trim();
    if (!message || isChatSendingRef.current) return;
    isChatSendingRef.current = true;
    setMessages((prev) => [...prev, { role: 'user', text: message, time: Date.now() }]);
    setChatLoading(true);
    try {
      const res = await aiChatService.sendMessage(message, getUserSession(), conversationIdRef.current);
      if (res.conversation?.id && !conversationIdRef.current) {
        conversationIdRef.current = res.conversation.id;
      }
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply, time: Date.now() }]);
      const ready = parseReadyReply(res.reply);
      if (ready) {
        setLastFinalPrompt(ready.final_prompt || '');
        setLastNegativePrompt(ready.negative_prompt || '');
        setReadySummary(ready);
      } else {
        const fallback = parseSummaryFallback(res.reply);
        if (fallback) {
          setLastFinalPrompt(fallback.finalPrompt);
          setLastNegativePrompt(fallback.negativePrompt);
          setReadySummary(fallback.ready);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || (language === 'en' ? 'Failed to send message. Please try again.' : 'Gagal mengirim pesan. Silakan coba lagi.'));
    } finally {
      isChatSendingRef.current = false;
      setChatLoading(false);
    }
  };

  const handleSendImage = async (file, explicitAreaIdx = null) => {
    if (!file || isUploadingRef.current) return;
    const targetAreaIdx = typeof explicitAreaIdx === 'number' ? explicitAreaIdx : selectedAreaIndex;
    isUploadingRef.current = true;
    setChatLoading(true);
    try {
      const cid = await ensureConversation('Upload desain dari customer');
      const res = await designService.upload(file, getUserSession(), null, cid, true, config?.sablonType);
      const design = res.design;
      if (!design) {
        toast.error(language === 'en' ? 'Failed to upload design' : 'Gagal mengupload desain');
        return;
      }
      const mapped = mapAiDesigns([design], '')[0];
      setChatResults((prev) => [mapped, ...prev.filter((item) => item.id !== mapped.id)]);
      setMessages((prev) => [...prev, { role: 'user', text: '', imageUrl: design.image_url, designId: design.id, time: Date.now() }]);
      loadHistory(1);

      setSelectedAreaIndex(targetAreaIdx);
      applyDesignToArea(targetAreaIdx, { ...mapped, type: 'uploaded' });
      toast.success(
        language === 'en'
          ? `Image uploaded and applied to Area ${targetAreaIdx + 1}!`
          : `Gambar berhasil diupload & dipasang ke Area ${targetAreaIdx + 1}!`
      );

      try {
        const ask = await aiChatService.sendMessage(
          language === 'en'
            ? 'I uploaded my artwork. Please analyze briefly and provide improvement tips.'
            : 'Saya upload desain saya. Mohon analisis singkat dan saran perbaikannya.',
          getUserSession(),
          cid,
          design.id
        );
        setMessages((prev) => [...prev, { role: 'assistant', text: ask.reply, time: Date.now() }]);
      } catch {
        // Upload already succeeded and applied to area; skip vision follow-up failure silently
      }
    } catch (err) {
      toast.error(err.response?.data?.message || (language === 'en' ? 'Failed to upload design. Make sure PNG, JPG, WebP, or HEIC format max 10MB.' : 'Gagal mengupload desain. Pastikan format PNG, JPG, WebP, atau HEIC maks 10MB.'));
    } finally {
      aiUploadTargetRef.current = null;
      isUploadingRef.current = false;
      setChatLoading(false);
    }
  };

  const handleGenerateFromChat = async () => {
    if (genExhausted) {
      toast.error(language === 'en' ? 'Your AI Generate quota is exhausted.' : 'Kuota AI Generate Anda telah habis.');
      return;
    }
    if (!lastFinalPrompt || generating) return;
    const promptKey = `${lastFinalPrompt}::${lastNegativePrompt || ''}`;
    if (generatedPromptsRef.current.has(promptKey)) {
      toast.warning(language === 'en' ? 'This prompt was already generated earlier.' : 'Prompt ini sudah di-generate sebelumnya.');
      return;
    }
    if (isGeneratingRef.current) return;
    isGeneratingRef.current = true;
    generatedPromptsRef.current.add(promptKey);
    setGenerating(true);
    try {
      const cid = await ensureConversation(lastFinalPrompt);
      const res = await designService.generate(lastFinalPrompt, 1, getUserSession(), lastNegativePrompt || null, cid, config?.sablonType);
      const designs = mapAiDesigns(res.designs, lastFinalPrompt);
      setChatResults((prev) => [...designs, ...prev]);
      if (designs[0]) {
        applyDesignToArea(selectedAreaIndex, { ...designs[0], type: 'ai_generated' });
      }
      setReadySummary(null);
      const doneMsg = language === 'en'
        ? `Design ready and applied to Area ${selectedAreaIndex + 1}! You can inspect it in 3D Mockup or edit with prompt.`
        : `Desain sudah jadi dan dipasang ke Area ${selectedAreaIndex + 1}! Anda bisa lihat di Mockup 3D atau edit dengan prompt.`;
      setMessages((prev) => [...prev, { role: 'assistant', text: doneMsg, time: Date.now() }]);
      refreshQuota();
      loadHistory(1);
      toast.success(language === 'en' ? 'Design generated successfully!' : 'Desain berhasil di-generate!');
    } catch (err) {
      toast.error(err.response?.data?.message || (language === 'en' ? 'Failed to generate design' : 'Gagal generate desain'));
      generatedPromptsRef.current.delete(promptKey);
    } finally {
      isGeneratingRef.current = false;
      setGenerating(false);
    }
  };

  const getAreaPreviewDesign = (areaIdx) => {
    const area = printAreas[areaIdx];
    if (area?.design?.imageUrl) {
      return {
        id: area.design.id,
        imageUrl: getImageUrl(area.design.imageUrl),
        isValid: area.design.isValid,
        validationMessage: area.design.validationMessage,
        type: normalizeType(area.design.type) || 'uploaded',
      };
    }
    return areaIdx === selectedAreaIndex ? selectedResult : null;
  };
  const activePreviewDesign = getAreaPreviewDesign(selectedAreaIndex);

  const handleEditDesign = async (targetIdx = selectedAreaIndex) => {
    if (editExhausted) {
      toast.error(language === 'en' ? 'Your edit quota is exhausted.' : 'Kuota edit Anda telah habis.');
      return;
    }
    const target = getAreaPreviewDesign(targetIdx);
    const promptText = (areaEditPrompts[targetIdx] || '').trim();
    if (!target?.id || !promptText || editingAreaIdx !== null || enhancingAreaIdx !== null) return;
    setEditingAreaIdx(targetIdx);
    try {
      const res = await designService.edit(target.id, promptText, 1, config?.sablonType);
      const newDesigns = mapAiDesigns(res.designs, promptText);
      if (newDesigns.length > 0) {
        setChatResults((prev) => [...newDesigns, ...prev]);
        setSelectedAreaIndex(targetIdx);
        applyDesignToArea(targetIdx, newDesigns[0]);
        setAreaEditPrompts((prev) => ({ ...prev, [targetIdx]: '' }));
        refreshQuota();
        loadHistory(1);
        toast.success(language === 'en' ? `Area ${targetIdx + 1} edited!` : `Desain Area ${targetIdx + 1} berhasil diedit!`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || (language === 'en' ? 'Failed to edit design' : 'Gagal edit desain'));
    } finally {
      setEditingAreaIdx(null);
    }
  };

  const handleEnhanceDesign = async (targetIdx = selectedAreaIndex) => {
    if (editExhausted) {
      toast.error(language === 'en' ? 'Your edit quota is exhausted.' : 'Kuota edit Anda telah habis.');
      return;
    }
    const target = getAreaPreviewDesign(targetIdx);
    if (!target?.id || enhancingAreaIdx !== null || editingAreaIdx !== null) return;
    setEnhancingAreaIdx(targetIdx);
    try {
      const res = await designService.enhance(target.id, config?.sablonType);
      const newDesigns = mapAiDesigns(res.designs, target.prompt || '');
      if (newDesigns.length > 0) {
        setChatResults((prev) => [...newDesigns, ...prev]);
        setSelectedAreaIndex(targetIdx);
        applyDesignToArea(targetIdx, newDesigns[0]);
        refreshQuota();
        loadHistory(1);
        toast.success(language === 'en' ? `Area ${targetIdx + 1} quality enhanced!` : `Kualitas Area ${targetIdx + 1} berhasil ditingkatkan!`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || (language === 'en' ? 'Failed to enhance design' : 'Gagal meningkatkan kualitas desain'));
    } finally {
      setEnhancingAreaIdx(null);
    }
  };

  const handleSelectResult = (result) => {
    setSelectedResult(result);
    applyDesignToArea(selectedAreaIndex, result);
    toast.success(language === 'en' ? `Design applied to Area ${selectedAreaIndex + 1}!` : `Desain diterapkan ke Area ${selectedAreaIndex + 1}!`);
  };

  const handleSelectHistory = (design) => {
    if (printAreas.length > 1 && printAreas.some((a) => !a.design?.imageUrl)) {
      setPendingHistoryDesign(design);
      return;
    }
    applyDesignToArea(selectedAreaIndex, design);
    toast.success(language === 'en' ? `Design applied to Area ${selectedAreaIndex + 1}!` : `Desain diterapkan ke Area ${selectedAreaIndex + 1}!`);
  };

  const handleConfirmHistoryArea = (areaIndex) => {
    if (!pendingHistoryDesign) return;
    setSelectedAreaIndex(areaIndex);
    applyDesignToArea(areaIndex, pendingHistoryDesign);
    setPendingHistoryDesign(null);
    toast.success(language === 'en' ? `Design applied to Area ${areaIndex + 1}!` : `Desain diterapkan ke Area ${areaIndex + 1}!`);
  };

  const handleAreaRemove = async (areaIndex) => {
    const area = printAreas[areaIndex];
    if (area.design?.id) {
      try {
        await designService.delete(area.design.id);
      } catch (err) {
        console.error('Failed to delete design:', err);
      }
    }
    setAreaDesign(areaIndex, { id: null, imageUrl: null, isValid: false, validationMessage: null, type: null });
    if (areaIndex === selectedAreaIndex) setSelectedResult(null);
    if (areaIndex === 0) setActiveDesign(null);
  };

  const handleAreaUpload = async (file, _url, areaIndex) => {
    if (!file) {
      handleAreaRemove(areaIndex);
      return;
    }

    setUploadingAreaIndex(areaIndex);
    try {
      const session = getUserSession();

      const result = await designService.upload(file, session, null, null, false, config?.sablonType);
      const designObj = result.design;
      if (!designObj || !designObj.id) {
        throw new Error(language === 'en' ? 'Server failed to process design file.' : 'Server gagal memproses file desain.');
      }

      const resolvedUrl = getImageUrl(designObj.image_url);
      setAreaDesign(areaIndex, {
        id: designObj.id,
        imageUrl: resolvedUrl,
        isValid: designObj.is_valid,
        validationMessage: designObj.validation_message,
        type: 'uploaded',
      });
      setActiveDesign({
        id: designObj.id,
        imageUrl: resolvedUrl,
        isValid: designObj.is_valid,
        validationMessage: designObj.validation_message,
        type: 'uploaded',
      });
      if (areaIndex === selectedAreaIndex) {
        setSelectedResult({
          id: designObj.id,
          imageUrl: resolvedUrl,
          prompt: designObj.prompt || '',
          isValid: designObj.is_valid,
          validationMessage: designObj.validation_message,
          type: 'uploaded',
        });
      }
      loadHistory(1);
      toast.success(language === 'en' ? `Area ${areaIndex + 1} design uploaded successfully!` : `Desain Area ${areaIndex + 1} berhasil diupload!`);
      loadHistory(1);
    } catch (err) {
      console.error('Upload failed:', err);
      toast.error(err.response?.data?.message || err.message || (language === 'en' ? 'Failed to upload design' : 'Gagal upload desain'));
      // Reset invalid upload so incomplete state is not left
      setAreaDesign(areaIndex, { id: null, imageUrl: null, isValid: false, validationMessage: null, type: null });
    } finally {
      setUploadingAreaIndex(null);
    }
  };

  const scrollToTop = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
  };

  const handleNext = () => {
    if (uploadingAreaIndex !== null) {
      toast.warning(language === 'en' ? 'Please wait until the design upload is finished.' : 'Harap tunggu hingga proses upload desain selesai.');
      return;
    }

    // Step 1 -> Step 2 (Upload Desain -> AI Generate): allow user to proceed to AI Generate
    // even if they haven't uploaded a file yet, so they can create/generate a design with AI.
    if (activeTab === 'upload') {
      setActiveTab('ai');
      scrollToTop();
      return;
    }

    const allValid = printAreas.every((area) => area.design?.imageUrl && area.design?.id);
    if (!allValid) {
      const missing = printAreas.findIndex((area) => !area.design?.imageUrl || !area.design?.id);
      toast.warning(language === 'en' ? `Please upload or generate a design for Area ${missing + 1} first` : `Pilih, upload, atau generate desain untuk Area ${missing + 1} terlebih dahulu`);
      if (activeTab === 'mockup' || activeTab === 'ar') {
        setActiveTab('ai');
        scrollToTop();
      }
      return;
    }

    // Step 2 -> Step 3 (AI Generate -> Mockup 3D)
    if (activeTab === 'ai') {
      setActiveTab('mockup');
      scrollToTop();
      return;
    }

    // Step 3 -> Step 4 (Mockup 3D -> AR Try-On)
    if (activeTab === 'mockup') {
      setActiveTab('ar');
      scrollToTop();
      return;
    }

    // Step 4 -> Next Order Step (AR Try-On -> Estimasi Biaya)
    nextStep();
  };

  const handlePrev = () => {
    if (activeTab === 'ar') {
      setActiveTab('mockup');
      scrollToTop();
      return;
    }
    if (activeTab === 'mockup') {
      setActiveTab('ai');
      scrollToTop();
      return;
    }
    if (activeTab === 'ai') {
      setActiveTab('upload');
      scrollToTop();
      return;
    }
    prevStep();
  };

  const nextButtonLabel =
    activeTab === 'upload'
      ? (language === 'en' ? 'Continue to AI Generate' : 'Lanjut ke AI Generate')
      : activeTab === 'ai'
      ? (language === 'en' ? 'Continue to 3D Mockup' : 'Lanjut ke Mockup 3D')
      : activeTab === 'mockup'
      ? (language === 'en' ? 'Continue to AR Try-On' : 'Lanjut ke AR Try-On')
      : (language === 'en' ? 'Continue to Cost Estimate' : 'Lanjut ke Estimasi Biaya');

  const completedAreas = printAreas.filter((a) => a.design?.imageUrl && a.design?.id).length;
  const totalAreas = printAreas.length;
  const allAreasFilled = completedAreas === totalAreas;

  if (isBanner) {
    const bannerOptions = selectedService?.options_config || {};
    const bannerRatePerSqm = Number(bannerOptions.price_per_sqm || selectedService?.base_price) || BANNER_PRICE_PER_SQM;
    const summary = getBannerPricingSummary(bannerConfig, bannerRatePerSqm);
    const areaText = formatBannerArea(summary.areaSqm, language);
    const hasBannerDesign = Boolean(bannerDesign?.imageUrl && bannerDesign?.id);

    const handleBannerUpload = async (file) => {
      setBannerUploading(true);
      try {
        const session = getUserSession();
        const result = await designService.upload(file, session, null, null, false, 'Printing Banner');
        const designObj = result.design;
        if (!designObj || !designObj.id) {
          throw new Error(language === 'en' ? 'Server failed to process banner design.' : 'Server gagal memproses file desain banner.');
        }
        const resolvedUrl = getImageUrl(designObj.image_url);
        setBannerDesign({
          id: designObj.id,
          imageUrl: resolvedUrl,
          fileName: file.name,
          fileSize: file.size,
          type: 'uploaded',
        });
        toast.success(language === 'en' ? 'Banner design uploaded & applied to mockup!' : 'Desain banner berhasil diunggah & tampil di mockup!');
      } catch (err) {
        console.error('Banner upload failed:', err);
        toast.error(err.response?.data?.message || err.message || (language === 'en' ? 'Failed to upload banner design' : 'Gagal upload desain banner'));
      } finally {
        setBannerUploading(false);
      }
    };

    const handleBannerRemove = async () => {
      if (bannerDesign?.id) {
        try {
          await designService.delete(bannerDesign.id);
        } catch (err) {
          console.error('Failed to delete banner design:', err);
        }
      }
      clearBannerDesign();
      toast.info(language === 'en' ? 'Banner design removed.' : 'Desain banner dihapus.');
    };

    const handleBannerNext = () => {
      setBannerConfigError(true);
      if (bannerUploading) {
        toast.warning(language === 'en' ? 'Please wait until upload finishes.' : 'Harap tunggu hingga proses upload selesai.');
        return;
      }
      const { isValid, errors: bErr } = validateBannerConfig(bannerConfig);
      if (!isValid) {
        setShowQuickBannerAdjust(true);
        if (bErr.lengthCm || bErr.widthCm) {
          toast.warning(language === 'en' ? 'Enter valid banner length & width (> 0 cm)' : 'Masukkan panjang & lebar banner yang valid (> 0 cm)');
        } else {
          toast.warning(language === 'en' ? 'Minimum quantity is 1 banner' : 'Minimal jumlah pesanan adalah 1 banner');
        }
        return;
      }
      if (!hasBannerDesign) {
        toast.warning(language === 'en' ? 'Please upload your banner design (PNG, JPG, JPEG) first.' : 'Silakan upload desain banner (PNG, JPG, JPEG) terlebih dahulu.');
        return;
      }
      nextStep();
    };

    return (
      <div
        className={`rounded-2xl sm:rounded-3xl border p-4 sm:p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden transition-colors ${
          isLight
            ? 'bg-white border-slate-200 shadow-slate-900/5 text-slate-800'
            : 'border-white/10 bg-white/[0.03] text-white'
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
              {language === 'en' ? 'Step 3 of 5' : 'Langkah 3 dari 5'}
            </span>
            <h2
              className={`font-heading text-lg sm:text-2xl tracking-[1.5px] mt-1.5 sm:mt-2 ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}
            >
              {language === 'en' ? 'UPLOAD DESIGN & LIVE MOCKUP' : 'UPLOAD DESAIN & LIVE MOCKUP'}
            </h2>
          </div>

          <div className="text-right">
            <span className={`text-xs ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
              {language === 'en' ? 'Design Status:' : 'Status Desain:'}
            </span>
            <p className={`text-sm font-bold ${hasBannerDesign ? 'text-emerald-400' : 'text-amber-400'}`}>
              {hasBannerDesign
                ? (language === 'en' ? 'Ready to Print' : 'Siap Cetak (Flexi Banner)')
                : (language === 'en' ? 'Awaiting Upload' : 'Menunggu Upload')}
            </p>
          </div>
        </div>

        {/* Dedicated 2-column Step 3: Upload Design + Spotlight Live Mockup */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            <BannerDesignUploader
              design={bannerDesign}
              uploading={bannerUploading}
              onUploadFile={handleBannerUpload}
              onRemove={handleBannerRemove}
              isLight={isLight}
              language={language}
            />

            {/* Clean Active Banner Info + Optional Quick Size/Qty Adjustment */}
            <div
              className={`rounded-2xl border p-4 transition-colors ${
                isLight ? 'bg-slate-50/90 border-slate-200' : 'bg-white/[0.025] border-white/10'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-primary text-[10px] font-bold uppercase tracking-[1.5px]">
                    {language === 'en' ? 'Active Print Specification' : 'Spesifikasi Banner Aktif'}
                  </p>
                  <p className={`text-xs font-mono font-bold mt-1 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    {summary.lengthCm} × {summary.widthCm} cm ({areaText} m²) • {summary.quantity} banner • {BANNER_MATERIAL}
                  </p>
                  <p className="text-xs font-mono font-bold text-primary mt-0.5">
                    Total: {formatRupiah(summary.totalPrice)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowQuickBannerAdjust((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl border text-[11px] font-semibold transition-all cursor-pointer shrink-0 ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-700 hover:border-primary/40 hover:text-primary'
                      : 'bg-white/5 border-white/10 text-zinc-200 hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  {showQuickBannerAdjust
                    ? (language === 'en' ? 'Hide' : 'Tutup')
                    : (language === 'en' ? 'Adjust Size/Qty' : 'Ubah Ukuran/Qty')}
                </button>
              </div>

              {showQuickBannerAdjust && (
                <div className="mt-4 pt-4 border-t border-white/10">
                  <BannerConfigurator
                    bannerConfig={bannerConfig}
                    onChange={setBannerConfig}
                    pricePerSqm={bannerRatePerSqm}
                    showErrors={bannerConfigError}
                    compact
                    showMaterial={false}
                    isLight={isLight}
                    language={language}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <BannerLiveMockup
              lengthCm={bannerConfig?.lengthCm}
              widthCm={bannerConfig?.widthCm}
              orientation={bannerConfig?.orientation}
              imageUrl={bannerDesign?.imageUrl}
              fileName={bannerDesign?.fileName}
              isLight={isLight}
              language={language}
            />
          </div>
        </div>

        {/* Navigation */}
        <div
          className={`flex items-center gap-2.5 sm:gap-4 mt-8 pt-5 sm:pt-6 border-t ${
            isLight ? 'border-slate-200' : 'border-white/10'
          }`}
        >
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
            disabled={bannerUploading}
            className="btn-gradient-primary flex-1 flex items-center justify-center gap-2 py-3 px-4 sm:px-6 min-h-[44px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-bold shadow-lg shadow-primary/25 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer text-center"
          >
            {bannerUploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span className="truncate">{language === 'en' ? 'Uploading Design...' : 'Mengunggah Desain...'}</span>
              </>
            ) : (
              <>
                <span>{language === 'en' ? 'Continue to Price Estimate' : 'Lanjut ke Estimasi Biaya'}</span>
                <Icon name="arrow-right" size={16} className="shrink-0" />
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl sm:rounded-3xl border p-4 sm:p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden transition-colors ${
        isLight
          ? 'bg-white border-slate-200 shadow-slate-900/5 text-slate-800'
          : 'border-white/10 bg-white/[0.03] text-white'
      }`}
    >
      {/* Ambient background glow */}
      <div className="absolute -top-24 -right-24 w-60 h-60 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

      {/* Step Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 mb-5 pb-3.5 border-b ${
          isLight ? 'border-slate-100' : 'border-white/10'
        }`}
      >
        <div>
          <span className="text-[10px] font-bold tracking-[2px] uppercase text-primary bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20">
            {language === 'en' ? 'Step 3 of 5' : 'Langkah 3 dari 5'}
          </span>
          <h2
            className={`font-heading text-lg sm:text-2xl tracking-[1.5px] mt-1.5 sm:mt-2 ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            {language === 'en' ? 'DESIGN & MOCKUP' : 'DESAIN & MOCKUP'}
          </h2>
        </div>
        <div className="text-right">
          <span className={`text-xs ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
            {language === 'en' ? 'Status:' : 'Status Desain:'}
          </span>
          <p className={`text-sm font-bold ${allAreasFilled ? 'text-emerald-400' : isLight ? 'text-slate-900' : 'text-white'}`}>
            {language === 'en'
              ? `${completedAreas}/${totalAreas} Area Ready`
              : `${completedAreas} dari ${totalAreas} Area Terisi`}
          </p>
        </div>
      </div>

      {/* Sleek Segmented Method Tabs (No clipped multi-line text) */}
      <div
        className={`grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-2xl border mb-6 ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-black/30 border-white/10'
        }`}
      >
        {getTabs(language).map((tab) => {
          const IconComp = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              title={tab.fullDesc}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-[13px] font-bold transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-primary to-[#ff58a0] text-white shadow-md shadow-primary/25'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <IconComp className="w-4 h-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: UPLOAD DESAIN (CLEAN & FOCUSED) */}
      {activeTab === 'upload' && (
        <div className="space-y-4">
          {/* Compact Plastisol inline notice */}
          {isPlastisolSablon && (
            <div className={`px-3.5 py-2.5 rounded-xl border flex items-center gap-2.5 text-xs ${
              isLight ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-amber-500/10 border-amber-500/25 text-amber-200'
            }`}>
              <Info size={15} className="text-amber-400 shrink-0" />
              <span>
                <strong className={isLight ? 'text-amber-900' : 'text-amber-300'}>
                  {language === 'en' ? 'Plastisol:' : 'Catatan Plastisol:'}
                </strong>{' '}
                {language === 'en'
                  ? 'Max 2 solid colors only (no gradients).'
                  : 'Desain maksimal 2 warna solid (tanpa gradasi).'}
              </span>
            </div>
          )}

          {/* Print Areas Upload Cards */}
          <div className={`grid gap-4 ${printAreas.length > 1 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
            {printAreas.map((area, index) => {
              const isFilled = Boolean(area.design?.imageUrl && area.design?.id);
              return (
                <div
                  key={index}
                  className={`border rounded-2xl p-4 sm:p-5 transition-all duration-300 relative ${
                    isFilled
                      ? (isLight ? 'bg-emerald-50/30 border-emerald-300 shadow-sm' : 'bg-ink/80 border-emerald-500/40 shadow-lg shadow-emerald-500/5')
                      : (isLight ? 'bg-slate-50/70 border-slate-200 hover:border-slate-300' : 'bg-ink/80 border-white/10 hover:border-white/20')
                  }`}
                >
                  <div className={`flex items-center justify-between gap-3 mb-3.5 pb-3 border-b ${
                    isLight ? 'border-slate-200/80' : 'border-white/5'
                  }`}>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-bold tracking-[1.5px] uppercase px-2 py-0.5 rounded-md bg-primary/15 text-primary border border-primary/25 shrink-0">
                          {language === 'en' ? `Area ${index + 1}` : `Area ${index + 1}`}
                        </span>
                        <span className={`text-sm sm:text-base font-bold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                          {td(getPositionLabel(area.position))}
                        </span>
                        <span className={`text-[11px] font-mono ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                          • {td(getSizeLabel(area.printSize))}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isFilled ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 whitespace-nowrap">
                          <Check size={12} /> {language === 'en' ? 'Attached' : 'Terpasang'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20 whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                          {language === 'en' ? 'Required' : 'Wajib Upload'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Upload Box */}
                  <DesignUpload
                    onUploadDesign={(file, url) => handleAreaUpload(file, url, index)}
                    currentDesign={area.design?.imageUrl ? getImageUrl(area.design.imageUrl) : null}
                    isLoading={uploadingAreaIndex === index}
                  />

                  {/* Validation Message */}
                  {!isFullColorSablon && area.design?.imageUrl && area.design.validationMessage && (
                    <div
                      className={`mt-3 p-3 rounded-xl text-xs ${
                        area.design.isValid
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      }`}
                    >
                      {td(area.design.validationMessage)}
                    </div>
                  )}

                  {/* Active Design Footer Action */}
                  {area.design?.imageUrl && (
                    <div className={`mt-3 flex items-center justify-between pt-2.5 border-t ${
                      isLight ? 'border-slate-200/80' : 'border-white/5'
                    }`}>
                      <span className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-semibold">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                        {language === 'en' ? 'Ready for printing' : 'Siap cetak'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('mockup')}
                        className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        {language === 'en' ? 'Preview 3D Mockup' : 'Lihat Mockup 3D'} →
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: AI GENERATE (CLEAN, SIMPLE & STUDIO-SYNCED) */}
      {activeTab === 'ai' && (
        <div className="space-y-4">
          {/* Hidden File Input for direct upload inside AI Generate */}
          <input
            ref={aiFileInputRef}
            type="file"
            accept="image/png,image/jpg,image/jpeg,image/webp,image/heic"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleSendImage(file, aiUploadTargetRef.current);
              if (e.target) e.target.value = '';
            }}
            className="hidden"
          />

          {/* Compact Control Strip: Area Target Pills + Quotas */}
          <div className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-ink/60 border-white/10'
          }`}>
            <div className="flex flex-wrap items-center gap-2">
              {printAreas.length > 1 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`text-[11px] font-medium ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                    {language === 'en' ? 'AI Chat Target:' : 'Target AI Chat:'}
                  </span>
                  {printAreas.map((area, i) => {
                    const isTarget = selectedAreaIndex === i;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSelectedAreaIndex(i)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                          isTarget
                            ? 'bg-primary text-white border-primary shadow-sm'
                            : isLight
                            ? 'bg-white border-slate-200 text-slate-700 hover:border-primary/40'
                            : 'bg-black/30 border-white/10 text-zinc-300 hover:border-primary/50 hover:text-white'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${area.design?.imageUrl ? 'bg-emerald-400' : isTarget ? 'bg-white/70' : 'bg-amber-400'}`} />
                        <span>Area {i + 1} ({td(getPositionLabel(area.position))})</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  isLight ? 'text-slate-700' : 'text-zinc-200'
                }`}>
                  <span className="w-2 h-2 rounded-full bg-primary" />
                  Area 1 • {td(getPositionLabel(printAreas[0]?.position))}
                </span>
              )}

              {isPlastisolSablon && (
                <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-lg border ${
                  isLight ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
                }`}>
                  {language === 'en' ? 'Plastisol: max 2 solid colors' : 'Plastisol: maks 2 warna solid'}
                </span>
              )}
            </div>

            {quota && (
              <div className="flex items-center gap-1.5 text-[11px]">
                <span className={`px-2.5 py-1 rounded-xl border font-medium ${
                  quota.generate.unlimited || quota.generate.remaining > 0
                    ? 'border-primary/35 text-primary bg-primary/10'
                    : isLight ? 'border-slate-200 text-slate-500 bg-white' : 'border-white/10 text-zinc-400 bg-white/5'
                }`}>
                  {language === 'en' ? 'Generate: ' : 'Buat AI: '}
                  {quota.generate.unlimited ? (language === 'en' ? 'Unlimited' : 'Tak terbatas') : `${quota.generate.remaining}/${quota.generate.limit}`}
                </span>
                <span className={`px-2.5 py-1 rounded-xl border font-medium ${
                  quota.edit.unlimited || quota.edit.remaining > 0
                    ? 'border-primary/35 text-primary bg-primary/10'
                    : isLight ? 'border-slate-200 text-slate-500 bg-white' : 'border-white/10 text-zinc-400 bg-white/5'
                }`}>
                  {language === 'en' ? 'Edit: ' : 'Edit AI: '}
                  {quota.edit.unlimited ? (language === 'en' ? 'Unlimited' : 'Tak terbatas') : `${quota.edit.remaining}/${quota.edit.limit}`}
                </span>
              </div>
            )}
          </div>

          {/* 2-Column Clean Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Chat Panel + Final Design Trigger + Quick Ideas */}
            <div className={`${printAreas.length > 1 ? 'lg:col-span-6' : 'lg:col-span-7'} space-y-3`}>
              <AiChatPanel
                messages={messages}
                chatLoading={chatLoading}
                onSend={handleSendMessage}
                onSendImage={(file) => handleSendImage(file, selectedAreaIndex)}
                heightClass="h-80"
                headerTitle={language === 'en' ? 'AI Design Assistant' : 'Asisten Desain AI'}
                headerSubtitle={
                  printAreas.length > 1
                    ? (language === 'en' ? `Chat for Area ${selectedAreaIndex + 1} or attach image (📎)` : `Diskusi untuk Area ${selectedAreaIndex + 1} atau lampirkan gambar (📎)`)
                    : (language === 'en' ? 'Chat your idea or attach a reference image (📎)' : 'Tulis ide atau lampirkan gambar referensi (📎)')
                }
              />

              {readySummary && (
                <DesignSummary
                  summary={readySummary}
                  generating={generating}
                  onGenerate={handleGenerateFromChat}
                  quota={quota}
                  language={language}
                  td={td}
                  isLight={isLight}
                />
              )}

              {/* Quick Idea Chips */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className={`text-[11px] font-semibold mr-1 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                  {language === 'en' ? 'Ideas:' : 'Ide cepat:'}
                </span>
                {QUICK_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => handleSendMessage(idea)}
                    disabled={chatLoading}
                    className={`text-[11px] px-2.5 py-1 rounded-lg border transition-colors disabled:opacity-50 cursor-pointer ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 text-slate-700 hover:border-primary/50 hover:text-primary hover:bg-primary/5'
                        : 'bg-white/[0.03] border-white/10 text-zinc-300 hover:text-white hover:border-primary/50 hover:bg-primary/10'
                    }`}
                  >
                    {idea}
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Show ALL Area Cards simultaneously (no dropdown needed when 2 areas!) + Recent Designs */}
            <div className={`${printAreas.length > 1 ? 'lg:col-span-6' : 'lg:col-span-5'} space-y-4`}>
              <div className={printAreas.length > 1 ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'space-y-4'}>
                {printAreas.map((area, areaIdx) => {
                  const previewDesign = getAreaPreviewDesign(areaIdx);
                  const isTarget = selectedAreaIndex === areaIdx;
                  const isAreaGenerating = generating && isTarget;
                  const isAreaEditing = editingAreaIdx === areaIdx;
                  const isAreaEnhancing = enhancingAreaIdx === areaIdx;
                  const areaEditVal = areaEditPrompts[areaIdx] || '';

                  return (
                    <div
                      key={areaIdx}
                      onClick={() => {
                        if (selectedAreaIndex !== areaIdx) setSelectedAreaIndex(areaIdx);
                      }}
                      className={`rounded-2xl border p-3.5 transition-all ${
                        printAreas.length > 1 && isTarget
                          ? isLight
                            ? 'bg-white border-primary/60 ring-2 ring-primary/15 shadow-sm'
                            : 'bg-ink/80 border-primary/60 ring-1 ring-primary/25'
                          : isLight
                          ? 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                          : 'bg-ink/70 border-white/10 hover:border-white/20'
                      }`}
                    >
                      {/* Card Header */}
                      <div className={`flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b ${
                        isLight ? 'border-slate-200' : 'border-white/10'
                      }`}>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className={`text-xs font-bold uppercase tracking-wider truncate ${isLight ? 'text-slate-800' : 'text-white'}`}>
                              {language === 'en' ? `Area ${areaIdx + 1}` : `Desain Area ${areaIdx + 1}`}
                            </p>
                            {printAreas.length > 1 && isTarget && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-primary/15 text-primary shrink-0">
                                AI
                              </span>
                            )}
                          </div>
                          <p className={`text-[11px] truncate ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                            {td(getPositionLabel(area.position))}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              aiUploadTargetRef.current = areaIdx;
                              aiFileInputRef.current?.click();
                            }}
                            disabled={chatLoading || generating}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                              isLight
                                ? 'bg-white border-slate-200 text-slate-700 hover:border-primary hover:text-primary'
                                : 'bg-white/5 border-white/10 text-zinc-200 hover:border-primary/50 hover:text-white'
                            }`}
                          >
                            <UploadCloud size={12} className="text-primary" />
                            <span>{previewDesign ? (language === 'en' ? 'Replace' : 'Ganti') : 'Upload'}</span>
                          </button>

                          {area?.design?.imageUrl && (
                            <button
                              type="button"
                              onClick={() => handleAreaRemove(areaIdx)}
                              title={language === 'en' ? 'Remove design' : 'Hapus desain'}
                              className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                                isLight
                                  ? 'bg-white border-slate-200 text-slate-500 hover:text-red-500 hover:border-red-300'
                                  : 'bg-white/5 border-white/10 text-zinc-400 hover:text-red-400 hover:border-red-500/40'
                              }`}
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Main Content State */}
                      {isAreaGenerating ? (
                        <div className="py-8 flex flex-col items-center justify-center text-center">
                          <Loader2 className="w-7 h-7 animate-spin text-primary mb-2" />
                          <p className={`text-xs font-semibold ${isLight ? 'text-slate-800' : 'text-white'}`}>
                            {language === 'en' ? 'AI is creating artwork...' : 'AI membuat artwork...'}
                          </p>
                        </div>
                      ) : previewDesign ? (
                        <div className="space-y-2.5">
                          {/* Preview Image Box */}
                          <div className={`relative aspect-square ${printAreas.length > 1 ? 'max-h-[165px]' : 'max-h-[230px]'} mx-auto rounded-xl border overflow-hidden flex items-center justify-center ${
                            isLight ? 'bg-white border-slate-200' : 'bg-black/40 border-white/10'
                          }`}>
                            <img
                              src={previewDesign.imageUrl}
                              alt={`Area ${areaIdx + 1} Design`}
                              className="w-full h-full object-contain p-2"
                            />
                            <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500 text-white shadow">
                              <Check size={9} />
                              {previewDesign.type === 'ai_generated'
                                ? 'AI'
                                : (language === 'en' ? 'Attached' : 'Terpasang')}
                            </span>
                          </div>

                          {/* Plastisol validation message if present */}
                          {!isFullColorSablon && previewDesign.validationMessage && (
                            <div className={`p-2 rounded-xl text-[10px] border ${
                              previewDesign.isValid
                                ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                                : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                            }`}>
                              {td(previewDesign.validationMessage)}
                            </div>
                          )}

                          {/* AI Edit Prompt + Enhance HD Controls */}
                          {previewDesign.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className={`rounded-xl border p-2 space-y-2 ${
                                isLight ? 'bg-white border-slate-200' : 'bg-black/30 border-white/10'
                              }`}
                            >
                              <div className="flex gap-1.5">
                                <input
                                  type="text"
                                  value={areaEditVal}
                                  onChange={(e) => setAreaEditPrompts((prev) => ({ ...prev, [areaIdx]: e.target.value }))}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleEditDesign(areaIdx);
                                  }}
                                  placeholder={language === 'en' ? 'Edit prompt...' : 'Edit prompt...'}
                                  disabled={editingAreaIdx !== null || enhancingAreaIdx !== null || editExhausted}
                                  className={`flex-1 min-w-0 rounded-lg border px-2.5 py-1.5 text-[11px] focus:outline-none focus:border-primary transition-colors disabled:opacity-50 ${
                                    isLight
                                      ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                                      : 'bg-ink border-white/15 text-white placeholder:text-zinc-500'
                                  }`}
                                />
                                <button
                                  type="button"
                                  onClick={() => handleEditDesign(areaIdx)}
                                  disabled={editingAreaIdx !== null || enhancingAreaIdx !== null || !areaEditVal.trim() || editExhausted}
                                  className="btn-gradient-primary px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed shrink-0 cursor-pointer"
                                >
                                  {isAreaEditing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap size={12} />}
                                  <span>Edit</span>
                                </button>
                              </div>

                              <div className="flex items-center justify-between gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleEnhanceDesign(areaIdx)}
                                  disabled={enhancingAreaIdx !== null || editingAreaIdx !== null || editExhausted}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                                    isLight
                                      ? 'bg-slate-50 border-slate-200 text-slate-700 hover:border-primary hover:text-primary'
                                      : 'bg-white/5 border-white/10 text-zinc-200 hover:border-primary/50 hover:text-white'
                                  }`}
                                >
                                  {isAreaEnhancing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 size={11} className="text-primary" />}
                                  <span>{isAreaEnhancing ? '...' : 'Enhance HD'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setActiveTab('mockup')}
                                  className="inline-flex items-center gap-1 text-[10px] font-bold text-primary hover:underline cursor-pointer"
                                >
                                  <Image size={12} />
                                  <span>Mockup 3D →</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        /* Clean Empty State for this specific Area */
                        <div className="py-6 px-2 text-center flex flex-col items-center justify-center">
                          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-2.5">
                            <Sparkles size={18} />
                          </div>
                          <p className={`text-xs font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                            {language === 'en' ? `Area ${areaIdx + 1} Empty` : `Area ${areaIdx + 1} Kosong`}
                          </p>
                          <p className={`text-[11px] mt-1 leading-snug ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                            {printAreas.length > 1
                              ? (language === 'en' ? 'Generate via AI chat or upload directly.' : 'Buat lewat AI chat atau upload di sini.')
                              : (language === 'en' ? 'Discuss your idea on the left or upload image here.' : 'Diskusikan ide di kiri atau upload gambar di sini.')}
                          </p>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              aiUploadTargetRef.current = areaIdx;
                              aiFileInputRef.current?.click();
                            }}
                            disabled={chatLoading}
                            className="mt-3 btn-gradient-primary px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            <UploadCloud size={13} />
                            <span>{language === 'en' ? 'Upload Image' : 'Upload Gambar'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Generated Variations Strip (when multiple AI results exist in this session) */}
              {chatResults.length > 1 && (
                <div className={`rounded-2xl border p-3 ${
                  isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-ink/60 border-white/10'
                }`}>
                  <p className={`text-[10px] font-bold tracking-wider uppercase mb-2 ${isLight ? 'text-slate-600' : 'text-zinc-400'}`}>
                    {language === 'en'
                      ? `Session Results (apply to Area ${selectedAreaIndex + 1})`
                      : `Variasi AI Sesi Ini (terapkan ke Area ${selectedAreaIndex + 1})`}
                  </p>
                  <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {chatResults.map((r, i) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handleSelectResult(r)}
                        className={`relative shrink-0 w-14 h-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                          activePreviewDesign?.id === r.id
                            ? 'border-primary ring-2 ring-primary/30'
                            : isLight ? 'border-slate-200 hover:border-primary/50' : 'border-white/10 hover:border-primary/50'
                        }`}
                      >
                        <img src={r.imageUrl} alt={`Variasi ${i + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Compact Recent Designs without scrollbar */}
              {historyDesigns.length > 0 && (
                <div className={`rounded-2xl border p-3.5 ${
                  isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-ink/60 border-white/10'
                }`}>
                  <div className="flex items-center justify-between mb-2.5">
                    <div className="flex items-center gap-1.5">
                      <Clock className={`w-3.5 h-3.5 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`} />
                      <span className={`text-[11px] font-bold tracking-wider uppercase ${isLight ? 'text-slate-700' : 'text-zinc-300'}`}>
                        {language === 'en' ? 'Recent Designs' : 'Desain Terakhir'}
                      </span>
                    </div>
                    <span className={`text-[10px] ${isLight ? 'text-slate-400' : 'text-zinc-500'}`}>
                      {language === 'en' ? 'Tap to apply' : 'Klik untuk pakai'}
                    </span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {historyDesigns.slice(0, 12).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => handleSelectHistory(d)}
                        className={`relative shrink-0 w-16 h-16 rounded-xl overflow-hidden border transition-all group cursor-pointer ${
                          activePreviewDesign?.id === d.id
                            ? 'border-primary ring-2 ring-primary/30'
                            : isLight
                            ? 'bg-white border-slate-200 hover:border-primary/60'
                            : 'bg-black/40 border-white/10 hover:border-primary/60'
                        }`}
                        title={d.prompt || 'Desain'}
                      >
                        <img src={d.imageUrl} alt="History" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                          <span className="text-white text-[9px] font-bold bg-primary px-1.5 py-0.5 rounded">
                            {language === 'en' ? 'Use' : 'Pakai'}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'mockup' && (
        <Step4MockupTab
          printAreas={printAreas}
          shirtColor={shirtColor}
          shirtColorName={config?.color}
          shirtModelName={config?.shirtModel}
          sablonType={config?.sablonType}
          isLongSleeve={isLongSleeve}
        />
      )}

      {activeTab === 'ar' && (
        <Step4ARTab
          design={activeDesign || printAreas[0]?.design}
          shirtColor={shirtColor}
          setShirtColor={setShirtColor}
          printAreas={printAreas}
          onBack={() => setActiveTab('mockup')}
        />
      )}

      {/* History/Result Area Picker Modal (Portal to body so it centers in viewport) */}
      {pendingHistoryDesign && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in"
          onClick={() => setPendingHistoryDesign(null)}
        >
          <div
            className="bg-[#170e1c] border border-white/15 rounded-3xl p-6 max-w-sm w-full shadow-2xl relative overflow-hidden my-auto animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute -top-16 -right-16 w-32 h-32 bg-primary/20 rounded-full blur-2xl pointer-events-none" />
            <h3 className="text-white font-bold text-base mb-1 tracking-wide">
              {language === 'en' ? 'Select Print Area' : 'Pilih Area Cetak'}
            </h3>
            <p className="text-gray-400 text-xs mb-4">
              {language === 'en' ? 'Apply this design to which area?' : 'Terapkan desain ini ke area mana?'}
            </p>
            <div className="aspect-square w-32 mx-auto rounded-2xl overflow-hidden border border-white/10 bg-black/40 mb-4 p-2">
              <img src={pendingHistoryDesign.imageUrl} alt="Preview" className="w-full h-full object-contain" />
            </div>
            <div className="space-y-2">
              {printAreas.map((area, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleConfirmHistoryArea(i)}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl border border-white/10 bg-white/[0.03] hover:border-primary/50 hover:bg-primary/10 transition-all text-left group"
                >
                  <div className="w-8 h-8 rounded-xl bg-primary/20 group-hover:bg-primary flex items-center justify-center text-primary group-hover:text-white text-xs font-bold transition-colors">
                    {i + 1}
                  </div>
                  <div>
                    <p className="text-white text-sm font-semibold">{language === 'en' ? `Area ${i + 1}` : `Area ${i + 1}`}</p>
                    <p className="text-gray-400 text-xs">{td(getPositionLabelById(area.position))}</p>
                  </div>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPendingHistoryDesign(null)}
              className="w-full mt-4 py-2.5 text-gray-400 text-xs font-medium hover:text-white transition-colors cursor-pointer"
            >
              {language === 'en' ? 'Cancel' : 'Batal'}
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Navigation */}
      <div className={`flex items-center gap-2.5 sm:gap-4 mt-8 pt-5 sm:pt-6 border-t ${isLight ? 'border-slate-200' : 'border-white/10'}`}>
        <button
          type="button"
          onClick={handlePrev}
          className={`flex items-center justify-center gap-1.5 py-3 px-4 sm:px-6 min-h-[44px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-semibold shrink-0 cursor-pointer transition-colors ${
            isLight
              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
              : 'btn-glass text-gray-300 hover:text-white'
          }`}
        >
          <Icon name="arrow-left" size={16} /> <span>{language === 'en' ? 'Back' : 'Kembali'}</span>
        </button>
        <button
          type="button"
          onClick={handleNext}
          disabled={uploadingAreaIndex !== null}
          className="btn-gradient-primary flex-1 flex items-center justify-center gap-2 py-3 px-4 sm:px-6 min-h-[44px] rounded-xl sm:rounded-2xl text-xs uppercase tracking-wider font-bold shadow-lg shadow-primary/25 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer text-center"
        >
          {uploadingAreaIndex !== null ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span className="truncate">{language === 'en' ? 'Uploading Design...' : 'Mengunggah Desain...'}</span>
            </>
          ) : (
            <>
              <span>{nextButtonLabel}</span>
              <Icon name="arrow-right" size={16} className="shrink-0" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
