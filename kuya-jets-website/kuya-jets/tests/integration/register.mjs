// Lets server modules (which `import "server-only"`) load in plain Node for tests.
import { register } from "node:module";
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
      if (s === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
      return next(s, c);
    }`),
  import.meta.url,
);
