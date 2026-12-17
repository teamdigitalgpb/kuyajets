import { FilterForm } from "@/components/admin/client";

type Opt = { id: number; name: string };

export function ProductFilters({ sp, categories, brands, showStatus = true }: { sp: Record<string, string | string[] | undefined>; categories: Opt[]; brands: Opt[]; showStatus?: boolean }) {
  const v = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  return (
    <FilterForm>
      <label className="min-w-0 flex-[2_1_14rem]">
        <span className="mb-1 block text-sm font-medium text-muted">Search</span>
        <input name="q" type="search" defaultValue={v("q")} placeholder="Name, SKU, brand or location" className="admin-field" />
      </label>
      <label className="flex-[1_1_10rem]">
        <span className="mb-1 block text-sm font-medium text-muted">Category</span>
        <select name="category" defaultValue={v("category")} className="admin-field">
          <option value="">All</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="flex-[1_1_9rem]">
        <span className="mb-1 block text-sm font-medium text-muted">Brand</span>
        <select name="brand" defaultValue={v("brand")} className="admin-field">
          <option value="">All</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </label>
      <label className="flex-[1_1_9rem]">
        <span className="mb-1 block text-sm font-medium text-muted">Stock</span>
        <select name="stock" defaultValue={v("stock")} className="admin-field">
          <option value="">Any</option>
          <option value="low">Low stock</option>
          <option value="out">Out of stock</option>
          <option value="reserved">Has reservations</option>
          <option value="recount">Needs recount</option>
        </select>
      </label>
      {showStatus && (
        <label className="flex-[1_1_8rem]">
          <span className="mb-1 block text-sm font-medium text-muted">Status</span>
          <select name="status" defaultValue={v("status")} className="admin-field">
            <option value="">Active</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
            <option value="all">All</option>
          </select>
        </label>
      )}
      <label className="flex-[1_1_8rem]">
        <span className="mb-1 block text-sm font-medium text-muted">Sort</span>
        <select name="sort" defaultValue={v("sort")} className="admin-field">
          <option value="">Name</option>
          <option value="stock">Lowest stock first</option>
          <option value="updated">Recently changed</option>
          <option value="price">Highest price</option>
        </select>
      </label>
    </FilterForm>
  );
}
