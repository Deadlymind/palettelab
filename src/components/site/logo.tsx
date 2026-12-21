import Link from "next/link";
import { cn } from "@/lib/utils";

/** Four colour columns of uneven height on an ink tile: a palette read as a lab rack. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7 shrink-0", className)}>
      <rect width="32" height="32" rx="8" fill="#17151f" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="none" stroke="#fff" strokeOpacity="0.14" />
      <rect x="5" y="14" width="4.4" height="12" rx="2.2" fill="#ff6b5a" />
      <rect x="10.9" y="8" width="4.4" height="18" rx="2.2" fill="#ffc145" />
      <rect x="16.8" y="17" width="4.4" height="9" rx="2.2" fill="#2fd3ae" />
      <rect x="22.7" y="11" width="4.4" height="15" rx="2.2" fill="#7c6cff" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link translate="no" href="/" className={cn("flex items-center gap-2 font-display text-[17px] font-semibold tracking-tight", className)}>
      <LogoMark />
      <span>
        Palette<span className="text-brand">Lab</span>
      </span>
    </Link>
  );
}
