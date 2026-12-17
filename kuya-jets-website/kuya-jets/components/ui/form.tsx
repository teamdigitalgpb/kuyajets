"use client";

import { useFormStatus } from "react-dom";
import { startTransition, useActionState, useId, type FormEvent, type ReactNode } from "react";

/** Mirrors ActionResult in lib/server/action.ts (kept here so client code needn't import server files). */
export type ActionState<T = unknown> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> }
  | null;
type Result = ActionState<unknown>;

/**
 * Wraps a server action for a form. Unlike <form action={…}> alone, it keeps
 * what the person typed when the server returns an error (React would
 * otherwise reset the form). Without JavaScript the form still posts normally.
 */
export function useFormAction<T>(fn: (prev: ActionState<T>, fd: FormData) => Promise<ActionState<T>>) {
  const [state, dispatch, pending] = useActionState<ActionState<T>, FormData>(fn, null);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => dispatch(fd));
  };
  const fieldErrors = (state && !state.ok && state.fieldErrors) || {};
  return { state, dispatch, onSubmit, pending, fieldErrors };
}

/**
 * Small form kit shared by the public site and the admin.
 * Each field gets a real <label>, its hint and error are linked with
 * aria-describedby, and an error sets aria-invalid.
 */
export function Field({
  label,
  error,
  hint,
  children,
  className = "",
  optional,
}: {
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  className?: string;
  optional?: boolean;
  children: (props: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  const describedBy = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
        {optional && <span className="ml-1 font-normal text-muted">(optional)</span>}
      </label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })}
      {hint && <p id={`${id}-h`} className="mt-1 text-sm text-muted">{hint}</p>}
      {error && <p id={`${id}-e`} className="mt-1 text-sm font-semibold text-signal">{error}</p>}
    </div>
  );
}

export function SubmitButton({
  children,
  pendingText,
  className = "btn-jet",
  pending: pendingProp,
  name,
  value,
}: {
  children: ReactNode;
  pendingText?: string;
  className?: string;
  pending?: boolean;
  name?: string;
  value?: string;
}) {
  const status = useFormStatus();
  const pending = pendingProp ?? status.pending;
  return (
    <button type="submit" name={name} value={value} disabled={pending} aria-disabled={pending} className={`${className} disabled:cursor-wait disabled:opacity-70`}>
      {pending && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" aria-hidden="true" />}
      {pending ? pendingText ?? "Saving…" : children}
    </button>
  );
}

export function FormError({ state }: { state: Result }) {
  if (!state || state.ok || !state.error) return null;
  return (
    <p role="alert" className="border-2 border-signal bg-signal/5 px-3 py-2 font-semibold text-signal">
      {state.error}
    </p>
  );
}

export function FormSuccess({ state }: { state: Result }) {
  if (!state || !state.ok || !state.message) return null;
  return (
    <p role="status" className="border-2 border-go bg-go/5 px-3 py-2 font-semibold text-go">
      {state.message}
    </p>
  );
}
