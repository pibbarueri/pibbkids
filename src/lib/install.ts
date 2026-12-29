export type InstallTarget =
  | "ios-safari"
  | "ios-browser"
  | "ios-in-app"
  | "android-chrome"
  | "android-samsung"
  | "android-firefox"
  | "android-other";

/** Remembers "Agora não" and finished installs. The server reads it, so the screen never flashes. */
export const INSTALL_COOKIE = "install-screen-hidden";
export const SNOOZE_DAYS = 7;
export const INSTALLED_DAYS = 365;

// Browsers embedded in social apps. They can't add anything to the home screen.
const IN_APP = /FBAN|FBAV|Instagram|Line\/|; wv\)/;
// Chromium-based Android browsers whose menus differ from Chrome's (Xiaomi, Opera, Edge...).
const OTHER_ANDROID = /MiuiBrowser|OPR\/|EdgA\/|HuaweiBrowser|HeyTapBrowser|VivoBrowser|UCBrowser|YaBrowser|DuckDuckGo/;

/**
 * Which install instructions fit this browser, or null when we shouldn't suggest installing
 * (desktop and anything unknown).
 */
export function detectInstallTarget(userAgent: string): InstallTarget | null {
  // Windows Phone and some desktop tools include "Android" or "iPhone" in the user agent.
  if (/Windows/.test(userAgent)) return null;

  if (/iPhone|iPad|iPod/.test(userAgent)) {
    if (IN_APP.test(userAgent)) return "ios-in-app";
    if (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\//.test(userAgent)) return "ios-browser";
    // Every real browser on iOS says "Safari"; a bare web view doesn't.
    return /Safari/.test(userAgent) ? "ios-safari" : "ios-in-app";
  }

  if (/Android/.test(userAgent)) {
    if (IN_APP.test(userAgent) || OTHER_ANDROID.test(userAgent)) return "android-other";
    if (/SamsungBrowser/.test(userAgent)) return "android-samsung";
    if (/Firefox/.test(userAgent)) return "android-firefox";
    return /Chrome/.test(userAgent) ? "android-chrome" : "android-other";
  }

  return null;
}
