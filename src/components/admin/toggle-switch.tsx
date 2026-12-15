"use client";

import { cn } from "@/lib/format";

/**
 * An on/off control for the admin screens: a bordered pill with a sliding switch and its state in words ("Active" /
 * "Off"), so it reads as something to press. The look follows the state; the page decides what pressing does.
 * Real `switch` semantics: a button with `aria-checked`, at least 44px tall.
 */
export function ToggleSwitch({
  checked,
  onToggle,
  onLabel = "On",
  offLabel = "Off",
  label,
  labelledBy,
  disabled,
  testId,
}: {
  checked: boolean;
  onToggle: () => void;
  /** The state in words, shown beside the switch. */
  onLabel?: string;
  offLabel?: string;
  /** What the switch controls, for screen readers (when no visible label points at it with `labelledBy`). */
  label?: string;
  labelledBy?: string;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      data-testid={testId}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "group inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-full bg-white py-1.5 pr-5 pl-2 text-sm font-bold shadow-sm ring-1 transition-[background-color,box-shadow] hover:bg-slate-50 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45",
        checked ? "text-success ring-success/40" : "text-slate-700 ring-slate-300 hover:ring-slate-400",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "relative inline-block h-7 w-12 shrink-0 rounded-full transition-colors duration-200",
          checked ? "bg-success" : "bg-slate-300",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform duration-200 motion-reduce:transition-none",
            checked && "translate-x-5",
          )}
        />
      </span>
      {checked ? onLabel : offLabel}
    </button>
  );
}
