/**
 * Registers the generated offline precaching service worker in production builds.
 * Fails silently in non-secure contexts (e.g. plain HTTP over LAN/Tailscale).
 */
export function registerOfflineServiceWorker(): void {
  if (!import.meta.env.PROD) return;
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  const register = () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") {
            void registration.update().catch(() => {});
          }
        });
      })
      .catch(() => {
        // Ignore registration errors in restricted or non-HTTPS environments.
      });
  };

  if (document.readyState === "complete") {
    register();
  } else {
    window.addEventListener("load", register, { once: true });
  }
}
