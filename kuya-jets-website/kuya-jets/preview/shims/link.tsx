import type { AnchorHTMLAttributes, ReactNode } from "react";
// Preview only: turns site paths into in-page hash routes (#products, #about…).
export const toHash = (href: string) => {
  if (!href.startsWith("/")) return href;
  const [path, query] = href.split("?");
  const name = path.replace(/^\/|\/$/g, "") || "home";
  return "#" + name + (query ? "?" + query : "");
};
export default function Link({ href, children, ...rest }: { href: string; children: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a href={toHash(href)} {...rest}>{children}</a>;
}
