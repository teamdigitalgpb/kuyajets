/** The two pale-blue chevron strokes from the logo, drawn at any size. */
export function Chevrons({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 400" fill="none" aria-hidden="true" className={className} preserveAspectRatio="none">
      <path d="M8 110 L200 28 L392 110" stroke="currentColor" strokeWidth="5" strokeLinejoin="miter" />
      <path d="M8 290 L200 372 L392 290" stroke="currentColor" strokeWidth="5" strokeLinejoin="miter" />
    </svg>
  );
}
