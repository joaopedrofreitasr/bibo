import { brand } from "@/lib/config/brand";
import { cn } from "@/lib/utils";

/** Marca provisória: um "F" em uma bolha flutuante. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8", className)}>
      <rect x="2" y="2" width="28" height="28" rx="10" className="fill-primary" />
      <path d="M12 23V9h9M12 16h7" strokeWidth="3" strokeLinecap="round" fill="none" className="stroke-primary-foreground" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-xl font-semibold tracking-tight", className)}>
      <LogoMark />
      {brand.name}
    </span>
  );
}
