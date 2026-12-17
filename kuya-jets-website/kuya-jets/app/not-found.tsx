import Link from "next/link";
export default function NotFound() {
  return (
    <section className="wrap py-24 text-center">
      <h1 className="text-6xl font-black sm:text-7xl">Page not found</h1>
      <p className="mt-3 text-muted">That link doesn&rsquo;t go anywhere. Try the product list instead.</p>
      <Link href="/products/" className="btn-jet mt-6">See products and stock</Link>
    </section>
  );
}
