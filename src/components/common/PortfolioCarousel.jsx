import { useState } from 'react';
import { X, ZoomIn } from 'lucide-react';
import OptimizedImage from '../ui/OptimizedImage';

const PINTEREST_ASPECTS = [
  'aspect-[3/4]',
  'aspect-[4/3]',
  'aspect-[4/5]',
  'aspect-square',
  'aspect-[3/4]',
  'aspect-[5/4]',
];

export default function PortfolioCarousel({ portfolios }) {
  const [activePortfolio, setActivePortfolio] = useState(null);

  if (!portfolios || portfolios.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <p>Belum ada portfolio</p>
      </div>
    );
  }

  return (
    <>
      <div className="columns-2 md:columns-3 gap-3.5 sm:gap-5 space-y-3.5 sm:space-y-5">
        {portfolios.map((portfolio, index) => {
          const aspectClass = PINTEREST_ASPECTS[index % PINTEREST_ASPECTS.length];

          return (
            <div
              key={portfolio.id}
              onClick={() => setActivePortfolio(portfolio)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActivePortfolio(portfolio);
                }
              }}
              className="break-inside-avoid group relative rounded-2xl overflow-hidden border border-white/10 hover:border-primary/50 bg-[#18111d] shadow-lg hover:shadow-[0_14px_35px_rgba(236,74,150,0.2)] transition-all duration-300 cursor-pointer"
            >
              <OptimizedImage
                src={portfolio.image_url}
                thumbnailSrc={portfolio.thumbnail_url}
                mediumSrc={portfolio.medium_url}
                variant="medium"
                alt={portfolio.title}
                aspectRatio={aspectClass}
                containerClassName="w-full"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />

              {/* Subtle Top Right Zoom Icon on Hover */}
              <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 border border-white/20 backdrop-blur-md text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                <ZoomIn className="w-3.5 h-3.5 text-primary" />
              </div>

              {/* Gradient Caption Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4 sm:p-5">
                {portfolio.service?.name && (
                  <span className="self-start text-[10px] font-bold uppercase tracking-[1.5px] text-primary bg-primary/15 border border-primary/30 px-2.5 py-0.5 rounded-full mb-1.5 backdrop-blur-sm">
                    {portfolio.service.name}
                  </span>
                )}
                <h3 className="font-heading text-lg sm:text-xl text-white tracking-wide leading-tight">
                  {portfolio.title}
                </h3>
                {portfolio.description && (
                  <p className="text-zinc-300 text-[11px] leading-relaxed line-clamp-2 mt-1">
                    {portfolio.description}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Lightbox Preview Modal */}
      {activePortfolio && (
        <div
          onClick={() => setActivePortfolio(null)}
          className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full rounded-3xl overflow-hidden bg-[#180f1e] border border-white/15 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setActivePortfolio(null)}
              aria-label="Tutup preview"
              className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-black/70 hover:bg-primary border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="bg-black/50 max-h-[70vh] flex items-center justify-center overflow-hidden">
              <img
                src={activePortfolio.image_url}
                alt={activePortfolio.title}
                className="w-full max-h-[70vh] object-contain"
              />
            </div>

            <div className="p-5 sm:p-6 border-t border-white/10">
              {activePortfolio.service?.name && (
                <span className="inline-block text-[10px] font-bold uppercase tracking-[1.5px] text-primary bg-primary/15 border border-primary/30 px-2.5 py-0.5 rounded-full mb-2">
                  {activePortfolio.service.name}
                </span>
              )}
              <h3 className="font-heading text-lg sm:text-xl text-white tracking-wide">
                {activePortfolio.title}
              </h3>
              {activePortfolio.description && (
                <p className="text-zinc-400 text-xs sm:text-sm mt-1.5 leading-relaxed">
                  {activePortfolio.description}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
