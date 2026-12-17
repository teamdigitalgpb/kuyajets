"use client";

import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { FormError, SubmitButton, useFormAction, type ActionState } from "@/components/ui/form";

/* ───────── Toasts ───────── */

export function toast(message: string, tone: "good" | "bad" = "good") {
  window.dispatchEvent(new CustomEvent("kj-toast", { detail: { message, tone } }));
}

export function Toaster() {
  const [items, setItems] = useState<{ id: number; message: string; tone: string }[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail;
      const id = Date.now() + Math.random();
      setItems((x) => [...x, { id, ...d }]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4500);
    };
    window.addEventListener("kj-toast", on);
    return () => window.removeEventListener("kj-toast", on);
  }, []);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-3 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-4">
      <AnimatePresence>
        {items.map((t) => (
          <motion.p
            key={t.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className={`pointer-events-auto rounded-[4px] border-2 px-4 py-2.5 font-semibold shadow-lg ${t.tone === "bad" ? "border-signal bg-board text-signal" : "border-ink bg-ink text-board"}`}
          >
            {t.message}
          </motion.p>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ───────── Dialog ───────── */

const DialogCtx = createContext<{ close: () => void } | null>(null);
export const useDialog = () => useContext(DialogCtx);

/** A button that opens a native modal <dialog> (focus trapping and Escape come for free). */
export function Dialog({ trigger, title, children, triggerClass = "abtn-ghost" }: { trigger: ReactNode; title: string; children: ReactNode; triggerClass?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => {
    ref.current?.close();
    setOpen(false);
  };
  return (
    <>
      <button
        type="button"
        className={triggerClass}
        onClick={() => {
          setOpen(true);
          requestAnimationFrame(() => ref.current?.showModal());
        }}
      >
        {trigger}
      </button>
      <dialog ref={ref} className="kj-dialog" onClose={() => setOpen(false)} aria-label={title}>
        {open && (
          <DialogCtx.Provider value={{ close }}>
            <div className="flex items-center justify-between gap-3 border-b-2 border-ink/10 px-5 py-3">
              <h2 className="font-sans text-lg font-bold normal-case tracking-normal">{title}</h2>
              <button type="button" onClick={close} className="grid size-10 place-items-center rounded-[3px] hover:bg-whitewash" aria-label="Close">
                <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
            <div className="max-h-[75dvh] overflow-y-auto p-5">{children}</div>
          </DialogCtx.Provider>
        )}
      </dialog>
    </>
  );
}

/* ───────── Action form ───────── */

/**
 * A form wired to a server action: shows field errors and the error message,
 * toasts the success message, closes its dialog (if inside one) and
 * optionally resets or redirects.
 */
export function ActionForm<T>({
  action,
  children,
  submitLabel,
  pendingText,
  className = "grid gap-4",
  reset = false,
  submitClass = "abtn-primary",
  onSuccess,
  footer,
  stayOpen = false,
}: {
  action: (prev: ActionState<T>, fd: FormData) => Promise<ActionState<T>>;
  children: (fieldErrors: Record<string, string>) => ReactNode;
  submitLabel: string;
  pendingText?: string;
  className?: string;
  reset?: boolean;
  submitClass?: string;
  onSuccess?: (data: T | undefined) => void;
  footer?: ReactNode;
  /** Keep the surrounding dialog open after success (e.g. to show a one-time password). */
  stayOpen?: boolean;
}) {
  const { state, dispatch, onSubmit, pending, fieldErrors } = useFormAction(action);
  const dialog = useDialog();
  const formRef = useRef<HTMLFormElement>(null);
  const handled = useRef<unknown>(null);
  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;
    if (state.ok) {
      if (state.message) toast(state.message);
      if (reset) formRef.current?.reset();
      if (!stayOpen) dialog?.close();
      onSuccess?.(state.data);
    }
  }, [state, reset, dialog, onSuccess, stayOpen]);
  return (
    <form ref={formRef} action={dispatch} onSubmit={onSubmit} className={className} noValidate>
      <FormError state={state} />
      {children(fieldErrors)}
      <div className="flex flex-wrap items-center gap-2">
        <SubmitButton pending={pending} pendingText={pendingText} className={submitClass}>{submitLabel}</SubmitButton>
        {footer}
      </div>
    </form>
  );
}

/** A one-click action button (e.g. "Mark as read", "Archive") with an optional confirm step. */
export function ActionButton({
  action,
  label,
  confirm,
  className = "abtn-ghost",
  fields = {},
  pendingText = "Working…",
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  label: string;
  confirm?: string;
  className?: string;
  fields?: Record<string, string | number>;
  pendingText?: string;
}) {
  const [asking, setAsking] = useState(false);
  const { state, dispatch, onSubmit, pending } = useFormAction(action);
  const handled = useRef<unknown>(null);
  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;
    if (state.ok && state.message) toast(state.message);
    if (!state.ok) toast(state.error, "bad");
    setAsking(false);
  }, [state]);
  if (confirm && !asking) {
    return <button type="button" className={className} onClick={() => setAsking(true)}>{label}</button>;
  }
  return (
    <form action={dispatch} onSubmit={onSubmit} className="inline-flex flex-wrap items-center gap-2">
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {confirm && <span className="text-sm font-semibold">{confirm}</span>}
      <SubmitButton pending={pending} pendingText={pendingText} className={className}>{confirm ? `Yes, ${label.toLowerCase()}` : label}</SubmitButton>
      {confirm && <button type="button" className="abtn-ghost" onClick={() => setAsking(false)}>Cancel</button>}
    </form>
  );
}

/* ───────── Filters ───────── */

/** GET filter form: selects apply immediately, text applies after a pause or on Enter. */
export function FilterForm({ children, className = "" }: { children: ReactNode; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const ref = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Re-mount (to show new defaults) only when the URL changed from outside this form, e.g. a "Clear" link.
  const applied = useRef(params.toString());
  const [formKey, setFormKey] = useState(0);
  useEffect(() => {
    if (params.toString() !== applied.current) {
      applied.current = params.toString();
      setFormKey((k) => k + 1);
    }
  }, [params]);
  const apply = () => {
    const fd = new FormData(ref.current!);
    const sp = new URLSearchParams();
    for (const [k, v] of fd.entries()) if (typeof v === "string" && v.trim()) sp.set(k, v.trim());
    applied.current = sp.toString();
    start(() => router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false }));
  };
  return (
    <form
      ref={ref}
      key={formKey}
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      onChange={(e) => {
        const t = e.target as HTMLElement;
        clearTimeout(timer.current);
        if (t.tagName === "SELECT" || (t as HTMLInputElement).type === "checkbox" || (t as HTMLInputElement).type === "date") apply();
        else timer.current = setTimeout(apply, 400);
      }}
      className={`mb-4 flex flex-wrap items-end gap-2 transition-opacity ${pending ? "opacity-60" : ""} ${className}`}
      role="search"
    >
      {children}
    </form>
  );
}
