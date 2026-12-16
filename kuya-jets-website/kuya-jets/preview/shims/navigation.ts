import { useSyncExternalStore } from "react";
const sub = (cb: () => void) => { window.addEventListener("hashchange", cb); return () => window.removeEventListener("hashchange", cb); };
const hash = () => location.hash.slice(1);
const useHash = () => useSyncExternalStore(sub, hash, () => "");
export function usePathname() {
  const name = useHash().split("?")[0];
  return !name || name === "home" ? "/" : `/${name}/`;
}
export function useSearchParams() {
  return new URLSearchParams(useHash().split("?")[1] ?? "");
}
export function useRouter() {
  return {
    replace: (q: string) => {
      const name = hash().split("?")[0] || "products";
      const qs = q.replace(/^\?/, "");
      history.replaceState(null, "", "#" + name + (qs ? "?" + qs : ""));
    },
  };
}
