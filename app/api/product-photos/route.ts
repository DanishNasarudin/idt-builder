import { getProductPhotos } from "@/services/productPhotos";
import { getAllPriceList } from "@/services/textDbPriceListActions";
import { createHash } from "crypto";
import { NextRequest } from "next/server";
import { gzipSync } from "zlib";

export const dynamic = "force-dynamic";

/** Loaded by computers only, after the page. See docs/DEVELOPMENT.md. */
export async function GET(request: NextRequest) {
  const body = JSON.stringify(await getProductPhotos(await getAllPriceList()));
  // Unchanged photos aren't sent again.
  const etag = `W/"${createHash("sha1").update(body).digest("hex")}"`;
  const headers: Record<string, string> = {
    ETag: etag,
    "Cache-Control": "private, no-cache",
    "Content-Type": "application/json",
    Vary: "Accept-Encoding",
  };
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  // Next.js doesn't compress route handlers.
  if (/\bgzip\b/.test(request.headers.get("accept-encoding") ?? "")) {
    headers["Content-Encoding"] = "gzip";
    return new Response(gzipSync(body), { headers });
  }
  return new Response(body, { headers });
}
