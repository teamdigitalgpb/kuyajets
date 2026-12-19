import type { Metadata } from "next";
import { PageHead } from "@/components/site/PageHead";
import { getStore } from "@/lib/server/settings";
import { addressLine } from "@/lib/store-defaults";

export const metadata: Metadata = {
  title: "Privacy notice",
  description: "How Kuya Jet's collects, uses and protects personal information sent through this website.",
};

/**
 * Privacy notice under the Philippine Data Privacy Act of 2012 (RA 10173).
 * The store owner should review this text; it describes exactly what this
 * website does with data and nothing more.
 */
export default async function PrivacyPage() {
  const s = await getStore();
  const contact = [s.phones.join(" or "), s.email].filter(Boolean).join(", or email ");
  return (
    <>
      <PageHead title="Privacy notice">
        <p>How {s.name}{s.legalName && s.legalName !== s.name ? ` (${s.legalName})` : ""} handles the personal information you send through this website, in line with the Data Privacy Act of 2012 (Republic Act No. 10173).</p>
      </PageHead>
      <article className="wrap max-w-3xl space-y-8 py-12 text-lg [&_h2]:text-3xl [&_p]:mt-2 [&_p]:text-muted [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:text-muted">
        <section>
          <h2>What we collect</h2>
          <p>When you send an inquiry we collect what you type in the form:</p>
          <ul>
            <li>your name, mobile number and, if you give it, your email address;</li>
            <li>the product you asked about, your vehicle model, the quantity and your message.</li>
          </ul>
          <p>Browsing the catalog doesn&rsquo;t require an account and we don&rsquo;t use advertising or tracking cookies. Our server briefly records your internet address to block spam.</p>
        </section>
        <section>
          <h2>Why we use it</h2>
          <ul>
            <li>to answer your inquiry and follow up on it by phone, text, Messenger, WhatsApp or email;</li>
            <li>to keep a record of what you asked about and bought, so we can serve you better next time.</li>
          </ul>
          <p>We don&rsquo;t sell or share your information with anyone for marketing. We only send you messages about your own inquiries and purchases.</p>
        </section>
        <section>
          <h2>Who can see it</h2>
          <p>Only the owner and authorised staff of {s.name}, through a password-protected staff system. Staff see only what their role needs.</p>
        </section>
        <section>
          <h2>How long we keep it</h2>
          <p>We keep inquiry and customer records for as long as we need them to serve you and for our business records. You can ask us to delete them at any time, unless the law requires us to keep a record (for example, of a sale).</p>
        </section>
        <section>
          <h2>Your rights</h2>
          <p>Under the Data Privacy Act you may ask to see the information we hold about you, have it corrected, have it deleted, or object to its use. You may also complain to the National Privacy Commission (privacy.gov.ph).</p>
        </section>
        <section>
          <h2>Contact us about your data</h2>
          <p>Visit us at {addressLine(s)}{contact ? `, call ${contact}` : ""}{s.facebookUrl ? ", or message our Facebook page" : ""}.</p>
        </section>
      </article>
    </>
  );
}
