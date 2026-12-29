"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { CircleCheck, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { INSTALL_COOKIE, INSTALLED_DAYS, SNOOZE_DAYS, type InstallTarget } from "@/lib/install";

/** Chromium-only event, missing from the DOM typings. */
type InstallPromptEvent = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    __installPrompt?: InstallPromptEvent;
  }
}

// The browser can fire the event before React hydrates, so an inline script keeps it.
const CAPTURE_PROMPT = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installPrompt=e})`;

const STEPS: Record<InstallTarget, string[]> = {
  "ios-safari": [
    "Toque em Compartilhar (o quadrado com a seta para cima). Se não aparecer, toque antes nos três pontinhos.",
    "Role e toque em “Adicionar à Tela de Início”.",
    "Toque em “Adicionar”.",
  ],
  "ios-browser": [
    "Toque em Compartilhar (o quadrado com a seta para cima), na barra de endereço ou no menu do navegador.",
    "Role e toque em “Adicionar à Tela de Início”.",
    "Toque em “Adicionar”.",
  ],
  "ios-in-app": [
    "Este navegador não instala apps. Abra o menu e escolha “Abrir no Safari” ou “Abrir no navegador”.",
    "No Safari, siga o passo a passo que vai aparecer.",
  ],
  "android-chrome": [
    "Toque nos três pontinhos, no canto superior direito.",
    "Toque em “Instalar app” ou “Adicionar à tela inicial”.",
    "Confirme em “Instalar”.",
  ],
  "android-samsung": [
    "Toque no menu (três risquinhos), no canto inferior direito.",
    "Toque em “Adicionar página a” e escolha “Tela inicial”.",
    "Confirme em “Adicionar”.",
  ],
  "android-firefox": [
    "Toque nos três pontinhos do navegador.",
    "Toque em “Instalar” ou “Adicionar à tela inicial”.",
    "Confirme em “Adicionar”.",
  ],
  "android-other": [
    "Toque em “Abrir no Chrome”, aqui embaixo.",
    "No Chrome, siga o passo a passo que vai aparecer.",
  ],
};

function hideFor(days: number) {
  document.cookie = `${INSTALL_COOKIE}=1; path=/; max-age=${days * 24 * 60 * 60}; samesite=lax`;
}

function openInChrome() {
  const { host, pathname } = window.location;
  window.location.href = `intent://${host}${pathname}#Intent;scheme=https;package=com.android.chrome;end`;
}

export function InstallScreen({ target }: { target: InstallTarget }) {
  const [visible, setVisible] = useState(true);
  const [installed, setInstalled] = useState(false);
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    function onPrompt(e: Event) {
      e.preventDefault();
      setPromptEvent(e as InstallPromptEvent);
    }
    function onInstalled() {
      hideFor(INSTALLED_DAYS);
      setInstalled(true);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads what the inline script kept before hydration
    if (window.__installPrompt) setPromptEvent(window.__installPrompt);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    // The event works once. After a refusal the manual steps come back.
    window.__installPrompt = undefined;
    setPromptEvent(null);
    if (outcome === "accepted") {
      hideFor(INSTALLED_DAYS);
      setInstalled(true);
    }
  }

  function dismiss() {
    if (!installed) hideFor(SNOOZE_DAYS);
    setVisible(false);
  }

  if (!visible) return null;

  return (
    // Hidden by CSS inside the installed app, so it doesn't blink before hydration.
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-title"
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] [@media(display-mode:standalone)]:hidden"
    >
      <script dangerouslySetInnerHTML={{ __html: CAPTURE_PROMPT }} />
      <div className="m-auto flex w-full max-w-sm flex-col items-center gap-6 text-center">
        <Image src="/logo.png" alt="PIBB Kids" priority width={160} height={153} />

        {installed ? (
          <div className="space-y-2">
            <CircleCheck className="mx-auto size-10 text-primary" aria-hidden />
            <h1 id="install-title" className="text-2xl font-bold">Pronto!</h1>
            <p className="text-muted-foreground">
              Em instantes o PIBB Kids aparece na tela inicial do celular. Pode fechar esta aba e
              abrir por lá.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <h1 id="install-title" className="text-2xl font-bold">Instale o PIBB Kids</h1>
              <p className="text-muted-foreground">
                O app fica na tela inicial do celular e abre em tela cheia.
              </p>
            </div>
            {!promptEvent && (
              <ol className="w-full space-y-4 text-left">
                {STEPS[target].map((step, i) => (
                  <li key={step} className="flex gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                      {i + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}

        <div className="w-full space-y-2">
          {!installed && promptEvent && (
            <Button className="h-12 w-full" onClick={install}>
              <Download aria-hidden /> Instalar
            </Button>
          )}
          {!installed && !promptEvent && target === "android-other" && (
            <Button className="h-12 w-full" onClick={openInChrome}>Abrir no Chrome</Button>
          )}
          <Button variant="ghost" className="h-12 w-full" onClick={dismiss}>
            {installed ? "Continuar no navegador" : "Agora não"}
          </Button>
        </div>
      </div>
    </div>
  );
}
