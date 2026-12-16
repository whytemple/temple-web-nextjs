"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Check, Info, LoaderCircle, Lock, Mail, ShieldCheck, Smartphone, Tag, TriangleAlert } from "lucide-react";
import { authMessage } from "@/components/auth/messages";
import { OtpCodeStep, useCountdown } from "@/components/auth/otp-code-step";
import { useTurnstile } from "@/components/auth/use-turnstile";
import { HelplineLink } from "@/components/discover/helpline-link";
import { Button, ButtonLink } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { openCheckout, type CheckoutParams } from "@/integrations/payments/client";
import { formatPaise } from "@/lib/format";
import { sendOtp, verifyOtp } from "@/modules/auth/actions";
import { nationalDigits } from "@/lib/phone";
import { clearOfferCode, savedOfferCode } from "@/lib/offer-code-store";
import {
  checkBuyerDetailsAction,
  cancelCheckoutAction,
  confirmCheckoutAction,
  enrolFreeAction,
  orderStatusAction,
  previewCheckoutAction,
  saveBuyerDetailsAction,
  startCheckoutAction,
} from "@/modules/commerce/actions";
import {
  CODE_ERROR_CODES,
  type BuyerView,
  type CommerceErrorCode,
  type Offer,
  type PriceBreakdown,
  type ProductKind,
  type ProductView,
} from "@/modules/commerce/types";
import { CourseThumb } from "./course-thumb";

export type CheckoutProduct = { kind: ProductKind; slug: string };

/** Fixed wording per error code. The server never sends text of its own. */
const MESSAGES: Partial<Record<CommerceErrorCode, string>> = {
  coupon_invalid: "That code isn't valid.",
  coupon_expired: "That code has expired.",
  coupon_used_up: "That code has been used up.",
  coupon_not_for_this: "That code doesn't work on this course.",
  coupon_already_used: "You have already used this code.",
  rate_limited: "Too many tries. Please wait a while and try again.",
  gateway_error: "Couldn't start the payment. Try again.",
  already_owned: "You already own this course.",
  not_found: "This course isn't available right now.",
  name_invalid: "Please enter your name using letters only (up to 30).",
  name_blocked: "Please enter your name.",
  email_invalid: "Please enter a valid email address.",
  login_required: "Please verify your mobile number to continue.",
  details_required: "Please add your name and email to continue.",
  // Institution codes (D105).
  code_not_active_yet: "This code is not active yet.",
  code_used: "This code has already been used.",
  // D107: a code from a phone list works only for its own number.
  code_not_yours: "This code is linked to a different mobile number. Log in with the number you gave your institution.",
  code_in_use: "Someone is paying with this code right now. If it's yours, try again in 30 minutes.",
  offer_already_used: "You have already used an offer from this institution.",
  offer_paused: "This offer is paused right now.",
};
const messageFor = (code: CommerceErrorCode) => MESSAGES[code] ?? "Something went wrong. Please try again.";
/** A refusal of the typed code itself: the checkout drops the code and shows why. */
const COUPON_CODES = new Set<CommerceErrorCode>(CODE_ERROR_CODES);

/** The same code however it was typed (case, dash, spaces). */
const sameCode = (a: string, b: string) => {
  const plain = (s: string) => s.toUpperCase().replace(/[\s-]/g, "");
  return plain(a) === plain(b);
};

const POLL_EVERY_MS = 3000;
const POLL_FOR_MS = 60_000;
const EMAIL_SHAPE = /^\S+@\S+\.\S+$/;
const PHONE_SHAPE = /^[6-9]\d{9}$/;

type Preview = {
  product: ProductView;
  price: PriceBreakdown;
  ownedSlugs: string[];
  offer: Offer | null;
  /** Null while nobody is logged in (D102): the order step then asks for the mobile too. */
  buyer: BuyerView | null;
};
type Phase =
  | { step: "loading" }
  | { step: "unavailable"; message: string }
  | { step: "order" }
  | { step: "code" }
  | { step: "paying" }
  | { step: "enrolling" } // a ₹0 total: enrolling without the payment page (D105)
  | { step: "pending"; slow: boolean }
  | { step: "failed" }
  | { step: "success" };

type OpenOrder = { orderId: string; checkout: CheckoutParams; couponCode: string | null };

type FieldError = { field: "name" | "email" | "phone" | "form"; message: string; blocked?: boolean };

/** Where a commerce error code belongs on the order step. */
function fieldErrorFor(code: CommerceErrorCode): FieldError {
  if (code === "email_invalid") return { field: "email", message: messageFor(code) };
  if (code === "name_invalid" || code === "name_blocked") {
    return { field: "name", message: messageFor(code), blocked: code === "name_blocked" };
  }
  return { field: "form", message: messageFor(code) };
}

/**
 * V5 checkout (D92, D99, D101, D102). One order screen: items, price, coupon and the buyer's details. Logged out, it asks
 * for name, email and mobile; Continue sends the OTP, and after the code Razorpay opens at once (it stops on the order
 * screen only when the total or ownership changed). Logged in, it shows where the receipt goes, and Pay opens Razorpay.
 * The payment partner's hosted page is prefilled with the buyer's details, so no card, UPI or bank fields ever sit on
 * our pages. The server confirms the payment (and the webhook does too, so a closed tab still gets the course).
 */
