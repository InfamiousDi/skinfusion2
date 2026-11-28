export function Footer() {
  return (
    <footer className="bg-[#F8FCF9] border-t border-[#D1E7DC] text-[#3E5C50]">
      <div className="max-w-[1200px] mx-auto px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[#D1E7DC]">
          <div className="md:col-span-5 space-y-2.5">
            <p className="font-serif text-2xl font-semibold text-[#0E3B2B] tracking-tight">
              Skinfusion
            </p>
            <p className="text-xs text-[#3E5C50] leading-relaxed max-w-sm">
              Korean hydrocolloid acne patches infused with Salicylic Acid &amp; Tea Tree Essence. Thin, clear protection across four precision diameters (8mm–14mm).
            </p>
          </div>

          <div className="md:col-span-4 space-y-2 text-xs">
            <p className="font-semibold uppercase tracking-[0.14em] text-[10px] text-[#0D9488]">
              Fulfillment &amp; Returns
            </p>
            <p className="text-[#3E5C50] leading-relaxed">
              Free Shipping on all products — dispatched directly from our dedicated fulfillment centers.
            </p>
            <p className="text-[#617F72]">
              Backed by our 30-day hassle-free return guarantee.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2 text-xs">
            <p className="font-semibold uppercase tracking-[0.14em] text-[10px] text-[#0D9488]">
              Contact &amp; Office
            </p>
            <p>
              <a
                href="mailto:skinfusionco@gmail.com"
                className="font-medium text-[#0E3B2B] hover:text-[#0D9488] underline underline-offset-4 decoration-[#B7DAC9]"
              >
                skinfusionco@gmail.com
              </a>
            </p>
            <p className="text-[#617F72] leading-relaxed">
              1304 Victor Blvd, North Hollywood, California 91606
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#617F72]">
          <p>© {new Date().getFullYear()} Skinfusion. All rights reserved.</p>
          <p>Secured by Stripe · Apple Pay · Google Pay · Link · Visa · Mastercard</p>
        </div>
      </div>
    </footer>
  );
}
