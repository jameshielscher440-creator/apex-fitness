"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { X, type LucideIcon } from "lucide-react";
import { clamp, pct } from "@/lib/nutrition/format";

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function Card({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("card", className)} {...props}>
      {children}
    </div>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "quiet" | "inverse";
type ButtonSize = "sm" | "md" | "lg" | "icon";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-ink text-canvas shadow-[0_8px_30px_-14px_rgba(0,0,0,0.55)] hover:opacity-90 active:opacity-80",
  secondary:
    "border border-edge bg-raised text-ink hover:bg-raised active:bg-raised",
  ghost: "text-muted hover:bg-raised hover:text-ink",
  quiet:
    "border border-edge bg-panel-2 text-ink hover:border-edge-strong hover:text-ink",
  inverse: "bg-ink text-canvas hover:bg-ink active:bg-ink/90",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 rounded-lg px-3 text-xs font-medium",
  md: "h-10 gap-2 rounded-xl px-4 text-sm font-medium",
  lg: "h-12 gap-2.5 rounded-xl px-5 text-sm font-semibold",
  icon: "h-9 w-9 rounded-xl",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex select-none items-center justify-center whitespace-nowrap outline-none transition-all duration-150 disabled:pointer-events-none disabled:opacity-40",
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function IconButton({
  label,
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-edge bg-panel-2 text-muted transition hover:border-edge-strong hover:bg-raised hover:text-ink",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

type BadgeTone = "violet" | "emerald" | "amber" | "sky" | "muted" | "white";

const badgeTones: Record<BadgeTone, string> = {
  violet: "border-violet-400/20 bg-violet-400/10 text-violet-200",
  emerald: "border-emerald-400/20 bg-emerald-400/10 text-emerald-200",
  amber: "border-amber-400/20 bg-amber-400/10 text-amber-200",
  sky: "border-sky-400/20 bg-sky-400/10 text-sky-200",
  muted: "border-edge bg-raised text-muted",
  white: "border-edge bg-raised text-ink",
};

export function Badge({
  children,
  tone = "muted",
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.1em]",
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  target,
  color = "#a78bfa",
  className,
  height = "h-1.5",
  trackClassName,
}: {
  value: number;
  target: number;
  color?: string;
  className?: string;
  height?: string;
  trackClassName?: string;
}) {
  const percent = clamp(pct(value, target), 0, 100);
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={Math.round(target)}
      aria-valuenow={Math.round(value)}
      className={cn("w-full overflow-hidden rounded-full bg-raised", height, trackClassName, className)}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500 ease-out"
        style={{
          width: `${percent}%`,
          backgroundColor: color,
          boxShadow: `0 0 12px ${color}18`,
        }}
      />
    </div>
  );
}

export function Ring({
  value,
  target,
  color = "#c4b5fd",
  size = 82,
  thickness = 7,
  children,
}: {
  value: number;
  target: number;
  color?: string;
  size?: number;
  thickness?: number;
  children?: ReactNode;
}) {
  const percent = clamp(pct(value, target), 0, 100);
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={Math.round(target)}
      aria-valuenow={Math.round(value)}
      className="relative shrink-0 rounded-full"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(${color} ${percent * 3.6}deg, color-mix(in srgb, var(--color-ink) 8%, transparent) 0deg)`,
      }}
    >
      <div
        className="absolute flex items-center justify-center rounded-full bg-panel"
        style={{ inset: thickness }}
      >
        {children}
      </div>
    </div>
  );
}

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
  size = "md",
}: {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <div
      className={cn(
        "grid rounded-xl border border-edge bg-canvas/60 p-1",
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const Icon = option.icon;
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg font-medium transition-all duration-150",
              size === "sm" ? "h-7 px-2 text-[11px]" : "h-8 px-2.5 text-xs",
              active
                ? "bg-raised text-ink shadow-sm"
                : "text-muted hover:text-ink",
            )}
          >
            {Icon ? <Icon className="h-3.5 w-3.5" strokeWidth={1.8} /> : null}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = "lg",
  bodyClassName,
  hideClose = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  bodyClassName?: string;
  hideClose?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const focusTimer = window.setTimeout(() => {
      (closeRef.current ?? panelRef.current)?.focus();
    }, 40);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(timer.current);
      window.clearTimeout(focusTimer);
    };
  }, [open, onClose]);

  const timer = useRef<number | undefined>(undefined);
  if (!mounted || !open) return null;

  const widthClass = {
    sm: "sm:max-w-md",
    md: "sm:max-w-xl",
    lg: "sm:max-w-3xl",
    xl: "sm:max-w-5xl",
  }[size];

  return createPortal(
    <div
      className="fade-enter fixed inset-0 z-[80] flex items-end justify-center bg-black/65 backdrop-blur-[3px] sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "sheet-enter relative flex max-h-[94dvh] w-full flex-col overflow-hidden border border-edge bg-panel shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] outline-none sm:rounded-[26px]",
          "rounded-t-[28px]",
          widthClass,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-edge px-5 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0">
            <h2 id={titleId} className="text-[17px] font-semibold tracking-[-0.02em] text-ink">
              {title}
            </h2>
            {subtitle ? <p className="mt-1 text-xs leading-relaxed text-muted">{subtitle}</p> : null}
          </div>
          {!hideClose ? (
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-edge bg-panel-2 text-muted transition hover:bg-raised hover:text-ink"
              aria-label="Close dialog"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6", !footer && "pb-[calc(1.25rem+env(safe-area-inset-bottom))]", bodyClassName)}>
          {children}
        </div>
        {footer ? (
          <div className="border-t border-edge bg-panel-2/92 px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:pb-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-[0.09em] text-muted">{label}</span>
        {hint ? <span className="text-[10px] text-faint">{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-6 w-10 shrink-0 rounded-full border transition-colors duration-200",
        checked ? "border-ink bg-ink" : "border-edge bg-raised",
      )}
    >
      <span
        className={cn(
          "absolute top-[3px] h-4 w-4 rounded-full shadow-sm transition-transform duration-200",
          checked ? "translate-x-[19px] bg-canvas" : "translate-x-[3px] bg-muted",
        )}
      />
    </button>
  );
}

export function SectionLabel({
  children,
  action,
  className,
}: {
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{children}</h3>
      {action}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  detail,
  action,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-edge bg-panel-2 px-6 py-8 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-edge bg-panel-2 text-muted">
        <Icon className="h-4.5 w-4.5" />
      </div>
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-faint">{detail}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-raised", className)} />;
}
