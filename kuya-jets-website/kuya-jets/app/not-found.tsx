import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="wrap grid min-h-[70vh] place-content-center py-24 text-center">
      <h1 className="text-6xl font-black sm:text-7xl">Page not found</h1>
      <p className="mt-3 text-muted">That link doesn&rsquo;t go anywhere. Try the product list instead.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/products" className="btn-jet">See products and stock</Link>
        <Link href="/" className="btn-ghost">Go to the home page</Link>
      </div>
    </main>
  );
}
