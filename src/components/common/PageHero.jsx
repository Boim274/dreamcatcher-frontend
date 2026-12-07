import ScrollReveal from '../ui/ScrollReveal';

export default function PageHero({
  isLight = false,
  badge,
  titlePrefix,
  titleHighlight,
  titleSuffix,
  subtitle,
}) {
  return (
    <section
      className={`relative overflow-hidden pt-10 pb-8 sm:pt-14 sm:pb-10 px-[5%] border-b transition-colors ${
        isLight
          ? 'bg-gradient-to-b from-white via-slate-50/90 to-slate-50 border-slate-200/80 text-slate-900'
          : 'bg-[#120b16] border-white/5 text-white'
      }`}
    >
      {/* Subtle Home-matching Ambient Glows */}
      <div className="pointer-events-none absolute -top-24 left-1/4 w-80 h-80 bg-primary/15 rounded-full blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-24 right-1/4 w-80 h-80 bg-purple-600/12 rounded-full blur-[110px]" />

      <div className="relative z-10 max-w-3xl mx-auto text-center">
        <ScrollReveal direction="up" delay={100}>
          {badge && (
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-primary/25 bg-primary/10 text-primary text-[11px] font-bold tracking-wider uppercase mb-3.5 shadow-sm shadow-primary/10">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span>{badge}</span>
            </div>
          )}

          <h1
            className={`font-heading text-2xl sm:text-3xl lg:text-[38px] leading-[1.08] tracking-wide m-0 ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            {titlePrefix}{' '}
            {titleHighlight && (
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-[#ff60a8] to-primary">
                {titleHighlight}
              </span>
            )}
            {titleSuffix && (
              <>
                <br className="hidden sm:inline" />{' '}
                <span>{titleSuffix}</span>
              </>
            )}
          </h1>

          <div className="w-14 h-1 bg-gradient-to-r from-primary to-[#ff60a8] rounded-full mx-auto my-3.5" />
        </ScrollReveal>

        {subtitle && (
          <ScrollReveal direction="blur" delay={200}>
            <p
              className={`text-xs sm:text-sm max-w-xl mx-auto leading-relaxed ${
                isLight ? 'text-slate-600' : 'text-zinc-300/85'
              }`}
            >
              {subtitle}
            </p>
          </ScrollReveal>
        )}
      </div>
    </section>
  );
}
