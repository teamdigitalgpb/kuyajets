/** Inquiry pipeline, in the order an inquiry normally moves through it. */
export const INQUIRY_STATUSES = ["new", "contacted", "waiting", "reserved", "completed", "cancelled"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const INQUIRY_STATUS_LABEL: Record<InquiryStatus, string> = {
  new: "New inquiry",
  contacted: "Contacted",
  waiting: "Waiting for confirmation",
  reserved: "Interested / reserved",
  completed: "Completed",
  cancelled: "Cancelled / unsuccessful",
};

export const OPEN_STATUSES: InquiryStatus[] = ["new", "contacted", "waiting", "reserved"];

export const INQUIRY_SOURCE_LABEL = {
  website: "Website",
  phone: "Phone call",
  walk_in: "Walk-in",
  facebook: "Facebook / Messenger",
  other: "Other",
} as const;

export const inquiryRef = (id: number) => `INQ-${String(id).padStart(5, "0")}`;