export function CheckoutModal({
  product,
  onClose,
  siteKey,
}: {
  product: CheckoutProduct | null;
  onClose: () => void;
  /** The bot-check site key for sending the OTP (public, not a secret). */
  siteKey: string;
}) {
  return (
    <Modal open={product !== null} onClose={onClose} label="Checkout">
      {/* Mounted per open so each checkout starts fresh. */}
      {product && (
        <CheckoutBody key={`${product.kind}:${product.slug}`} product={product} onClose={onClose} siteKey={siteKey} />
      )}
    </Modal>
  );
}

function CheckoutBody({
  product,
  onClose,
  siteKey,
}: {
  product: CheckoutProduct;
  onClose: () => void;
  siteKey: string;
}) {
  const router = useRouter();
  const { container, getToken } = useTurnstile(siteKey);
  const [phase, setPhase] = useState<Phase>({ step: "loading" });
  const [preview, setPreview] = useState<Preview | null>(null);
  // A code from a slip's QR link is filled in (D105), never applied: the student taps Apply. This body mounts only
  // after a tap, in the browser, so reading the tab's storage here cannot differ from a server render.
  const [couponInput, setCouponInput] = useState(() => savedOfferCode() ?? "");
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  // D115: the learner's own phone-list code is applied for them. This names the institution while it is applied that
  // way (null for a code the learner typed or tapped), and Remove switches the auto-apply off for this checkout.
  const [autoInstitution, setAutoInstitution] = useState<string | null>(null);
  const autoApplyDismissed = useRef(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // The buyer's details, typed on the order step (D102).
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState("");
  const [editing, setEditing] = useState(false); // "Change" opened the fields of a known learner
  const [fieldError, setFieldError] = useState<FieldError | null>(null);
  const [sending, setSending] = useState(false);

  // The code step.
  const [code, setCode] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [resendIn, setResendIn] = useCountdown();

  // The last order whose popup closed or failed unpaid, reopened by the next Pay (see reusableOrder).
  const openOrder = useRef<OpenOrder | null>(null);

  // Closing the dialog unmounts this body: stop any polling then.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  /**
   * Asks the server for the price with a code and, if it works, shows it as applied. Returns whether it was applied.
   * `institution` is set only when the checkout applies the learner's own list code for them (D115).
   */
  const applyCode = useCallback(
    async (couponCode: string, institution: string | null = null): Promise<boolean> => {
      setApplying(true);
      setCouponMessage(null);
      try {
        const res = await previewCheckoutAction({ kind: product.kind, slug: product.slug, couponCode });
        if (!alive.current) return false;
        if (!res.ok) {
          setCouponMessage(messageFor(res.code));
          return false;
        }
        setPreview(res);
        setAppliedCode(couponCode);
        setCouponInput(couponCode);
        setAutoInstitution(institution);
        return true;
      } catch {
        if (alive.current) setCouponMessage(messageFor("unknown"));
        return false;
      } finally {
        if (alive.current) setApplying(false);
      }
    },
    [product.kind, product.slug],
  );

  /** The suggestion to apply for the learner: only their own phone-list code (D115), never the offer bar's coupon. */
  const ownListOffer = (offer: Offer | null) =>
    offer?.source === "institution" && !autoApplyDismissed.current ? offer : null;

  /** Reads the price, ownership and buyer, and fills the fields with what the profile has. No coupon: a fresh start. */
  const load = useCallback(
    () =>
      previewCheckoutAction({ kind: product.kind, slug: product.slug })
        .then((res) => {
          if (!alive.current) return;
          if (!res.ok) return setPhase({ step: "unavailable", message: messageFor(res.code) });
          setPreview(res);
          // Fill in what the profile has, never over what the buyer already typed (a late or repeated load).
          setName((typed) => typed || (res.buyer?.name ?? ""));
          setEmail((typed) => typed || (res.buyer?.email ?? ""));
          setPhase({ step: "order" });
          // D115: a learner whose own list code works here gets it applied, once; nothing is retried if it fails.
          const own = res.ownedSlugs.length === 0 ? ownListOffer(res.offer) : null;
          if (own) void applyCode(own.code, own.institution ?? "Your institution");
        })
        .catch(() => alive.current && setPhase({ step: "unavailable", message: messageFor("unknown") })),
    [product.kind, product.slug, applyCode],
  );

  useEffect(() => {
    load();
  }, [load]);

  const succeed = useCallback(() => {
    setPhase({ step: "success" });
    // A code from a QR link works once: once it has been used, stop filling it in.
    const saved = savedOfferCode();
    if (saved && appliedCode && sameCode(saved, appliedCode)) clearOfferCode();
    router.refresh(); // every server-read "owned" on the page updates
  }, [router, appliedCode]);

  /** Waits for the bank to confirm (the webhook grants access); gives up showing a calm note after a minute. */
  const poll = useCallback(
    async (orderId: string) => {
      setPhase({ step: "pending", slow: false });
      const until = Date.now() + POLL_FOR_MS;
      while (alive.current && Date.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, POLL_EVERY_MS));
        if (!alive.current) return;
        try {
          // Only "paid" ends the wait. We poll after the popup reported a success, so a "failed" here is an earlier
          // attempt on the same order (failed → paid is allowed); telling the learner "not charged" could be wrong.
          const res = await orderStatusAction({ orderId });
          if (res.ok && res.status === "paid") return succeed();
        } catch {
          // a network blip: keep waiting
        }
      }
      if (alive.current) setPhase({ step: "pending", slow: true });
    },
    [succeed],
  );

  /** The learner typed a code, or tapped Apply on a suggestion: nothing is applied for them here. */
  async function applyCoupon(couponCode = couponInput.trim()) {
    if (!couponCode) return;
    await applyCode(couponCode);
  }

  async function removeCoupon() {
    // D115: an auto-applied code stays off once removed (the suggestion card with a tap-to-apply button shows instead).
    autoApplyDismissed.current = true;
    setAutoInstitution(null);
    setAppliedCode(null);
    setCouponInput("");
    setCouponMessage(null);
    const res = await previewCheckoutAction({ kind: product.kind, slug: product.slug }).catch(() => null);
    if (res?.ok) setPreview(res);
  }

  /** Asks for a code by SMS (a fresh bot-check token each time). Returns false and shows why when it fails. */
  async function requestCode(showError: (message: string) => void): Promise<boolean> {
    const captchaToken = await getToken();
    if (!captchaToken) {
      showError(authMessage("captcha_failed"));
      return false;
    }
    const sent = await sendOtp({ phone: `+91${digits}`, captchaToken });
    if (!sent.ok) {
      showError(authMessage(sent.code, sent.retryAfterSec));
      return false;
    }
    setResendIn(sent.resendAfterSec);
    return true;
  }

  /** Logged out, Continue: check the name and email (nothing saved yet), then send the OTP. */
  async function continueToCode() {
    setFieldError(null);
    setPayError(null);
    setSending(true);
    try {
      const checked = await checkBuyerDetailsAction({ name, email });
      if (!checked.ok) return setFieldError(fieldErrorFor(checked.code));
      const sent = await requestCode((message) => setFieldError({ field: "phone", message }));
      if (!sent) return;
      setCode("");
      setOtpError(null);
      setPhase({ step: "code" });
    } catch {
      setFieldError({ field: "form", message: messageFor("unknown") });
    } finally {
      if (alive.current) setSending(false);
    }
  }

  async function resendCode() {
    setOtpError(null);
    setChecking(true);
    try {
      if (await requestCode(setOtpError)) setCode("");
    } catch {
      setOtpError(authMessage("unknown"));
    } finally {
      setChecking(false);
    }
  }

  /** A good code: save the details, read the price again, and open the payment unless something changed. */
  async function verifyCode(value: string) {
    setOtpError(null);
    setChecking(true);
    let res: Awaited<ReturnType<typeof verifyOtp>>;
    try {
      res = await verifyOtp({ phone: `+91${digits}`, code: value });
    } catch {
      res = { ok: false, code: "unknown" };
    }
    setChecking(false);
    if (!res.ok) {
      setCode("");
      return setOtpError(authMessage(res.code, res.retryAfterSec));
    }
    setPhase({ step: "paying" });
    router.refresh(); // the navbar and the page's owned states read the new session
    await carryOnAfterLogin();
  }

  async function carryOnAfterLogin() {
    const before = preview?.price.amountPaise;
    try {
      const saved = await saveBuyerDetailsAction({ name, email });
      const res = await previewCheckoutAction({ kind: product.kind, slug: product.slug, couponCode: appliedCode });
      if (!alive.current) return;
      if (!res.ok) {
        if (!COUPON_CODES.has(res.code)) return void load();
        // The code stopped working between Apply and now: drop it and let the learner look again.
        setAppliedCode(null);
        setCouponMessage(messageFor(res.code));
        const plain = await previewCheckoutAction({ kind: product.kind, slug: product.slug });
        if (plain.ok) setPreview(plain);
        return setPhase({ step: "order" });
      }
      setPreview(res);
      if (!saved.ok) {
        setEditing(true);
        setFieldError(fieldErrorFor(saved.code));
        return setPhase({ step: "order" });
      }
      setName(res.buyer?.name ?? name);
      setEmail(res.buyer?.email ?? email);
      setEditing(false);
      // Stop on the order step when the learner should see something first: a course they own, or a new total.
      if (res.ownedSlugs.length > 0) return setPhase({ step: "order" });
      // D115: they have just proved their number, so their own list code can apply now. Show the new total first: a
      // charge (or a free enrolment) never starts in the same step. If it can't be applied, they still stop here.
      const own = appliedCode ? null : ownListOffer(res.offer);
      if (own) {
        const institution = own.institution ?? "Your institution";
        if (await applyCode(own.code, institution)) {
          if (alive.current) setNotice(`Your ${institution} offer was applied. Please check the total.`);
        }
        return alive.current ? setPhase({ step: "order" }) : undefined;
      }
      if (res.price.amountPaise !== before) {
        setNotice("Your total was updated. Please check it before paying.");
        return setPhase({ step: "order" });
      }
      await pay({ saveDetails: false, free: res.price.amountPaise === 0 });
    } catch {
      if (!alive.current) return;
      setPayError(messageFor("unknown"));
      setPhase({ step: "order" });
    }
  }

  /**
   * The unpaid order from an earlier Pay in this checkout, if it can be reopened: same coupon, and still `created` or
   * `failed` on the server. "paid" when it went through meanwhile. Null means start a new order.
   */
  async function reusableOrder(): Promise<OpenOrder | "paid" | null> {
    const open = openOrder.current;
    if (!open) return null;
    openOrder.current = null;
    if (open.couponCode !== appliedCode) return null;
    const res = await orderStatusAction({ orderId: open.orderId }).catch(() => null);
    if (res?.ok && res.status === "paid") return "paid";
    return res?.ok && (res.status === "created" || res.status === "failed") ? open : null;
  }

  /** The hosted checkout prefilled with the details shown now (they may have been changed since the order was made). */
  function withCurrentPrefill(checkout: CheckoutParams): CheckoutParams {
    if (!checkout.prefill) return checkout;
    return {
      ...checkout,
      prefill: {
        ...checkout.prefill,
        name: name.trim() || checkout.prefill.name,
        email: email.trim().toLowerCase() || checkout.prefill.email,
      },
    };
  }

  /** The server refused to start or enrol: show why in the right place, and go back to the order step. */
  async function refused(code: CommerceErrorCode) {
    if (code === "login_required") return void load(); // the session ended: back to the logged-out fields
    if (code === "details_required") {
      setEditing(true);
      setFieldError({ field: "form", message: messageFor(code) });
    } else if (COUPON_CODES.has(code)) {
      setAppliedCode(null);
      setCouponMessage(messageFor(code));
      const res = await previewCheckoutAction({ kind: product.kind, slug: product.slug }).catch(() => null);
      if (res?.ok) setPreview(res);
    } else if (code === "free_enrolment" || code === "payment_required") {
      // The total moved between Apply and now (₹0 ↔ paid): show the new one before going on.
      const res = await previewCheckoutAction({
        kind: product.kind,
        slug: product.slug,
        couponCode: appliedCode,
      }).catch(() => null);
      if (res?.ok) setPreview(res);
      setNotice("Your total was updated. Please check it before going on.");
    } else setPayError(messageFor(code));
    setPhase({ step: "order" });
  }

  /** A ₹0 total (an institution code, D105): enrol at once, the payment page never opens. */
  async function enrolForFree() {
    const res = await enrolFreeAction({ kind: product.kind, slug: product.slug, couponCode: appliedCode });
    if (res.ok && res.status === "paid") return succeed();
    if (!res.ok) return refused(res.code);
    setPayError(messageFor("unknown"));
    setPhase({ step: "order" });
  }

  async function pay({ saveDetails, free }: { saveDetails: boolean; free: boolean }) {
    setPayError(null);
    setFieldError(null);
    setNotice(null);
    setPhase({ step: free ? "enrolling" : "paying" });
    try {
      if (saveDetails) {
        const saved = await saveBuyerDetailsAction({ name, email });
        if (!saved.ok) {
          if (saved.code === "login_required") return void load();
          setFieldError(fieldErrorFor(saved.code));
          return setPhase({ step: "order" });
        }
        setEditing(false);
        setPreview((p) => (p ? { ...p, buyer: { name: name.trim(), email: email.trim().toLowerCase() } } : p));
      }
      if (free) return await enrolForFree();
      // An order whose popup was closed or failed unpaid is reopened instead of making a new one: a UPI request approved
      // late on the phone then pays that same order, so the learner can never pay twice for one Pay.
      const reusable = await reusableOrder();
      if (reusable === "paid") return succeed();
      const started = reusable
        ? ({ ok: true, ...reusable } as const)
        : await startCheckoutAction({ kind: product.kind, slug: product.slug, couponCode: appliedCode });
      if (!started.ok) return await refused(started.code);
      const outcome = await openCheckout(withCurrentPrefill(started.checkout));
      if (outcome.status === "dismissed") {
        // A UPI payment approved on the phone can still complete after the popup closed. If it already did, show it;
        // otherwise Pay reopens this same order (above), never a second one.
        const cancelled = await cancelCheckoutAction({ orderId: started.orderId }).catch(() => null);
        if (cancelled?.ok && cancelled.status === "paid") return succeed();
        openOrder.current = { orderId: started.orderId, checkout: started.checkout, couponCode: appliedCode };
        setNotice("Approved the payment in your UPI app? It can take a minute. Pay again continues the same order.");
        return setPhase({ step: "order" });
      }
      if (outcome.status === "failed") {
        openOrder.current = { orderId: started.orderId, checkout: started.checkout, couponCode: appliedCode };
        return setPhase({ step: "failed" });
      }

      openOrder.current = null;
      setPhase({ step: "pending", slow: false });
      const confirmed = await confirmCheckoutAction({
        orderId: started.orderId,
        providerRef: outcome.providerRef,
        paymentRef: outcome.paymentRef,
        signature: outcome.signature,
      }).catch(() => null);
      if (confirmed?.ok && confirmed.status === "paid") return succeed();
      await poll(started.orderId);
    } catch {
      setPayError(messageFor("unknown"));
      setPhase({ step: "order" });
    }
  }

  function body() {
    if (phase.step === "loading") {
      return (
        <div role="status" className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <LoaderCircle className="size-8 animate-spin text-brand-600 motion-reduce:animate-none" aria-hidden />
          <p className="text-body">Getting your order ready…</p>
        </div>
      );
    }

    if (phase.step === "code") {
      return (
        <div className="p-5 pt-8 sm:p-8" data-testid="checkout-code">
          <OtpCodeStep
            heading={
              <div className="text-center">
                <span className="inline-grid size-15 place-items-center rounded-[18px] bg-brand-100 text-brand-600">
                  <Smartphone className="size-7" aria-hidden />
                </span>
                <h2 className="mt-5 mb-2 font-display text-[28px] leading-[1.15] font-normal tracking-[-1px] text-ink">
                  Enter the <span className="text-brand-600">code</span>
                </h2>
                <p className="mb-6 text-[15px] leading-[1.55] text-muted">
                  We sent a 6-digit code to <span className="font-bold text-ink">+91 {digits}</span>. Your course will
                  be linked to this number.
                </p>
              </div>
            }
            code={code}
            onCodeChange={setCode}
            onSubmit={(value) => void verifyCode(value)}
            pending={checking}
            error={otpError}
            resendIn={resendIn}
            onResend={() => void resendCode()}
            onChangeNumber={() => {
              setOtpError(null);
              setPhase({ step: "order" });
            }}
            submitLabel="Verify and continue"
          />
        </div>
      );
    }

    if (phase.step === "unavailable") {
      return (
        <div className="px-6 py-14 text-center">
          <p className="font-display text-2xl font-normal text-ink">{phase.message}</p>
          <Button variant="secondary" onClick={onClose} className="mt-5">
            Close
          </Button>
        </div>
      );
    }

    if (phase.step === "success" && preview) {
      const first = preview.product.courses[0];
      const many = preview.product.courses.length > 1;
      return (
        <div className="px-6 py-12 text-center sm:px-12" data-testid="checkout-success">
          <m.span
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", damping: 12 }}
            className="mx-auto grid size-18 place-items-center rounded-full bg-success-50 text-success"
          >
            <Check className="size-8" strokeWidth={3} aria-hidden />
          </m.span>
          <h2 className="mt-5 font-display text-3xl font-normal tracking-[-0.5px] text-ink">
            You&apos;re <span className="text-brand-600">enrolled.</span>
          </h2>
          <p className="mx-auto mt-2 max-w-md text-body">
            Every lesson and resource is now unlocked for{" "}
            {many ? `all ${preview.product.courses.length} courses` : <strong>{first?.title}</strong>}.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            {first && (
              <ButtonLink href={`/learn/${first.slug}`} onClick={onClose}>
                Start learning
              </ButtonLink>
            )}
            <ButtonLink href="/my-self" variant="secondary" onClick={onClose}>
              Go to My Learning
            </ButtonLink>
          </div>
        </div>
      );
    }

    if (phase.step === "failed") {
      return (
        <div className="px-6 py-12 text-center sm:px-12" data-testid="checkout-failed">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-sun-100 text-sun-700">
            <TriangleAlert className="size-7" aria-hidden />
          </span>
          <h2 className="mt-5 font-display text-2xl font-normal text-ink">Payment didn&apos;t go through.</h2>
          <p className="mt-2 text-body">You were not charged.</p>
          <Button className="mt-6" onClick={() => setPhase({ step: "order" })}>
            Try again
          </Button>
        </div>
      );
    }

    if (phase.step === "pending") {
      return (
        <div role="status" className="px-6 py-14 text-center sm:px-12" data-testid="checkout-pending">
          {phase.slow ? (
            <>
              <p className="font-display text-2xl font-normal text-ink">Almost there</p>
              <p className="mx-auto mt-2 max-w-md text-body">
                We&apos;ll unlock the course as soon as the bank confirms. You can close this.
              </p>
              <Button variant="secondary" className="mt-6" onClick={onClose}>
                Close
              </Button>
            </>
          ) : (
            <>
              <LoaderCircle
                className="mx-auto size-10 animate-spin text-brand-600 motion-reduce:animate-none"
                aria-hidden
              />
              <p className="mt-4 font-display text-xl font-medium text-ink">Confirming your payment…</p>
            </>
          )}
        </div>
      );
    }

    if (!preview) return null;
    const { product: view, price, ownedSlugs, buyer } = preview;
    const ownsSingle = view.kind === "course" && ownedSlugs.includes(view.slug);

    if (ownsSingle) {
      return (
        <div className="px-6 py-14 text-center">
          <h2 className="font-display text-2xl font-normal text-ink">You already own this course</h2>
          <ButtonLink href={`/learn/${view.slug}`} onClick={onClose} className="mt-5">
            Go to course
          </ButtonLink>
        </div>
      );
    }

    const ownedTitles = view.courses.filter((c) => ownedSlugs.includes(c.slug)).map((c) => c.title);
    const loggedOut = buyer === null;
    const showFields = loggedOut || editing || !buyer.name.trim() || !buyer.email;
    const fieldsReady =
      name.trim().length > 0 && EMAIL_SHAPE.test(email.trim()) && (!loggedOut || PHONE_SHAPE.test(digits));
    const busy = phase.step !== "order" || sending;
    // A ₹0 total (an institution code, D105): "Enrol for free", and the payment page never opens.
    const free = price.amountPaise === 0;

    return (
      <div className="relative p-5 sm:p-8">
        <AnimatePresence>
          {(phase.step === "paying" || phase.step === "enrolling") && (
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              role="status"
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-[28px] bg-white/90 backdrop-blur-sm"
            >
              <LoaderCircle className="size-10 animate-spin text-brand-600 motion-reduce:animate-none" aria-hidden />
              <p className="font-display text-xl font-medium text-ink">
                {phase.step === "enrolling" ? "Enrolling you…" : "Opening the secure payment page…"}
              </p>
            </m.div>
          )}
        </AnimatePresence>

        <p className="pr-10 text-xs font-bold tracking-[1.2px] text-muted uppercase">Order summary</p>
        {view.kind === "bundle" && <p className="mt-2 font-display text-xl font-normal text-ink">{view.title}</p>}
        <ul className="mt-4 space-y-3">
          {view.courses.map((c) => (
            <li key={c.slug} className="flex items-center gap-3">
              <CourseThumb
                slug={c.slug}
                className="size-12 shrink-0 rounded-xl"
                iconClassName="size-6 bottom-2 right-2"
              />
              <p className="min-w-0 flex-1 text-[15px] leading-snug font-semibold text-ink">{c.title}</p>
            </li>
          ))}
        </ul>

        {ownedTitles.length > 0 && (
          <p
            data-testid="checkout-owned-note"
            className="mt-4 flex items-start gap-2 rounded-2xl bg-brand-50 px-3.5 py-3 text-[13px] leading-normal text-brand-700"
          >
            <Info className="mt-px size-4 shrink-0" aria-hidden />
            <span>
              You already own {ownedTitles.join(", ")}. The bundle price stays the same, and you get the other courses.
            </span>
          </p>
        )}

        <dl className="mt-5 space-y-2 border-t border-line pt-4 text-[15px]">
          <div className="flex justify-between gap-3 text-body">
            <dt>Price</dt>
            <dd className="font-semibold text-ink">{formatPaise(price.pricePaise)}</dd>
          </div>
          {appliedCode && price.discountPaise > 0 && (
            <div className="flex justify-between gap-3 text-body" data-testid="checkout-coupon-line">
              <dt className="min-w-0 truncate">Coupon {appliedCode.trim().toUpperCase()}</dt>
              <dd className="font-semibold text-success">−{formatPaise(price.discountPaise)}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-line pt-3 font-display">
            <dt className="text-[22px] font-medium text-ink">Total</dt>
            <dd className="text-[22px] font-medium text-ink" data-testid="checkout-total">
              {formatPaise(price.amountPaise)}
            </dd>
          </div>
        </dl>

        {notice && (
          <p role="status" className="mt-3 text-sm font-semibold text-brand-700" data-testid="checkout-notice">
            {notice}
          </p>
        )}

        {/* Coupon (D84): a typed code, checked on the server. */}
        <div className="mt-4">
          {appliedCode ? (
            <div>
              <p className="flex items-center justify-between gap-3 text-sm text-body">
                <span>
                  Code <strong className="text-ink">{appliedCode.trim().toUpperCase()}</strong> applied
                </span>
                <button
                  type="button"
                  onClick={() => void removeCoupon()}
                  className="min-h-11 cursor-pointer px-2 font-semibold text-brand-600 hover:text-brand-800"
                >
                  Remove
                </button>
              </p>
              {autoInstitution && (
                <p
                  data-testid="offer-auto-applied"
                  className="flex items-center gap-2 text-[13px] leading-snug wrap-break-word text-success"
                >
                  <Tag className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0">
                    <strong>{autoInstitution}</strong> offer applied for your mobile number.
                  </span>
                </p>
              )}
            </div>
          ) : (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void applyCoupon();
              }}
            >
              <label htmlFor="coupon" className="sr-only">
                Coupon code
              </label>
              <input
                id="coupon"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                maxLength={20}
                autoComplete="off"
                autoCapitalize="characters"
                placeholder="Coupon code"
                data-testid="coupon-input"
                aria-invalid={couponMessage ? true : undefined}
                aria-describedby={couponMessage ? "coupon-message" : undefined}
                className="min-h-11 w-full min-w-0 flex-1 rounded-[14px] border-[1.5px] border-line bg-paper px-4 text-[15px] text-ink uppercase transition-[border-color,box-shadow] outline-none placeholder:text-muted placeholder:normal-case focus:border-brand-600 focus:shadow-focus"
              />
              <Button type="submit" size="sm" variant="secondary" disabled={applying || !couponInput.trim()}>
                {applying ? "Checking…" : "Apply"}
              </Button>
            </form>
          )}
          {/* One suggested code, offered with a tap: the offer bar's coupon (D108), or the learner's own institution code
              from a phone list (D107) after they removed it (D115 applies it for them otherwise). Only sent when it
              works here. */}
          {!appliedCode && !applying && preview.offer && (
            <div
              data-testid="offer-suggestion"
              data-source={preview.offer.source}
              className="mt-2.5 flex items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-success/40 bg-success-50 py-1.5 pr-1.5 pl-3.5"
            >
              <Tag className="size-4 shrink-0 text-success" aria-hidden />
              <p className="min-w-0 flex-1 text-[13px] leading-snug break-words text-body">
                {preview.offer.source === "institution" && preview.offer.institution ? (
                  <>
                    <strong className="text-ink">{preview.offer.institution}</strong> offer: use{" "}
                  </>
                ) : (
                  "Use "
                )}
                <strong className="tracking-wide text-ink">{preview.offer.code}</strong> and pay{" "}
                <strong className="text-ink">{formatPaise(preview.offer.amountPaise)}</strong>
              </p>
              <Button
                size="sm"
                variant="secondary"
                disabled={applying}
                onClick={() => void applyCoupon(preview.offer!.code)}
                aria-label={`Apply code ${preview.offer.code}`}
              >
                Apply
              </Button>
            </div>
          )}
          {couponMessage && (
            <p id="coupon-message" role="alert" data-testid="coupon-message" className="mt-1.5 text-sm text-danger">
              {couponMessage}
            </p>
          )}
        </div>

        {/* The buyer (D101, D102): fields when something is missing or logged out, else where the receipt goes. */}
        <form
          className="mt-5 border-t border-line pt-4"
          data-testid="checkout-buyer"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (busy || (showFields && !fieldsReady)) return;
            if (loggedOut) void continueToCode();
            else void pay({ saveDetails: showFields, free });
          }}
        >
          {showFields ? (
            <BuyerFields
              name={name}
              email={email}
              digits={loggedOut ? digits : null}
              onName={setName}
              onEmail={setEmail}
              onDigits={setDigits}
              error={fieldError}
              onCancel={
                editing && buyer?.name.trim() && buyer.email
                  ? () => {
                      setEditing(false);
                      setFieldError(null);
                      setName(buyer.name);
                      setEmail(buyer.email ?? "");
                    }
                  : null
              }
            />
          ) : (
            <div className="flex items-center gap-2 text-[13px] text-body" data-testid="checkout-receipt-to">
              <Mail className="size-4 shrink-0 text-muted" aria-hidden />
              <p className="min-w-0 flex-1 truncate">
                Receipt to <strong className="text-ink">{buyer?.email}</strong>
              </p>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="min-h-11 shrink-0 cursor-pointer px-2 font-semibold text-brand-600 hover:text-brand-800"
                aria-label="Change your name or email"
              >
                Change
              </button>
            </div>
          )}

          {fieldError?.field === "form" && (
            <p role="alert" className="mt-3 text-sm font-semibold text-danger">
              {fieldError.message}
            </p>
          )}

          {free ? (
            <p
              data-testid="checkout-free-note"
              className="mt-4 flex items-start gap-2 rounded-2xl bg-success-50 px-3.5 py-3 text-[13px] leading-normal text-success"
            >
              <Check className="mt-px size-4 shrink-0" aria-hidden />
              <span>No payment needed. Your course unlocks as soon as you enrol.</span>
            </p>
          ) : (
            <p className="mt-4 flex items-start gap-2 rounded-2xl bg-sun-100 px-3.5 py-3 text-[13px] leading-normal text-sun-700">
              <Info className="mt-px size-4 shrink-0" aria-hidden />
              <span>You pay on our payment partner&apos;s secure page. Your card or bank details never reach us.</span>
            </p>
          )}

          {!free && (
            <p className="mt-3 text-center text-[13px] text-muted" data-testid="checkout-legal">
              By paying you agree to our{" "}
              <a href="/terms" target="_blank" rel="noopener" className="font-semibold text-brand-600 underline">
                Terms
              </a>{" "}
              and{" "}
              <a
                href="/refund-policy"
                target="_blank"
                rel="noopener"
                className="font-semibold text-brand-600 underline"
              >
                Refund Policy
              </a>
              .
            </p>
          )}

          {payError && (
            <p role="alert" className="mt-4 text-center text-sm text-danger" data-testid="checkout-error">
              {payError}
            </p>
          )}

          {loggedOut ? (
            <>
              <Button
                type="submit"
                size="lg"
                className="mt-5 w-full"
                disabled={busy || !fieldsReady}
                data-testid="checkout-continue"
              >
                {sending ? "Sending code…" : "Continue"}
              </Button>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[13px] text-muted">
                <ShieldCheck className="size-3.5 shrink-0" aria-hidden /> We&apos;ll text a code to verify your number,
                then {free ? "enrol you" : "open the payment"}.
              </p>
            </>
          ) : free ? (
            <>
              <Button
                type="submit"
                size="lg"
                className="mt-5 w-full"
                disabled={busy || (showFields && !fieldsReady)}
                data-testid="checkout-enrol-free"
              >
                <Check className="size-4" aria-hidden /> Enrol for free
              </Button>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-[13px] text-muted">
                <ShieldCheck className="size-3.5" aria-hidden /> Lifetime access
              </p>
            </>
          ) : (
            <>
              <Button
                type="submit"
                size="lg"
                className="mt-5 w-full"
                disabled={busy || (showFields && !fieldsReady)}
                data-testid="checkout-pay"
              >
                <Lock className="size-4" aria-hidden /> Pay {formatPaise(price.amountPaise)}
              </Button>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-[13px] text-muted">
                <ShieldCheck className="size-3.5" aria-hidden /> 7-day refund policy · Lifetime access
              </p>
            </>
          )}
        </form>
      </div>
    );
  }

  return (
    <>
      {body()}
      {/* Invisible bot check for sending the OTP; stays mounted across steps so a resend can use it. */}
      <div ref={container} />
    </>
  );
}

