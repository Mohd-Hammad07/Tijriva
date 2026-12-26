"use client";

import { useEffect, useMemo } from "react";
import { MotionConfig } from "framer-motion";
import { computeMetrics } from "@/lib/metrics";
import { useTijrivaStore } from "@/store/useTijrivaStore";
import { Navbar } from "@/components/layout/Navbar";
import { OpeningReveal } from "@/components/ui/OpeningReveal";
import { SmoothScrollProvider } from "@/components/ui/MotionPrimitives";
import { Hero } from "@/components/sections/Hero";
import { HowItWorksSection } from "@/components/sections/HowItWorksSection";
import { ProblemSection } from "@/components/sections/ProblemSection";
import { ModulesGrid } from "@/components/sections/ModulesGrid";
import { CapabilitiesSection } from "@/components/sections/CapabilitiesSection";
import { PricingFooter } from "@/components/sections/PricingFooter";
import { LiveWorkspace } from "@/components/workspace/LiveWorkspace";
import { CsvUploadModal } from "@/components/workspace/CsvUploadModal";
import { AiAdvisorDrawer } from "@/components/workspace/AiAdvisorDrawer";
import {
  FloatingChrome,
  WorkspaceModals,
} from "@/components/workspace/WorkspaceModals";

export default function HomePage() {
  const {
    lang,
    rows,
    isSample,
    sourceName,
    activeSheetName,
    dismissedAlerts,
    initAuthSession,
  } = useTijrivaStore();
  const ar = lang === "ar";

  useEffect(() => {
    void initAuthSession();
  }, [initAuthSession]);

  useEffect(() => {
    document.documentElement.dir = ar ? "rtl" : "ltr";
    document.documentElement.lang = lang;
  }, [ar, lang]);

  const metrics = useMemo(
    () => computeMetrics(rows, isSample, sourceName, activeSheetName),
    [rows, isSample, sourceName, activeSheetName]
  );

  const activeAlertsCount = useMemo(
    () => metrics.alerts.filter((a) => !dismissedAlerts[a.id]).length,
    [metrics.alerts, dismissedAlerts]
  );

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScrollProvider>
        <div
          id="top"
          dir={ar ? "rtl" : "ltr"}
          className="min-h-screen overflow-x-clip bg-[#F6F7FB] text-[#172554]"
        >
          <OpeningReveal />
          <Navbar />
          <main>
            <Hero />
            <HowItWorksSection />
            <ProblemSection />
            <ModulesGrid
              metrics={metrics}
              activeAlertsCount={activeAlertsCount}
            />
            <LiveWorkspace
              metrics={metrics}
              activeAlertsCount={activeAlertsCount}
            />
            <CapabilitiesSection metrics={metrics} />
            <PricingFooter />
          </main>

          <CsvUploadModal />
          <WorkspaceModals />
          <AiAdvisorDrawer metrics={metrics} />
          <FloatingChrome />
        </div>
      </SmoothScrollProvider>
    </MotionConfig>
  );
}
