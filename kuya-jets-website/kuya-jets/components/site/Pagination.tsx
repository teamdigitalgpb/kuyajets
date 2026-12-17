import Link from "next/link";

/** Page links that keep the current filters. */
export function Pagination({ page, pages, params, basePath }: { page: number; pages: number; params: Record<string, string>; basePath: string }) {
  if (pages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams(params);
    if (p > 1) sp.set("page", String(p));
    else sp.delete("page");
    return `${basePath}${sp.size ? `?${sp}` : ""}`;
  };
  const nums = [...new Set([1, page - 1, page, page + 1, pages].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);
  return (
    <nav aria-label="Pages" className="mt-8 flex flex-wrap items-center justify-center gap-2">
      {page > 1 && <Link href={href(page - 1)} className="btn-ghost min-h-11 px-4" rel="prev">Previous</Link>}
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-2">
          {i > 0 && n - nums[i - 1]! > 1 && <span aria-hidden="true">…</span>}
          <Link href={href(n)} aria-current={n === page ? "page" : undefined} className="grid min-h-11 min-w-11 place-items-center rounded-[3px] border-2 border-ink px-2 font-semibold aria-[current=page]:bg-ink aria-[current=page]:text-board">
            {n}
          </Link>
        </span>
      ))}
      {page < pages && <Link href={href(page + 1)} className="btn-ghost min-h-11 px-4" rel="next">Next</Link>}
    </nav>
  );
}