const fieldClass =
  "min-h-12 w-full min-w-0 rounded-[14px] border-[1.5px] border-line bg-white px-4 text-[15px] text-ink transition-[border-color,box-shadow] outline-none placeholder:text-muted focus:border-brand-600 focus:shadow-focus aria-invalid:border-danger";

/**
 * The buyer's name and email (both required to pay, D101), plus the mobile while logged out (D102). The name gets the
 * chat's own check on the server; the email is where the receipt goes.
 */
function BuyerFields({
  name,
  email,
  digits,
  onName,
  onEmail,
  onDigits,
  error,
  onCancel,
}: {
  name: string;
  email: string;
  /** Null when logged in: the verified number is already known. */
  digits: string | null;
  onName: (value: string) => void;
  onEmail: (value: string) => void;
  onDigits: (value: string) => void;
  error: FieldError | null;
  /** Keep the saved details (only after Change). */
  onCancel: (() => void) | null;
}) {
  const errorFor = (field: FieldError["field"]) =>
    error?.field === field ? (
      <p id={`buyer-${field}-error`} role="alert" className="mt-1.5 text-sm font-semibold text-danger">
        {error.message}
      </p>
    ) : null;
  const invalid = (field: FieldError["field"]) => (error?.field === field ? true : undefined);
  const describedBy = (field: FieldError["field"]) => (error?.field === field ? `buyer-${field}-error` : undefined);
  const phoneLooksWrong = digits !== null && digits.length === 10 && !PHONE_SHAPE.test(digits);

  return (
    <div>
      <p className="text-xs font-bold tracking-[1.2px] text-muted uppercase">Your details</p>
      <p className="mt-1 mb-3 text-[13px] text-muted">We&apos;ll send your receipt and course details to this email.</p>

      <label htmlFor="buyer-name" className="mb-1.5 block text-sm font-bold text-ink">
        Full name
      </label>
      <input
        id="buyer-name"
        name="name"
        value={name}
        onChange={(e) => onName(e.target.value)}
        maxLength={30}
        autoComplete="name"
        placeholder="Your name"
        required
        aria-invalid={invalid("name")}
        aria-describedby={describedBy("name")}
        className={fieldClass}
      />
      {errorFor("name")}
      {error?.blocked && <HelplineLink className="mt-2" />}

      <label htmlFor="buyer-email" className="mt-3 mb-1.5 block text-sm font-bold text-ink">
        Email
      </label>
      <input
        id="buyer-email"
        name="email"
        type="email"
        inputMode="email"
        value={email}
        onChange={(e) => onEmail(e.target.value)}
        maxLength={254}
        autoComplete="email"
        placeholder="you@example.com"
        required
        aria-invalid={invalid("email")}
        aria-describedby={describedBy("email")}
        className={fieldClass}
      />
      {errorFor("email")}

      {digits !== null && (
        <>
          <label htmlFor="buyer-phone" className="mt-3 mb-1.5 block text-sm font-bold text-ink">
            Mobile number
          </label>
          <div className="flex items-center overflow-hidden rounded-[14px] border-[1.5px] border-line bg-white transition-colors focus-within:border-brand-600 focus-within:shadow-focus has-aria-invalid:border-danger">
            <span className="pr-1 pl-4 font-bold text-body">+91</span>
            <input
              id="buyer-phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="98765 43210"
              value={digits}
              onChange={(e) => onDigits(nationalDigits(e.target.value))}
              required
              aria-invalid={invalid("phone") ?? (phoneLooksWrong ? true : undefined)}
              aria-describedby={describedBy("phone")}
              className="autofill-white min-h-12 min-w-0 flex-1 bg-transparent py-3 pr-4 pl-2 text-[15px] text-ink outline-none"
            />
          </div>
          {errorFor("phone")}
          {!error && phoneLooksWrong && (
            <p className="mt-1.5 text-sm font-semibold text-danger">
              Indian mobile numbers start with 6, 7, 8 or 9. Please check the number.
            </p>
          )}
        </>
      )}

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="mt-1.5 inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand-600 hover:text-brand-800"
        >
          Keep my saved details
        </button>
      )}
    </div>
  );
}
