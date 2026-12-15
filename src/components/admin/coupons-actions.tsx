"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/format";
import { Modal } from "@/components/ui/modal";
import { darkButton, lightButton } from "./offer-actions";
import { ToggleSwitch } from "./toggle-switch";
import { createCouponAction, setCouponActiveAction, updateCouponAction } from "@/modules/commerce/actions";
import { lastIstDate } from "@/modules/commerce/offers";
import type { CouponView } from "@/modules/commerce/service";
import type { CommerceErrorCode, CouponRuleError } from "@/modules/commerce/types";

// The two interactive bits of the admin coupons page. The page itself is a server component.

const RULE_MESSAGES: Record<CouponRuleError, string> = {
  bad_code: "The code must be 4 to 20 letters or digits.",
  bad_percent: "A percent discount must be between 1 and 90.",
  bad_fixed: "A fixed discount must be at least ₹1.",
  fixed_too_high: "That discount would leave less than ₹1 to pay on this product.",
  unknown_product: "That course or bundle doesn't exist.",
  ends_in_past: "The last day must be today or later.",
  bad_max_uses: "Max uses must be at least 1, or left empty.",
  max_uses_below_used: "Max uses cannot be lower than the number of times the coupon was already used.",
};
const CODE_MESSAGES: Partial<Record<CommerceErrorCode, string>> = {
  duplicate_code: "A coupon with this code already exists.",
  forbidden: "Only admins can manage coupons.",
};
const GENERIC = "Could not save the coupon. Check the fields and try again.";

export type ProductOption = { value: string; label: string };

// The look of a field without its width. `cn` only joins classes (no tailwind-merge), so a field that must not be full
// width uses this instead of overriding `w-full`: the stylesheet, not the class order, decides which width wins.
const fieldLook =
  "min-h-11 min-w-0 rounded-xl border-[1.5px] border-line bg-paper px-3.5 text-[15px] text-ink outline-none focus:border-brand-600 focus:shadow-focus";
const field = `${fieldLook} w-full`;
const labelText = "mb-1.5 block text-xs font-bold tracking-wider text-slate-600 uppercase";

/** Today in India time as YYYY-MM-DD, for the date field's minimum. */
const todayIst = () => new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

export function CreateCouponForm({ products }: { products: ProductOption[] }) {
  const router = useRouter();
  const [kind, setKind] = useState<"percent" | "fixed">("percent");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  async function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    const maxUses = String(data.get("maxUses") ?? "").trim();
    setPending(true);
    setError(null);
    setSaved(null);
    try {
      const result = await createCouponAction({
        code: String(data.get("code") ?? ""),
        kind,
        value: Number(data.get("value")),
        product: String(data.get("product") ?? ""),
        endsOn: String(data.get("endsOn") ?? ""),
        maxUses: maxUses === "" ? null : Number(maxUses),
        oncePerLearner: data.get("oncePerLearner") === "on",
      });
      if (result.ok) {
        setSaved(`Coupon ${result.coupon.code} created.`);
        form.reset();
        setKind("percent");
        router.refresh();
      } else {
        const reason = result.reason as CouponRuleError | undefined; // a coupon create only returns coupon reasons
        setError((reason && RULE_MESSAGES[reason]) ?? CODE_MESSAGES[result.code] ?? GENERIC);
      }
    } catch {
      setError(GENERIC);
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      data-testid="coupon-form"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(e.currentTarget);
      }}
    >
      <label>
        <span className={labelText}>Code</span>
        <input
          name="code"
          required
          maxLength={20}
          autoComplete="off"
          placeholder="DIWALI25"
          className={cn(field, "uppercase placeholder:normal-case")}
        />
      </label>
      <fieldset>
        <legend className={labelText}>Discount</legend>
        <div className="flex gap-2">
          <select
            aria-label="Discount type"
            value={kind}
            onChange={(e) => setKind(e.target.value === "fixed" ? "fixed" : "percent")}
            className={cn(fieldLook, "shrink-0")}
          >
            <option value="percent">%</option>
            <option value="fixed">₹</option>
          </select>
          <input
            name="value"
            type="number"
            required
            min={1}
            max={kind === "percent" ? 90 : undefined}
            step={1}
            inputMode="numeric"
            aria-label={kind === "percent" ? "Percent off" : "Rupees off"}
            placeholder={kind === "percent" ? "1–90" : "Rupees"}
            className={cn(field, "flex-1")}
          />
        </div>
      </fieldset>
      <label>
        <span className={labelText}>Works on</span>
        <select name="product" defaultValue="" className={field}>
          <option value="">Any course or bundle</option>
          {products.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className={labelText}>Last day (India time)</span>
        <input name="endsOn" type="date" required min={todayIst()} className={field} />
      </label>
      <label>
        <span className={labelText}>Max uses (optional)</span>
        <input
          name="maxUses"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          placeholder="No limit"
          className={field}
        />
      </label>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 sm:col-span-2 lg:col-span-2">
        <input type="checkbox" name="oncePerLearner" className="mt-1 size-4 shrink-0 accent-brand-600" />
        <span>
          <span className="block text-sm font-bold text-ink">Once per person</span>
          <span className="block text-[13px] text-slate-600">
            Anyone with the code can use it, but each learner only once. Good for a session where you don&apos;t know
            how many will join.
          </span>
        </span>
      </label>
      <div className="flex flex-col justify-end gap-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-800 disabled:opacity-45"
        >
          {pending ? "Saving…" : "Create coupon"}
        </button>
      </div>
      {(error || saved) && (
        <p
          role={error ? "alert" : "status"}
          data-testid="coupon-form-message"
          className={cn("text-sm font-medium sm:col-span-2 lg:col-span-3", error ? "text-danger" : "text-success")}
        >
          {error ?? saved}
        </p>
      )}
    </form>
  );
}

