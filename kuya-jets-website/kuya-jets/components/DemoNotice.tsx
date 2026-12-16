export function DemoNotice({ className = "" }: { className?: string }) {
  return (
    <p className={`rounded-md border border-amber/40 bg-amber/10 px-3 py-2 text-sm text-[#6b4a00] ${className}`} role="note">
      <strong>Demo data.</strong> These products, prices and stock counts are samples, not Kuya Jet&rsquo;s real
      inventory. Call the store to check what&rsquo;s on the shelf today.
    </p>
  );
}
