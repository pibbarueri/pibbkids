"use client";

import { useState } from "react";
import { Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// iOS home-screen apps report themselves through navigator.standalone, not display-mode.
function isInstalledApp() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * The page as it is on screen (filters, open tab), gzipped. Scripts, dev overlays and
 * whatever print hides anyway are left out: Chromium on the server prints it with
 * JavaScript off, and the bulk report with every child is over 1 MB of markup without them.
 */
async function snapshotPage() {
  const clone = document.documentElement.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll("script, noscript, nextjs-portal, link[rel=preload], link[rel=modulepreload], .no-print")
    .forEach((el) => el.remove());
  const html = new Blob([`<!DOCTYPE html>${clone.outerHTML}`]);
  return new Response(html.stream().pipeThrough(new CompressionStream("gzip"))).blob();
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function share(file: File) {
  if (!navigator.canShare?.({ files: [file] })) {
    download(file);
    return;
  }
  try {
    await navigator.share({ files: [file], title: file.name });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return;
    // Safari only opens the share sheet right after a tap. Generating the PDF can take
    // longer than that, so the toast's button gives the user a fresh tap to share with.
    if (error instanceof DOMException && error.name === "NotAllowedError") {
      toast.success("PDF pronto", { action: { label: "Compartilhar", onClick: () => void share(file) }, duration: 60_000 });
      return;
    }
    download(file);
  }
}

/**
 * Exports the report on screen. In a browser it opens the print dialog ("Save as PDF");
 * `.print-landscape` and the report's own @page rule set the orientation, `.no-print` hides
 * this button from the printout. The iPhone home-screen app ignores window.print(), so
 * there the server prints the page to a PDF and the button opens the share sheet with it.
 */
export function ExportPdfButton({ className, fileName = "Relatório" }: { className?: string; fileName?: string }) {
  const [busy, setBusy] = useState(false);

  async function exportPdf() {
    if (!isInstalledApp()) {
      window.print();
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/gzip" },
        body: await snapshotPage(),
      });
      if (!res.ok) throw new Error(String(res.status));
      const file = new File([await res.blob()], `${fileName}.pdf`, { type: "application/pdf" });
      await share(file);
    } catch {
      toast.error("Não foi possível gerar o PDF. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      size="icon"
      onClick={exportPdf}
      disabled={busy}
      aria-label="Exportar relatório"
      className={cn(
        "no-print fixed bottom-20 right-4 h-14 w-14 rounded-full shadow-lg z-40 bg-orange-500 text-white hover:bg-orange-600",
        className
      )}
    >
      {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Share2 className="h-6 w-6" />}
    </Button>
  );
}
