"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import { submitInquiry } from "@/app/(site)/inquire/actions";
import { Field, FormError, SubmitButton, useFormAction } from "@/components/ui/form";
import { peso } from "@/lib/format";

type Product = { id: number; name: string; sku: string; price: string; slug: string } | null;

export function InquiryForm({ product, initialMessage = "" }: { product: Product; initialMessage?: string }) {
  const { state, dispatch, onSubmit, pending, fieldErrors: fe } = useFormAction(submitInquiry);
  // Set when the form first renders; used to ignore instant bot submissions.
  const [t] = useState(() => String(Date.now()));

  return (
    <AnimatePresence mode="wait" initial={false}>
      {state?.ok ? (
        <motion.div
          key="done"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="border-[3px] border-go bg-board p-6"
          role="status"
        >
          <h2 className="text-4xl text-go">Inquiry sent</h2>
          <p className="mt-2 text-lg">
            Your reference is <strong className="font-display text-2xl">{state.data?.ref}</strong>. We&rsquo;ll call, text or email you during store hours.
          </p>
          <p className="mt-2 text-muted">Sending an inquiry doesn&rsquo;t reserve the item. If you need it held, say so when we contact you.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/products" className="btn-ghost">Back to products</Link>
          </div>
        </motion.div>
      ) : (
        <motion.form key="form" action={dispatch} onSubmit={onSubmit} exit={{ opacity: 0 }} className="grid gap-5" noValidate>
          <input type="hidden" name="t" value={t} />
          {/* Honeypot: hidden from people, filled in by spam bots. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
            <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>

          {product && (
            <div className="border-2 border-ink bg-whitewash p-4">
              <p className="text-sm text-muted">You&rsquo;re asking about</p>
              <p className="text-lg font-semibold">{product.name}</p>
              <p className="text-sm text-muted">SKU {product.sku} · {peso(product.price)}</p>
              <input type="hidden" name="productId" value={product.id} />
            </div>
          )}

          <FormError state={state} />

          <Field label="Your name" error={fe.name}>
            {(p) => <input {...p} name="name" autoComplete="name" required maxLength={80} className="field" />}
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Mobile number" error={fe.mobile} hint="We'll call or text this number.">
              {(p) => <input {...p} name="mobile" type="tel" inputMode="tel" autoComplete="tel" placeholder="0917 123 4567" maxLength={30} className="field" />}
            </Field>
            <Field label="Email" optional error={fe.email}>
              {(p) => <input {...p} name="email" type="email" autoComplete="email" maxLength={120} className="field" />}
            </Field>
          </div>
          <div className="grid gap-5 sm:grid-cols-[1fr_9rem]">
            <Field label="Your vehicle or motorcycle model" optional error={fe.vehicle} hint="For example: Honda Click 125i 2021, Toyota Vios 2015">
              {(p) => <input {...p} name="vehicle" maxLength={120} className="field" />}
            </Field>
            <Field label="Quantity" error={fe.quantity}>
              {(p) => <input {...p} name="quantity" type="number" inputMode="numeric" min={1} max={999} defaultValue={1} required className="field" />}
            </Field>
          </div>
          <Field label="Message" optional={!!product} error={fe.message}>
            {(p) => (
              <textarea
                {...p}
                name="message"
                rows={4}
                maxLength={1000}
                defaultValue={initialMessage}
                placeholder={product ? "Anything else we should know?" : "What part or tire are you looking for?"}
                className="field py-2"
              />
            )}
          </Field>

          <div>
            <label className="flex items-start gap-3">
              <input type="checkbox" name="consent" required className="mt-1 size-5 shrink-0 accent-enamel" aria-describedby="consent-e" />
              <span>
                I agree that Kuya Jet&rsquo;s may keep my name and contact details to answer this inquiry and follow up, as described in the{" "}
                <Link href="/privacy" className="font-semibold text-enamel underline" target="_blank">privacy notice</Link>.
              </span>
            </label>
            {fe.consent && <p id="consent-e" className="mt-1 text-sm font-semibold text-signal">{fe.consent}</p>}
          </div>

          <SubmitButton pending={pending} pendingText="Sending…" className="btn-jet w-full text-lg sm:w-auto">Send inquiry</SubmitButton>
        </motion.form>
      )}
    </AnimatePresence>
  );
}
