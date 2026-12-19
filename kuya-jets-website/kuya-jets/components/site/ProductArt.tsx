
type Art = "moto-tires" | "car-tires" | "moto-parts" | "accessories" | "tire-care";

/** Picks a line drawing from the category name, so new categories still get a sensible picture. */
export function artFor(categoryName: string): Art {
  const n = categoryName.toLowerCase();
  if (/(auto|car|truck)/.test(n) && /tire|tyre|wheel/.test(n)) return "car-tires";
  if (/tire|tyre|wheel|rim/.test(n)) return "moto-tires";
  if (/seal|tube|interior|patch|valve/.test(n)) return "tire-care";
  if (/access|helmet|mirror|light|glove|cover|sticker/.test(n)) return "accessories";
  return "moto-parts";
}

/** Line drawings used when a product has no photo yet. Upload a photo in the admin to replace it. */
export function ProductArt({ category, className = "" }: { category: string; className?: string }) {
  const art = artFor(category);
  return (
    <svg viewBox="0 0 200 150" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {art === "moto-tires" && (
        <g>
          <circle cx="100" cy="75" r="56" />
          <circle cx="100" cy="75" r="40" />
          <circle cx="100" cy="75" r="9" />
          {Array.from({ length: 16 }).map((_, i) => {
            const a = (i / 16) * Math.PI * 2;
            return <line key={i} x1={100 + Math.cos(a) * 40} y1={75 + Math.sin(a) * 40} x2={100 + Math.cos(a) * 56} y2={75 + Math.sin(a) * 56} strokeWidth="2" />;
          })}
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <line key={"s" + i} x1={100 + Math.cos(a) * 9} y1={75 + Math.sin(a) * 9} x2={100 + Math.cos(a + 0.5) * 40} y2={75 + Math.sin(a + 0.5) * 40} strokeWidth="1.2" />;
          })}
        </g>
      )}
      {art === "car-tires" && (
        <g>
          <rect x="44" y="18" width="112" height="114" rx="40" />
          <ellipse cx="100" cy="75" rx="36" ry="38" />
          <circle cx="100" cy="75" r="10" />
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
            return <line key={i} x1={100 + Math.cos(a) * 12} y1={75 + Math.sin(a) * 12} x2={100 + Math.cos(a) * 33} y2={75 + Math.sin(a) * 35} strokeWidth="5" />;
          })}
          {[30, 50, 70, 90, 110].map((y) => <line key={y} x1="46" y1={y} x2="56" y2={y + 6} strokeWidth="2" />)}
        </g>
      )}
      {art === "moto-parts" && (
        <g>
          <circle cx="100" cy="75" r="42" />
          {Array.from({ length: 20 }).map((_, i) => {
            const a = (i / 20) * Math.PI * 2;
            return <path key={i} d={`M${100 + Math.cos(a - 0.08) * 42} ${75 + Math.sin(a - 0.08) * 42} L${100 + Math.cos(a) * 54} ${75 + Math.sin(a) * 54} L${100 + Math.cos(a + 0.08) * 42} ${75 + Math.sin(a + 0.08) * 42}`} strokeWidth="2.2" />;
          })}
          <circle cx="100" cy="75" r="14" />
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2;
            return <circle key={"h" + i} cx={100 + Math.cos(a) * 28} cy={75 + Math.sin(a) * 28} r="5" strokeWidth="2" />;
          })}
        </g>
      )}
      {art === "accessories" && (
        <g>
          <path d="M42 98 C40 50 70 24 108 24 C142 24 162 48 162 82 L162 110 C162 118 156 124 148 124 L60 124 C50 124 43 114 42 98 Z" />
          <path d="M96 62 L160 62 L160 98 L108 98 C100 98 94 90 94 80 Z" />
          <path d="M60 124 L64 108 L96 108" strokeWidth="2" />
          <line x1="112" y1="34" x2="150" y2="48" strokeWidth="2" />
        </g>
      )}
      {art === "tire-care" && (
        <g>
          <rect x="72" y="40" width="56" height="94" rx="10" />
          <rect x="88" y="22" width="24" height="18" rx="3" />
          <line x1="100" y1="12" x2="100" y2="22" />
          <rect x="80" y="66" width="40" height="38" rx="3" strokeWidth="2" />
          <path d="M88 92 L100 76 L112 92" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}
