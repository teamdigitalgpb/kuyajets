import type { Metadata } from "next";
import { NewInquiryForm } from "@/components/admin/NewInquiryForm";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Record inquiry" };

export default async function NewInquiry() {
  await requireUser("inquiries.manage");
  return (
    <>
      <PageTitle title="Record an inquiry" back={{ href: "/admin/inquiries", label: "Inquiries" }}>
        For customers who called, walked in or messaged on Facebook. If the mobile number or email matches an existing customer, the inquiry is added to their history.
      </PageTitle>
      <div className="max-w-3xl"><NewInquiryForm /></div>
    </>
  );
}
