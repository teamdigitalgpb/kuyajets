import { site } from "@/lib/site";

export function Hours({ tone = "light" }: { tone?: "light" | "dark" }) {
  if (!site.hours) {
    return (
      <p className={tone === "dark" ? "text-white/85" : "text-muted"}>
        Opening hours aren&rsquo;t listed yet. Please call or message us on Facebook before visiting.
      </p>
    );
  }
  return (
    <ul>
      {site.hours.map((h) => (
        <li key={h.days} className="flex justify-between gap-6"><span>{h.days}</span><span className="font-medium">{h.time}</span></li>
      ))}
    </ul>
  );
}
