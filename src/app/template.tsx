"use client";

import { motion } from "framer-motion";
import { EDITORIAL_EASE } from "@/components/ui/MotionPrimitives";
import { useSafeReducedMotion } from "@/lib/useMediaCapabilities";

/**
 * Root route opacity settle without CSS transform/will-change-transform,
 * keeping fixed viewport navigation and drawers properly pinned.
 */
export default function Template({
  children,
}: {
  children: React.ReactNode;
}) {
  const prefersReducedMotion = useSafeReducedMotion();

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0.9 }}
      animate={{ opacity: 1 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.45, ease: EDITORIAL_EASE }}
    >
      {children}
    </motion.div>
  );
}
