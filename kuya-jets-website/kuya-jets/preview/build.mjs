// Builds preview/dist/index.html: the whole site as one self-contained page
// with hash navigation, for sharing a preview without hosting.
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const shim = (p) => path.join(root, "preview/shims", p);
const r = await build({
  entryPoints: [path.join(root, "preview/entry.tsx")],
  bundle: true, minify: true, write: false, format: "iife", target: "es2020", jsx: "automatic",
  loader: { ".png": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_SUPABASE_URL": '""', "process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": '""' },
  plugins: [{
    name: "next-shims",
    setup(b) {
      b.onResolve({ filter: /^next\/link$/ }, () => ({ path: shim("link.tsx") }));
      b.onResolve({ filter: /^next\/image$/ }, () => ({ path: shim("image.tsx") }));
      b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: shim("navigation.ts") }));
      b.onResolve({ filter: /^@\// }, (a) => {
        const base = path.join(root, a.path.slice(2));
        for (const ext of [".tsx", ".ts", "/index.tsx"]) if (fs.existsSync(base + ext)) return { path: base + ext };
      });
    },
  }],
});
const js = r.outputFiles[0].text;
// Tailwind CSS from the Next build, with latin fonts inlined.
const cssDir = path.join(root, "out/_next/static/css");
let css = fs.readdirSync(cssDir).map((f) => fs.readFileSync(path.join(cssDir, f), "utf8")).join("\n");
const media = path.join(root, "out/_next/static/media");
css = css.replace(/@font-face\{[^}]*\}/g, (face) => {
  const m = face.match(/url\(\/_next\/static\/media\/([^)]+?\.woff2)\)/);
  if (!m || !/-latin-\d/.test(m[1])) return "";
  const data = fs.readFileSync(path.join(media, m[1])).toString("base64");
  return face.replace(/src:[^;}]*/, `src:url(data:font/woff2;base64,${data}) format("woff2")`);
});
const icon = "data:image/png;base64," + fs.readFileSync(path.join(root, "app/icon.png")).toString("base64");
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kuya Jet's website preview</title>
<meta name="claude:search" content="Website for a motorcycle parts and tire shop: home page, searchable product catalog with prices and in-store stock counts, about page and visit and contact page. Styled like a hand-painted shop signboard: whitewashed board, ink frame rules, enamel blue and red lettering, with a counter price board of shelf stock.">
<link rel="icon" href="${icon}"><style>${css}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, "<\\/script")}</script></body></html>`;
fs.mkdirSync(path.join(root, "preview/dist"), { recursive: true });
fs.writeFileSync(path.join(root, "preview/dist/index.html"), html);
console.log("preview/dist/index.html", (html.length / 1024).toFixed(0) + " KB");
