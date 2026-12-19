import "server-only";

/**
 * Optional email. Set SMTP_URL (e.g. smtps://user:pass@smtp.gmail.com:465)
 * and MAIL_FROM to turn it on. Without them, emails are skipped and only
 * in-app notifications are used — nothing pretends to send.
 */
export const emailConfigured = () => Boolean(process.env.SMTP_URL && process.env.MAIL_FROM);

export async function sendEmail(m: { to: string[]; subject: string; text: string }) {
  if (!emailConfigured() || !m.to.length) return false;
  try {
    const nodemailer = await import("nodemailer");
    const t = nodemailer.createTransport(process.env.SMTP_URL);
    await t.sendMail({ from: process.env.MAIL_FROM, bcc: m.to, subject: m.subject, text: m.text });
    return true;
  } catch (e) {
    console.error("[email] failed to send:", (e as Error).message);
    return false;
  }
}
