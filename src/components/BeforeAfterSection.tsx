import { BEFORE_AFTER_CASES } from '../data/catalog';
import { SafeImage } from './SafeImage';

const PROTOCOL_STEPS = [
  {
    step: '01',
    title: 'Cleanse & Dry',
    description:
      'Wash the area gently and pat completely dry before applying—skip oils or heavy creams directly under the patch.',
  },
  {
    step: '02',
    title: 'Press & Seal',
    description:
      'Choose S (8mm), M (10mm), L (12mm), or XL (14mm) to cover the blemish cleanly, then press for 5 seconds to seal edges.',
  },
  {
    step: '03',
    title: 'Peel Clean',
    description:
      'Wear 6–12 hours by day or overnight. Once the center turns cloudy white, peel away gently to reveal calmer skin.',
  },
];

export function BeforeAfterSection() {
  return (
    <section
      id="results"
      className="py-16 lg:py-24 bg-[#F8FCF9] border-b border-[#D1E7DC]"
    >
      <div className="max-w-[1200px] mx-auto px-6 space-y-14">
        <div className="max-w-2xl space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0D9488]">
            Before &amp; After Application
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] text-[#0E3B2B] font-normal leading-[1.1] tracking-tight">
            Invisible coverage on skin. Calm, clean relief underneath.
          </h2>
        </div>

        {/* Two New Before & After Photos Side-by-Side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
          {BEFORE_AFTER_CASES.map((item) => (
            <article key={item.id} className="space-y-4">
              <div className="aspect-square bg-[#EBF8F2] border border-[#D1E7DC] rounded-sm overflow-hidden">
                <SafeImage
                  src={item.image}
                  alt={item.title}
                  className="w-full h-full object-cover object-center"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#617F72]">
                  <span className="font-medium text-[#0D9488]">{item.timeframe}</span>
                  <span>{item.patchUsed}</span>
                </div>
                <h3 className="font-serif text-2xl text-[#0E3B2B]">{item.title}</h3>
                <p className="text-sm text-[#3E5C50] leading-relaxed">{item.summary}</p>
              </div>
            </article>
          ))}
        </div>

        {/* Clean 3-Step Cleanse · Dry · Apply Protocol */}
        <div className="pt-10 border-t border-[#D1E7DC] grid grid-cols-1 md:grid-cols-3 gap-8">
          {PROTOCOL_STEPS.map((item) => (
            <div key={item.step} className="space-y-2">
              <p className="font-mono text-xs font-semibold text-[#0D9488]">{item.step}</p>
              <h3 className="font-serif text-xl text-[#0E3B2B]">{item.title}</h3>
              <p className="text-xs sm:text-sm text-[#3E5C50] leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