/**
 * Switches a coupon on or off. The list reloads from the server afterwards, so it always shows the saved value. The
 * coupon in the live top bar (D108) asks first: switching it off hides the bar.
 */
export function CouponActiveToggle({
  couponId,
  active,
  code,
  inBar = false,
}: {
  couponId: string;
  active: boolean;
  code: string;
  inBar?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const keepRef = useRef<HTMLButtonElement>(null);

  // The switch is replaced by the question: move focus to the safe answer so it is not lost.
  useEffect(() => {
    if (confirming) keepRef.current?.focus();
  }, [confirming]);

  async function toggle() {
    setPending(true);
    setError(false);
    setConfirming(false);
    try {
      const result = await setCouponActiveAction({ couponId, active: !active });
      if (result.ok) router.refresh();
      else setError(true);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  if (confirming) {
    return (
      <div className="flex flex-col items-start gap-2 sm:max-w-64" data-testid="coupon-bar-confirm">
        <p role="alert" className="text-sm font-medium text-ink">
          This coupon is in the top bar. Switching it off hides the bar.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={pending} onClick={() => void toggle()} className={darkButton}>
            Switch off
          </button>
          <button
            ref={keepRef}
            type="button"
            disabled={pending}
            onClick={() => setConfirming(false)}
            className={lightButton}
          >
            Keep it on
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <ToggleSwitch
        checked={active}
        onToggle={() => (active && inBar ? setConfirming(true) : void toggle())}
        onLabel="Active"
        offLabel="Off"
        label={`${code} active`}
        disabled={pending}
        testId="coupon-active"
      />
      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          Could not change it. Try again.
        </p>
      )}
    </div>
  );
}

/**
 * "Edit" on a coupon card: a dialog with the same fields as the create form, filled with what is saved. The code stays
 * fixed (it is printed and shared). An expired coupon opens with the last day empty and a note: pick a new day and
 * saving brings it back to life, so the admin never has to create the same code again.
 */
export function EditCouponButton({
  coupon,
  products,
  expired,
}: {
  coupon: CouponView;
  products: ProductOption[];
  expired: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        data-testid="coupon-edit"
        aria-label={`${expired ? "Extend or edit" : "Edit"} coupon ${coupon.code}`}
        onClick={() => setOpen(true)}
        className={expired ? darkButton : lightButton}
      >
        {expired ? "Extend / edit" : "Edit"}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label={`Edit coupon ${coupon.code}`} size="md">
        {open && (
          <EditCouponForm coupon={coupon} products={products} expired={expired} onClose={() => setOpen(false)} />
        )}
      </Modal>
    </>
  );
}

function EditCouponForm({
  coupon,
  products,
  expired,
  onClose,
}: {
  coupon: CouponView;
  products: ProductOption[];
  expired: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [kind, setKind] = useState<"percent" | "fixed">(coupon.kind);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const product = coupon.productKind ? `${coupon.productKind}:${coupon.productSlug}` : "";
  // An expired coupon asks for a new last day; a live one keeps its day.
  const endsOn = expired ? "" : lastIstDate(new Date(coupon.endsAt));

  async function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    const maxUses = String(data.get("maxUses") ?? "").trim();
    setPending(true);
    setError(null);
    try {
      const result = await updateCouponAction({
        couponId: coupon.id,
        kind,
        value: Number(data.get("value")),
        product: String(data.get("product") ?? ""),
        endsOn: String(data.get("endsOn") ?? ""),
        maxUses: maxUses === "" ? null : Number(maxUses),
        oncePerLearner: data.get("oncePerLearner") === "on",
      });
      if (result.ok) {
        router.refresh();
        onClose();
      } else {
        const reason = result.reason as CouponRuleError | undefined;
        setError((reason && RULE_MESSAGES[reason]) ?? CODE_MESSAGES[result.code] ?? GENERIC);
      }
    } catch {
      setError(GENERIC);
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      data-testid="coupon-edit-form"
      className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(e.currentTarget);
      }}
    >
      <div className="sm:col-span-2">
        <h2 className="font-display text-2xl font-normal text-ink">
          Edit coupon <span className="font-mono text-brand-600">{coupon.code}</span>
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {expired
            ? "This coupon has expired. Pick a new last day to bring it back; the code stays the same."
            : "The code stays the same. Changes apply to the next checkout."}
        </p>
      </div>
      <fieldset>
        <legend className={labelText}>Discount</legend>
        <div className="flex gap-2">
          <select
            aria-label="Discount type"
            value={kind}
            onChange={(e) => setKind(e.target.value === "fixed" ? "fixed" : "percent")}
            className={cn(fieldLook, "shrink-0")}
          >
            <option value="percent">%</option>
            <option value="fixed">₹</option>
          </select>
          <input
            name="value"
            type="number"
            required
            min={1}
            max={kind === "percent" ? 90 : undefined}
            step={1}
            inputMode="numeric"
            defaultValue={coupon.kind === "fixed" ? coupon.value / 100 : coupon.value}
            aria-label={kind === "percent" ? "Percent off" : "Rupees off"}
            className={cn(field, "flex-1")}
          />
        </div>
      </fieldset>
      <label>
        <span className={labelText}>Last day (India time)</span>
        <input
          name="endsOn"
          type="date"
          required
          min={todayIst()}
          defaultValue={endsOn}
          data-autofocus={expired ? "" : undefined}
          className={field}
        />
      </label>
      <label className="sm:col-span-2">
        <span className={labelText}>Works on</span>
        <select name="product" defaultValue={product} className={field}>
          <option value="">Any course or bundle</option>
          {products.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className={labelText}>Max uses (optional)</span>
        <input
          name="maxUses"
          type="number"
          min={Math.max(coupon.usedCount, 1)}
          step={1}
          inputMode="numeric"
          defaultValue={coupon.maxUses ?? ""}
          placeholder="No limit"
          className={field}
        />
        <span className="mt-1.5 block text-[13px] text-slate-600">Used so far: {coupon.usedCount}</span>
      </label>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 self-start sm:pt-6">
        <input
          type="checkbox"
          name="oncePerLearner"
          defaultChecked={coupon.oncePerLearner}
          className="mt-1 size-4 shrink-0 accent-brand-600"
        />
        <span className="block text-sm font-bold text-ink">Once per person</span>
      </label>
      {error && (
        <p role="alert" data-testid="coupon-edit-message" className="text-sm font-medium text-danger sm:col-span-2">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
        <button type="button" onClick={onClose} className={lightButton}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-11 items-center rounded-full bg-brand-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-800 disabled:opacity-45"
        >
          {pending ? "Saving…" : expired ? "Save and reactivate" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
