"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useSafeReducedMotion } from "@/lib/useMediaCapabilities";

const LOGO_BARS = [
  { x: 18, y: 8, width: 38, fill: "#FFFFFF", delay: 0.05 },
  { x: 8, y: 21, width: 21, fill: "#CAD3EA", delay: 0.1 },
  { x: 33, y: 21, width: 23, fill: "#2AB8AC", delay: 0.14 },
  { x: 8, y: 34, width: 25, fill: "#0F9D91", delay: 0.18 },
  { x: 37, y: 34, width: 15, fill: "#CAD3EA", delay: 0.22 },
  { x: 8, y: 47, width: 21, fill: "#FFFFFF", delay: 0.26 },
] as const;

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EASE_IN_OUT: [number, number, number, number] = [0.76, 0, 0.24, 1];

/**
 * Geometric opening terrain in Tijriva brand colors:
 * Dismisses automatically on reduced motion, tap, click, wheel, or key press,
 * and drops pointer blocking as soon as exit begins.
 */
export function OpeningReveal() {
  const prefersReducedMotion = useSafeReducedMotion();

  const [visible, setVisible] = useState(true);
  const [progress, setProgress] = useState(0);
  const [wordPhase, setWordPhase] = useState<"ar" | "en">("ar");
  const [collapsing, setCollapsing] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion) {
      setVisible(false);
      return;
    }

    const start = performance.now();
    const duration = 1350;
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      setProgress(eased);

      if (t >= 0.42) {
        setWordPhase("en");
      }

      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);

    const collapseTimer = window.setTimeout(() => {
      setCollapsing(true);
    }, 1420);

    const hideTimer = window.setTimeout(() => {
      setVisible(false);
    }, 1820);

    const dismissEarly = () => {
      setCollapsing(true);
      setVisible(false);
    };

    window.addEventListener("wheel", dismissEarly, { passive: true, once: true });
    window.addEventListener("touchmove", dismissEarly, { passive: true, once: true });
    window.addEventListener("keydown", dismissEarly, { once: true });

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(collapseTimer);
      clearTimeout(hideTimer);
      window.removeEventListener("wheel", dismissEarly);
      window.removeEventListener("touchmove", dismissEarly);
      window.removeEventListener("keydown", dismissEarly);
    };
  }, [prefersReducedMotion]);

  const ridgeClip = `polygon(
    0% ${Math.round((1 - progress * 1.04) * 100)}%,
    25% ${Math.round((1 - Math.min(1, progress * 1.15)) * 100)}%,
    58% ${Math.round((1 - Math.min(1, progress * 0.94)) * 100)}%,
    78% ${Math.round((1 - Math.min(1, progress * 1.12)) * 100)}%,
    100% ${Math.round((1 - Math.min(1, progress * 1.02)) * 100)}%,
    100% 100%,
    0% 100%
  )`;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="tijriva-monument-preloader"
          aria-hidden="true"
          onClick={() => setVisible(false)}
          onTouchStart={() => setVisible(false)}
          initial={{ opacity: 1 }}
          exit={{
            y: "-100%",
            transition: { duration: 0.45, ease: EASE_IN_OUT },
          }}
          className={`fixed inset-0 z-50 bg-[#172554] text-[#F6F7FB] overflow-hidden select-none ${
            collapsing ? "pointer-events-none" : "cursor-pointer"
          }`}
        >
          <div
            style={{ clipPath: ridgeClip }}
            className="absolute inset-0 bg-[#5B3CC5] transition-[clip-path] duration-75 ease-linear"
          >
            <svg
              viewBox="0 0 1440 900"
              preserveAspectRatio="none"
              className="w-full h-full opacity-35"
            >
              {[180, 360, 540, 720, 900, 1080, 1260].map((x, i) => (
                <line
                  key={`v-${x}`}
                  x1={x}
                  y1={900}
                  x2={720 + (x - 720) * 0.42}
                  y2={0}
                  stroke="#CAD3EA"
                  strokeWidth={i === 3 ? 1.2 : 0.8}
                  strokeOpacity={0.55}
                />
              ))}
              {[140, 290, 460, 650, 810].map((y) => (
                <line
                  key={`h-${y}`}
                  x1={0}
                  y1={y}
                  x2={1440}
                  y2={y}
                  stroke="#CAD3EA"
                  strokeWidth={0.75}
                  strokeOpacity={0.4}
                />
              ))}
            </svg>
          </div>

          <div className="relative z-10 h-full w-full flex items-center justify-center px-6">
            <motion.div
              animate={{
                clipPath: collapsing
                  ? "inset(50% 0% 50% 0%)"
                  : "inset(0% 0% 0% 0%)",
                opacity: collapsing ? 0.25 : 1,
              }}
              transition={{ duration: 0.34, ease: EASE_IN_OUT }}
              className="flex flex-col items-center gap-4 text-center"
            >
              <svg
                width={64}
                height={64}
                viewBox="0 0 64 64"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-14 h-14 sm:w-16 sm:h-16"
              >
                {LOGO_BARS.map((bar, idx) => (
                  <motion.rect
                    key={idx}
                    x={bar.x}
                    y={bar.y}
                    width={bar.width}
                    height={9}
                    rx={4.5}
                    fill={bar.fill}
                    style={{
                      transformOrigin: `${bar.x}px ${bar.y + 4.5}px`,
                    }}
                    initial={{ scaleX: 0.1, opacity: 0 }}
                    animate={{ scaleX: 1, opacity: 1 }}
                    transition={{
                      duration: 0.34,
                      delay: bar.delay,
                      ease: EASE_OUT,
                    }}
                  />
                ))}
              </svg>

              <div className="py-2 min-h-[104px] sm:min-h-[124px] flex items-center justify-center overflow-hidden">
                <AnimatePresence mode="wait">
                  {wordPhase === "ar" ? (
                    <motion.div
                      key="monu-ar"
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -16, opacity: 0 }}
                      transition={{ duration: 0.28, ease: EASE_OUT }}
                      className="flex flex-col items-center"
                    >
                      <span className="text-5xl sm:text-7xl font-bold tracking-[-0.02em] text-white leading-[1.18]">
                        تيجريفا
                      </span>
                      <span
                        dir="rtl"
                        className="text-xs sm:text-sm font-semibold text-[#CAD3EA] mt-2"
                      >
                        الرياض · ذكاء ربحية المقاهي
                      </span>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="monu-en"
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -14, opacity: 0 }}
                      transition={{ duration: 0.28, ease: EASE_OUT }}
                      className="flex flex-col items-center"
                    >
                      <span className="text-5xl sm:text-7xl font-bold tracking-[-0.03em] text-white leading-none">
                        Tijriva
                      </span>
                      <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] text-[#CAD3EA] mt-2.5">
                        Riyadh · Profit Intelligence
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
