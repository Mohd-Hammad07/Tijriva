"use client";

import { useEffect, useState } from "react";

function safeMatchMedia(query: string): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(query).matches;
}

/**
 * SSR-safe reduced-motion hook: returns false on server & initial hydration frame
 * so DOM markup never diverges between SSR HTML and prefers-reduced-motion clients.
 */
export function useSafeReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return reduced;
}

/**
 * True only when the device actually supports fine hover + mouse pointer.
 * Keeps 1024px touch tablets free of sticky hover states.
 */
export function useCanHover(): boolean {
  const [canHover, setCanHover] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setCanHover(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return canHover;
}

/**
 * Enables sticky scroll-pinned timelines only on desktop/laptop screens
 * with fine pointer, sufficient width (>= 1024px), and enough vertical height (>= 760px).
 */
export function useDesktopPinnedScroll(): boolean {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const update = () => {
      const wide = window.innerWidth >= 1024;
      const tall = window.innerHeight >= 760;
      const finePointer = safeMatchMedia("(hover: hover) and (pointer: fine)");
      const reduced = safeMatchMedia("(prefers-reduced-motion: reduce)");
      setEnabled(wide && tall && finePointer && !reduced);
    };

    update();
    window.addEventListener("resize", update, { passive: true });
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    mq.addEventListener("change", update);
    return () => {
      window.removeEventListener("resize", update);
      mq.removeEventListener("change", update);
    };
  }, []);

  return enabled;
}

/**
 * Detects compact landscape phone viewports (short vertical height with wide width)
 * so the Hero arranges footage and CTAs side-by-side instead of clipping below the fold.
 */
export function useIsShortLandscape(): boolean {
  const [shortLandscape, setShortLandscape] = useState(false);

  useEffect(() => {
    const update = () => {
      setShortLandscape(window.innerWidth >= 560 && window.innerHeight <= 540);
    };
    update();
    window.addEventListener("resize", update, { passive: true });
    return () => window.removeEventListener("resize", update);
  }, []);

  return shortLandscape;
}
