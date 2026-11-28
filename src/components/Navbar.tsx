import { ShoppingBag, User } from 'lucide-react';
import { CURRENCIES } from '../data/catalog';
import { CurrencyCode } from '../types';

interface NavbarProps {
  currency: CurrencyCode;
  cartItemCount: number;
  userLabel?: string | null;
  onChangeCurrency: (code: CurrencyCode) => void;
  onNavigateHome: () => void;
  onOpenVault: () => void;
  onOpenCart: () => void;
}

export function Navbar({
  currency,
  cartItemCount,
  userLabel,
  onChangeCurrency,
  onNavigateHome,
  onOpenVault,
  onOpenCart,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 bg-[#F8FCF9]/95 backdrop-blur-md border-b border-[#D1E7DC]">
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onNavigateHome}
          className="text-left focus:outline-none group"
        >
          <span className="font-serif text-2xl sm:text-[26px] tracking-[-0.02em] text-[#0E3B2B] font-semibold group-hover:text-[#0D9488] transition-colors">
            Skinfusion
          </span>
        </button>

        <div className="flex items-center gap-3 sm:gap-5">
          <label className="sr-only" htmlFor="navbar-currency">
            Currency
          </label>
          <select
            id="navbar-currency"
            value={currency}
            onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
            aria-label="Select currency"
            className="text-xs font-mono text-[#3E5C50] bg-transparent border border-[#D1E7DC] hover:border-[#0E3B2B] rounded-sm px-2.5 py-1.5 focus:outline-none focus:border-[#0D9488] transition-colors cursor-pointer"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol.trim()})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenVault}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3E5C50] hover:text-[#0E3B2B] transition-colors whitespace-nowrap"
          >
            <User className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{userLabel || 'Account'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open shopping bag with ${cartItemCount} items`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-sm text-xs font-semibold tracking-wide text-[#F8FCF9] bg-[#0E3B2B] hover:bg-[#0D9488] transition-colors whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Bag</span>
            <span className="font-mono tabular-nums text-[#CCF0E2]">({cartItemCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
}
