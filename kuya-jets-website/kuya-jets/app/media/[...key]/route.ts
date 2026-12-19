import { readLocalFile } from "@/lib/server/storage";

/** Serves uploaded product photos when STORAGE_DRIVER=local. File names are random and never change, so they cache forever. */
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const { key } = await ctx.params;
  try {
    const body = await readLocalFile(key.join("/"));
    return new Response(new Uint8Array(body), {
      headers: {
        "content-type": "image/webp",
        "cache-control": "public, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
