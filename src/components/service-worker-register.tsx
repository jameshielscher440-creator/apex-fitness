"use client";

import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;

    let cancelled = false;
    let cleanup = () => {};

    const setup = async () => {
      // Register the listener before register() resolves so a fast update cannot
      // change the controller without us noticing.
      const hadController = Boolean(navigator.serviceWorker.controller);
      let refreshing = false;
      const onControllerChange = () => {
        if (!hadController || refreshing) return;
        refreshing = true;
        window.location.reload();
      };
      navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

      try {
        const registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
        if (cancelled) {
          navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
          return;
        }

        const activateWaiting = () => {
          if (registration.waiting && navigator.serviceWorker.controller) {
            registration.waiting.postMessage({ type: "SKIP_WAITING" });
          }
        };

        const watchInstalling = () => {
          const installing = registration.installing;
          if (!installing) return;
          const onStateChange = () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              installing.postMessage({ type: "SKIP_WAITING" });
            }
          };
          installing.addEventListener("statechange", onStateChange);
        };

        const onUpdateFound = () => {
          watchInstalling();
        };

        registration.addEventListener("updatefound", onUpdateFound);
        // Pick up a worker that installed while the app was closed.
        activateWaiting();
        if (registration.installing) watchInstalling();

        const checkForUpdate = () => {
          registration.update().catch(() => {});
        };
        const onVisibility = () => {
          if (document.visibilityState === "visible") {
            activateWaiting();
            checkForUpdate();
          }
        };
        document.addEventListener("visibilitychange", onVisibility);
        window.addEventListener("online", checkForUpdate);
        window.addEventListener("focus", checkForUpdate);
        const interval = window.setInterval(checkForUpdate, 60 * 60 * 1000);
        checkForUpdate();

        cleanup = () => {
          window.clearInterval(interval);
          navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
          registration.removeEventListener("updatefound", onUpdateFound);
          document.removeEventListener("visibilitychange", onVisibility);
          window.removeEventListener("online", checkForUpdate);
          window.removeEventListener("focus", checkForUpdate);
        };
      } catch {
        // Offline or registration unavailable — the app still works locally.
        navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      }
    };

    const start = () => {
      void setup();
    };

    if (document.readyState === "complete") start();
    else window.addEventListener("load", start);

    return () => {
      cancelled = true;
      window.removeEventListener("load", start);
      cleanup();
    };
  }, []);

  return null;
}
