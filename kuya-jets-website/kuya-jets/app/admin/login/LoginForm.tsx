"use client";

import { Field, FormError, SubmitButton, useFormAction } from "@/components/ui/form";
import { login } from "../actions";

export function LoginForm() {
  const { state, dispatch, onSubmit, pending, fieldErrors } = useFormAction(login);
  return (
    <form action={dispatch} onSubmit={onSubmit} className="mt-5 grid gap-4">
      <FormError state={state} />
      <Field label="Email" error={fieldErrors.email}>
        {(p) => <input {...p} name="email" type="email" autoComplete="username" required className="admin-field" autoFocus />}
      </Field>
      <Field label="Password" error={fieldErrors.password}>
        {(p) => <input {...p} name="password" type="password" autoComplete="current-password" required className="admin-field" />}
      </Field>
      <SubmitButton pending={pending} pendingText="Signing in…" className="abtn-primary min-h-12 w-full text-base">Sign in</SubmitButton>
    </form>
  );
}
