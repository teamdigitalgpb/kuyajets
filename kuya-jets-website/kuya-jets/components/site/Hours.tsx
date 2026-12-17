import type { StoreInfo } from "@/lib/store-defaults";

export function Hours({ store, tone = "light" }: { store: StoreInfo; tone?: "light" | "dark" }) {
  if (!store.hours.length) {
    return (
      <p className={tone === "dark" ? "text-white/85" : "text-muted"}>
        Opening hours aren&rsquo;t listed yet. Please call or message us before visiting.
      </p>
    );
  }
  return (
    <ul>
      {store.hours.map((h) => (
        <li key={h.days} className="flex justify-between gap-6"><span>{h.days}</span><span className="font-medium">{h.time}</span></li>
      ))}
    </ul>
  );
}
