import { z } from "zod";
import { normalizePhone } from "@/lib/phone";

const trimmed = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`);

/** Server-side validation for the public inquiry form. */
export const inquirySchema = z
  .object({
    name: trimmed(80).min(2, "Enter your name."),
    mobile: trimmed(30).refine((v) => !v || /^\+?63?9\d{9}$|^09\d{9}$/.test(v.replace(/[\s-]/g, "")), "Enter a mobile number like 0917 123 4567."),
    email: trimmed(120).refine((v) => !v || z.email().safeParse(v).success, "Enter a valid email address."),
    productId: z.coerce.number().int().positive().optional().or(z.literal("").transform(() => undefined)),
    vehicle: trimmed(120),
    quantity: z.coerce.number({ message: "Enter a number." }).int("Enter a whole number.").min(1, "At least 1.").max(999, "At most 999."),
    message: trimmed(1000),
    consent: z.literal("on", { message: "Please agree so we can use your details to reply." }),
  })
  .refine((d) => d.mobile || d.email, { message: "Give a mobile number or an email so we can reply.", path: ["mobile"] })
  .transform((d) => ({ ...d, mobile: normalizePhone(d.mobile), email: d.email.toLowerCase() || null }));

export type InquiryInput = z.infer<typeof inquirySchema>;
