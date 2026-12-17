export const PAYMENT_LABEL = { cash: "Cash", gcash: "GCash", maya: "Maya", bank: "Bank transfer", card: "Card", credit: "On credit (utang)", other: "Other" } as const;
export const paymentLabel = (k: string) => PAYMENT_LABEL[k as keyof typeof PAYMENT_LABEL] ?? k;
