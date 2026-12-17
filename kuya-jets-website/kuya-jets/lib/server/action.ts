import "server-only";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { AuthError } from "./auth";

/**
 * Standard result for server actions used with useActionState.
 * `fieldErrors` maps form field names to a message shown under that field.
 */
export type ActionResult<T = unknown> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> }
  | null;

/** An error whose message is safe and useful to show to the user. */
export class UserError extends Error {
  constructor(
    message: string,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}

export function zodFieldErrors(e: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of e.issues) {
    const k = i.path.join(".");
    if (k && !out[k]) out[k] = i.message;
  }
  return out;
}

/** Runs an action body and converts known errors into an ActionResult. Unknown errors are logged, never leaked. */
export async function run<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    unstable_rethrow(e); // let Next.js redirects / notFound through
    if (e instanceof UserError) return { ok: false, error: e.message, fieldErrors: e.fieldErrors };
    if (e instanceof AuthError) return { ok: false, error: e.message };
    if (e instanceof z.ZodError) return { ok: false, error: "Check the highlighted fields.", fieldErrors: zodFieldErrors(e) };
    const pg = e as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } };
    const code = pg.code ?? pg.cause?.code;
    const constraint = pg.constraint ?? pg.cause?.constraint;
    if (code === "23505") return { ok: false, error: duplicateMessage(constraint) };
    if (code === "23514") return { ok: false, error: "That change would make a quantity or amount invalid (for example, negative stock)." };
    if (code === "23503") return { ok: false, error: "This record is still used elsewhere, so it can't be removed. Archive it instead." };
    console.error("[action error]", e);
    return { ok: false, error: "Something went wrong on the server. Try again; if it keeps happening, check the server log." };
  }
}

function duplicateMessage(constraint?: string) {
  if (constraint?.includes("sku")) return "Another product already uses this SKU.";
  if (constraint?.includes("email")) return "That email is already used by another account.";
  if (constraint?.includes("sales_ref")) return "A sale with this reference number already exists.";
  if (constraint?.includes("slug") || constraint?.includes("name")) return "That name is already taken.";
  return "That value is already used by another record.";
}

/** Reads FormData into a plain object. Repeated keys become arrays; files are kept as File. */
export function formObject(fd: FormData) {
  const o: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$ACTION")) continue;
    if (k in o) o[k] = ([] as unknown[]).concat(o[k], v);
    else o[k] = v;
  }
  return o;
}
