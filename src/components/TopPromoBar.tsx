import { X } from 'lucide-react';

interface TopPromoBarProps {
  onDismiss: () => void;
}

export function TopPromoBar({ onDismiss }: TopPromoBarProps) {
  return (
    <div className="bg-[#0E3B2B] text-[#F8FCF9] border-b border-[#164E3B] px-4 py-2 text-[11px] sm:text-xs">
      <div className="max-w-[1200px] mx-auto flex items-center justify-center relative pr-6">
        <p className="text-center tracking-wide leading-snug">
          <span className="font-semibold text-[#CCF0E2]">Free Shipping on All Orders</span>
          <span className="mx-2 text-[#6FA590]">·</span>
          <span>Buy 1, Get 1 Free + Extra 15% Off</span>
          <span className="hidden sm:inline text-[#B7DAC9]"> (Code BF15 Auto-Applied)</span>
        </p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss announcement"
          className="absolute right-0 p-1 text-[#99C2B1] hover:text-[#FFFFFF] transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
