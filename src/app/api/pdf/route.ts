import { gunzipSync } from "node:zlib";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { htmlToPdf } from "@/lib/pdf";

// Chromium takes a few seconds to start; a 47-page bulk report takes a few more.
export const maxDuration = 60;

// The page arrives gzipped (Vercel rejects bodies over 4.5 MB). The bulk report with every
// child is about 1 MB of markup, 50 KB compressed.
const MAX_HTML_BYTES = 20_000_000;

/**
 * Turns the report the user is looking at into a PDF. The iPhone home-screen app ignores
 * window.print(), so the export button sends the page here and shares the file instead.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let html: string;
  try {
    html = gunzipSync(Buffer.from(await req.arrayBuffer()), { maxOutputLength: MAX_HTML_BYTES }).toString("utf8");
  } catch {
    return NextResponse.json({ error: "Invalid page" }, { status: 422 });
  }

  const pdf = await htmlToPdf(html, req.nextUrl.origin);
  return new NextResponse(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" },
  });
}
