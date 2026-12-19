import Link from "next/link";

/** Previous / next links that keep the current filters. */
export function AdminPagination({ page, pages, total, params, basePath, noun = "items" }: { page: number; pages: number; total: number; params: Record<string, string | string[] | undefined>; basePath: string; noun?: string }) {
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (typeof v === "string" && v && k !== "page") sp.set(k, v);
    if (p > 1) sp.set("page", String(p));
    return `${basePath}${sp.size ? `?${sp}` : ""}`;
  };
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <p>
        {total.toLocaleString()} {noun}
        {pages > 1 && ` · page ${page} of ${pages}`}
      </p>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex gap-2">
          {page > 1 ? <Link href={href(page - 1)} className="abtn-ghost" rel="prev">Previous</Link> : <span className="abtn-ghost opacity-40" aria-disabled="true">Previous</span>}
          {page < pages ? <Link href={href(page + 1)} className="abtn-ghost" rel="next">Next</Link> : <span className="abtn-ghost opacity-40" aria-disabled="true">Next</span>}
        </nav>
      )}
    </div>
  );
}
