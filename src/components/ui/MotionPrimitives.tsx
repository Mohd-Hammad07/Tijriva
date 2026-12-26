"use client";

import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import {
  AnimatePresence,
  motion,
  useInView,
  useScroll,
  useTransform,
} from "framer-motion";
import { useTijrivaStore } from "@/store/useTijrivaStore";
import {
  useCanHover,
  useSafeReducedMotion,
} from "@/lib/useMediaCapabilities";

export const EDITORIAL_EASE: [number, number, number, number] = [
  0.22, 1, 0.36, 1,
];

/**
 * Root Lenis damped smooth-scrolling limited cleanly to fine-pointer desktop devices.
 * Native touch momentum scrolling stays un-hijacked on mobile & touch tablets,
 * and modal/drawer state locks page scroll cleanly without losing scroll position.
 */
export function SmoothScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { modal, advisorDrawerOpen } = useTijrivaStore();
  const prefersReducedMotion = useSafeReducedMotion();
  const canHover = useCanHover();
  const lenisRef = useRef<Lenis | null>(null);
  const [gliding, setGliding] = useState(false);
  const glideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (prefersReducedMotion || !canHover) return;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });

    lenisRef.current = lenis;
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [prefersReducedMotion, canHover]);

  // Pause Lenis & lock root scroll cleanly when modal or Advisor drawer opens
  useEffect(() => {
    const isLocked = modal !== null || advisorDrawerOpen;
    const lenis = lenisRef.current;
    if (lenis) {
      if (isLocked) lenis.stop();
      else lenis.start();
    }

    if (typeof document === "undefined") return;
    if (isLocked) {
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
    } else {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    }

    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, [modal, advisorDrawerOpen]);

  // Intercept internal #anchor clicks with consistent sticky-navbar offset
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest(
        'a[href^="#"]'
      ) as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href === "#") return;
      const id = href.slice(1);
      const target = id === "top" ? 0 : document.getElementById(id);
      if (id !== "top" && !target) return;

      e.preventDefault();

      if (glideTimerRef.current) clearTimeout(glideTimerRef.current);
      if (!prefersReducedMotion && canHover) {
        setGliding(true);
        glideTimerRef.current = window.setTimeout(() => {
          setGliding(false);
        }, 360);
      }

      const offset = id === "top" ? 0 : -88;
      const lenis = lenisRef.current;
      if (lenis && !prefersReducedMotion && canHover) {
        lenis.scrollTo(id === "top" ? 0 : (target as HTMLElement), {
          offset,
          duration: 0.9,
        });
      } else if (id === "top") {
        window.scrollTo({
          top: 0,
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      } else if (target instanceof HTMLElement) {
        const y = target.getBoundingClientRect().top + window.scrollY + offset;
        window.scrollTo({
          top: Math.max(0, y),
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      }
    };

    document.addEventListener("click", onDocClick);
    return () => {
      document.removeEventListener("click", onDocClick);
      if (glideTimerRef.current) clearTimeout(glideTimerRef.current);
    };
  }, [prefersReducedMotion, canHover]);

  return (
    <>
      <AnimatePresence>
        {gliding && (
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
            className="fixed inset-0 z-30 pointer-events-none bg-[#0B0F1A]/[0.05]"
          />
        )}
      </AnimatePresence>
      {children}
    </>
  );
}

/**
 * Triggers once eagerly whenever an element approaches, enters, or has been passed in the viewport.
 * Ensures rapid touch swipes and direct anchor jumps never strand invisible sections.
 */
function useRevealOnce(ref: React.RefObject<HTMLDivElement | null>): boolean {
  const prefersReducedMotion = useSafeReducedMotion();
  const inView = useInView(ref, { once: true, amount: "some" });
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion || inView) {
      setRevealed(true);
    }
  }, [prefersReducedMotion, inView]);

  useEffect(() => {
    if (revealed) return;
    const check = () => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 140) {
        setRevealed(true);
      }
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check, { passive: true });
    const safetyTimer = window.setTimeout(check, 250);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
      clearTimeout(safetyTimer);
    };
  }, [ref, revealed]);

  return revealed;
}

/**
 * Masked text line entrance with vertical bleed padding so Arabic diacritics & Latin descenders never clip.
 */
export function MaskedReveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useSafeReducedMotion();
  const revealed = useRevealOnce(outerRef);
  const show = revealed || prefersReducedMotion;

  return (
    <div
      ref={outerRef}
      className={`overflow-hidden py-[0.14em] -my-[0.14em] ${className}`}
    >
      <motion.div
        initial={prefersReducedMotion ? false : { y: "85%", opacity: 0.35 }}
        animate={show ? { y: "0%", opacity: 1 } : { y: "85%", opacity: 0.35 }}
        transition={{
          duration: prefersReducedMotion ? 0 : 0.56,
          delay: prefersReducedMotion ? 0 : delay,
          ease: EDITORIAL_EASE,
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Subtle scroll arrival that starts visibly readable (never trapped at 0 opacity during fast touch flicks).
 */
export function ScrollFade({
  children,
  delay = 0,
  y = 16,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useSafeReducedMotion();
  const revealed = useRevealOnce(outerRef);
  const show = revealed || prefersReducedMotion;

  return (
    <motion.div
      ref={outerRef}
      initial={prefersReducedMotion ? false : { opacity: 0.2, y }}
      animate={show ? { opacity: 1, y: 0 } : { opacity: 0.2, y }}
      transition={{
        duration: prefersReducedMotion ? 0 : 0.48,
        delay: prefersReducedMotion ? 0 : delay,
        ease: EDITORIAL_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Scrubbed vertical image parallax restricted to non-touch desktop environments.
 */
export function ParallaxMedia({
  children,
  className = "",
  range = 6,
}: {
  children: React.ReactNode;
  className?: string;
  range?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useSafeReducedMotion();
  const canHover = useCanHover();
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });
  const y = useTransform(
    scrollYProgress,
    [0, 1],
    [`-${range}%`, `${range}%`]
  );
  const activeParallax = canHover && !prefersReducedMotion;

  return (
    <div ref={containerRef} className={`relative overflow-hidden ${className}`}>
      <motion.div
        style={activeParallax ? { y } : undefined}
        className={activeParallax ? "w-full h-[112%] -mt-[6%]" : "w-full h-full"}
      >
        {children}
      </motion.div>
    </div>
  );
}
