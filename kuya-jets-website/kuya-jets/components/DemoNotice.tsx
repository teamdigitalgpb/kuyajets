export function DemoNotice({ className = "" }: { className?: string }) {
  return (
    <p className={`border-2 border-ink bg-sun px-3 py-2 text-sm text-ink ${className}`} role="note">
      <strong>Demo data.</strong> These products, prices and stock counts are samples, not Kuya Jet&rsquo;s real
      inventory. Call the store to check what&rsquo;s on the shelf today.
    </p>
  );
}
