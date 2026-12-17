/** Skeleton shown while the catalog loads. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <section className="border-b-[3px] border-ink bg-board">
        <div className="wrap py-12 sm:py-16">
          <div className="h-16 w-3/4 max-w-xl animate-pulse bg-rule motion-reduce:animate-none" />
          <div className="mt-5 h-5 w-full max-w-lg animate-pulse bg-rule/70 motion-reduce:animate-none" />
        </div>
      </section>
      <div className="wrap py-10">
        <span className="sr-only">Loading products…</span>
        <div className="h-16 animate-pulse border-y-[3px] border-ink bg-board motion-reduce:animate-none" />
        <div className="mt-8 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="border-2 border-rule bg-board">
              <div className="aspect-[4/3] animate-pulse bg-rule/60 motion-reduce:animate-none" />
              <div className="space-y-3 p-4">
                <div className="h-4 w-1/2 animate-pulse bg-rule motion-reduce:animate-none" />
                <div className="h-5 w-5/6 animate-pulse bg-rule motion-reduce:animate-none" />
                <div className="h-9 w-1/3 animate-pulse bg-rule motion-reduce:animate-none" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
