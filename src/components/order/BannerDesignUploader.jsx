import { useRef, useState } from 'react';
import { UploadCloud, RefreshCw, Trash2, CheckCircle2, AlertCircle, Loader2, FileImage } from 'lucide-react';
import {
  BANNER_ALLOWED_EXTENSIONS,
  BANNER_ALLOWED_MIME_TYPES,
  BANNER_MAX_FILE_SIZE_BYTES,
} from '../../utils/bannerPricing';

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Dedicated drag-and-drop & file picker uploader for Printing Banner designs.
 * Strictly validates PNG, JPG, and JPEG formats & displays processing feedback.
 */
export default function BannerDesignUploader({
  design,
  uploading = false,
  onUploadFile,
  onRemove,
  isLight = false,
  language = 'id',
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState('');

  const validateFile = (file) => {
    if (!file) return null;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const mimeOk = BANNER_ALLOWED_MIME_TYPES.includes(file.type.toLowerCase());
    const extOk = BANNER_ALLOWED_EXTENSIONS.includes(ext);

    if (!mimeOk && !extOk) {
      return language === 'en'
        ? 'Unsupported format. Please upload a PNG, JPG, or JPEG file.'
        : 'Format file tidak didukung. Gunakan file PNG, JPG, atau JPEG.';
    }

    if (file.size > BANNER_MAX_FILE_SIZE_BYTES) {
      return language === 'en'
        ? 'File is too large. Maximum allowed size is 10 MB.'
        : 'Ukuran file terlalu besar. Maksimal ukuran file adalah 10 MB.';
    }

    return null;
  };

  const handleFileSelected = async (file) => {
    if (!file) return;
    setLocalError('');
    const errMsg = validateFile(file);
    if (errMsg) {
      setLocalError(errMsg);
      return;
    }
    await onUploadFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (uploading) return;
    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) {
      handleFileSelected(droppedFile);
    }
  };

  const hasDesign = Boolean(design?.imageUrl);

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
        isLight
          ? 'bg-slate-50/90 border-slate-200 text-slate-800'
          : 'bg-white/[0.025] border-white/10 text-white'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <p className="text-primary text-[11px] font-bold uppercase tracking-[1.5px] leading-none">
            {language === 'en' ? 'Upload Banner Design' : 'Upload Desain Banner'}
          </p>
          <p className={`text-[11px] mt-1 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
            {language === 'en'
              ? 'Supported formats: PNG, JPG, JPEG (Max. 10 MB)'
              : 'Format file yang didukung: PNG, JPG, JPEG (Maks. 10 MB)'}
          </p>
        </div>

        {hasDesign && !uploading && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold shrink-0">
            <CheckCircle2 size={12} />
            <span>{language === 'en' ? 'Uploaded' : 'Siap Cetak'}</span>
          </span>
        )}
      </div>

      {/* Hidden File Input */}
      <input
        ref={inputRef}
        type="file"
        accept=".png,.jpg,.jpeg,image/png,image/jpeg"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) handleFileSelected(f);
        }}
      />

      {/* Upload Dropzone OR Uploaded Preview Card */}
      {!hasDesign ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragging(false);
          }}
          onDrop={handleDrop}
          onClick={() => !uploading && inputRef.current?.click()}
          className={`relative rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-all cursor-pointer ${
            dragging
              ? 'border-primary bg-primary/15 scale-[1.01]'
              : isLight
              ? 'border-slate-300 bg-white hover:border-primary/60 hover:bg-primary/[0.03]'
              : 'border-white/15 bg-black/25 hover:border-primary/60 hover:bg-primary/[0.04]'
          } ${uploading ? 'pointer-events-none opacity-80' : ''}`}
        >
          {uploading ? (
            <div className="flex flex-col items-center justify-center py-4">
              <Loader2 className="w-9 h-9 text-primary animate-spin mb-3" />
              <p className="text-sm font-bold text-primary">
                {language === 'en' ? 'Processing & uploading design...' : 'Sedang memproses & mengunggah desain...'}
              </p>
              <p className={`text-xs mt-1 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                {language === 'en' ? 'Please wait a moment' : 'Harap tunggu sebentar'}
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center">
              <div className="w-12 h-12 rounded-2xl bg-primary/15 border border-primary/25 text-primary flex items-center justify-center mb-3 shadow-inner">
                <UploadCloud size={24} />
              </div>
              <p className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {language === 'en'
                  ? 'Drag & drop banner design here'
                  : 'Tarik & lepas file desain banner ke sini'}
              </p>
              <p className={`text-xs mt-1 mb-4 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                {language === 'en' ? 'or select directly from your device' : 'atau pilih file langsung dari perangkat Anda'}
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  inputRef.current?.click();
                }}
                className="btn-gradient-primary px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider shadow-lg shadow-primary/20 cursor-pointer"
              >
                {language === 'en' ? 'Choose Design File' : 'Pilih Desain Banner'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragging(false);
          }}
          onDrop={handleDrop}
          className={`rounded-2xl border p-4 transition-all ${
            dragging
              ? 'border-primary bg-primary/10'
              : isLight
              ? 'bg-white border-slate-200'
              : 'bg-black/30 border-emerald-500/35'
          }`}
        >
          <div className="flex flex-col sm:flex-row items-center gap-4">
            {/* Uploaded Thumbnail */}
            <div
              className={`relative w-full sm:w-28 h-28 rounded-xl border p-2 flex items-center justify-center shrink-0 overflow-hidden ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-black/50 border-white/10'
              }`}
            >
              <img
                src={design.imageUrl}
                alt={design.fileName || 'Desain Banner'}
                className="w-full h-full object-contain"
              />
              {uploading && (
                <div className="absolute inset-0 bg-black/70 backdrop-blur-xs flex flex-col items-center justify-center text-white">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              )}
            </div>

            {/* File Metadata & Actions */}
            <div className="flex-1 min-w-0 w-full">
              <div className="flex items-start gap-2">
                <FileImage size={16} className="text-primary shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-bold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    {design.fileName || (language === 'en' ? 'Uploaded Banner Artwork' : 'Desain Banner Terunggah')}
                  </p>
                  <p className={`text-[11px] font-mono mt-0.5 ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                    {design.fileSize ? `${formatFileSize(design.fileSize)} • ` : ''}
                    {language === 'en' ? 'Applied to Live Mockup' : 'Aktif pada Live Mockup Banner'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-4">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => inputRef.current?.click()}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                    isLight
                      ? 'bg-slate-100 border-slate-200 text-slate-800 hover:border-primary/40 hover:text-primary'
                      : 'bg-white/5 border-white/15 text-white hover:border-primary/50 hover:bg-primary/15'
                  }`}
                >
                  <RefreshCw size={13} className={uploading ? 'animate-spin' : ''} />
                  <span>{language === 'en' ? 'Replace Design' : 'Ganti Desain'}</span>
                </button>

                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    setLocalError('');
                    onRemove?.();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-pink-500/30 bg-pink-500/10 text-pink-400 hover:bg-pink-500/20 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                >
                  <Trash2 size={13} />
                  <span>{language === 'en' ? 'Remove Design' : 'Hapus Desain'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Validation Error Banner */}
      {localError && (
        <div className="mt-3 p-3 rounded-xl bg-pink-500/15 border border-pink-500/35 text-pink-300 text-xs flex items-start gap-2 font-medium">
          <AlertCircle size={15} className="shrink-0 mt-0.5 text-pink-400" />
          <span>{localError}</span>
        </div>
      )}
    </div>
  );
}
