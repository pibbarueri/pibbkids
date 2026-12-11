import type { Browser } from "puppeteer-core";

/**
 * Headless Chromium for turning a report into a PDF. On Vercel it's @sparticuz/chromium
 * (a Chromium build that fits in a function). Locally there's no such binary, so it uses
 * the one in CHROME_EXECUTABLE_PATH, e.g. a chrome-headless-shell installed with
 * `npx @puppeteer/browsers install chrome-headless-shell@stable`.
 */
async function launchBrowser(): Promise<Browser> {
  const puppeteer = await import("puppeteer-core");
  if (process.env.VERCEL) {
    const chromium = (await import("@sparticuz/chromium")).default;
    return puppeteer.launch({
      args: chromium.args,
      executablePath: await chromium.executablePath(),
      headless: true,
    });
  }
  const executablePath = process.env.CHROME_EXECUTABLE_PATH;
  if (!executablePath) throw new Error("CHROME_EXECUTABLE_PATH is not set");
  return puppeteer.launch({ executablePath, headless: true });
}

/**
 * Prints an already rendered page (the HTML the user is looking at, scripts removed) the
 * way the browser's print dialog would: print stylesheet, @page size, backgrounds.
 *
 * The HTML comes from the client, so the page runs with JavaScript off and may only load
 * stylesheets, fonts and images from the app's own origin. Everything else is blocked.
 */
export async function htmlToPdf(html: string, origin: string): Promise<Uint8Array> {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on("request", async (request) => {
      const url = request.url();
      if (url.startsWith("data:")) return request.continue();
      const { origin: requestOrigin, pathname } = new URL(url);
      const isAsset = pathname.startsWith("/_next/static/") || /\.(png|jpe?g|svg|webp|woff2?|ttf)$/.test(pathname);
      if (request.method() !== "GET" || requestOrigin !== origin || !isAsset) return request.abort();
      // Fetched here rather than by Chromium: a page set with setContent has no origin, and
      // the dev server refuses cross-origin requests for its assets.
      try {
        const res = await fetch(url);
        await request.respond({
          status: res.status,
          contentType: res.headers.get("content-type") ?? undefined,
          body: Buffer.from(await res.arrayBuffer()),
        });
      } catch {
        await request.abort();
      }
    });
    // Relative asset URLs resolve against the app, not about:blank. printBackground also
    // prints the page's cream background, which the print dialog leaves white.
    let head = `<base href="${origin}/"><style>html, body { background: #fff !important; }</style>`;
    // The tables pick their orientation through a named page (globals.css). Switching
    // between named and unnamed pages forces a page break, which left a blank last page.
    // Here the whole document is the report, so its orientation can be the default page.
    for (const orientation of ["landscape", "portrait"]) {
      if (html.includes(`print-${orientation}`)) {
        head += `<style>@page { size: A4 ${orientation}; margin: 12mm; } .print-${orientation} { page: auto !important; }</style>`;
      }
    }
    const withBase = html.replace(/<head([^>]*)>/i, `<head$1>${head}`);
    await page.setContent(withBase, { waitUntil: "load", timeout: 30_000 });
    // Web fonts start loading at layout, after "load".
    await page.waitForNetworkIdle({ idleTime: 300, timeout: 10_000 });
    return await page.pdf({ printBackground: true, preferCSSPageSize: true, format: "A4" });
  } finally {
    await browser.close();
  }
}
