"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Globe, Menu, X } from "lucide-react";
import { COPY, NAV_ITEMS, t } from "@/lib/i18n";
import { useTijrivaStore } from "@/store/useTijrivaStore";
import { TijrivaLogoMark } from "@/components/ui/TijrivaLogoMark";
import { useCanHover } from "@/lib/useMediaCapabilities";

/**
 * Floating pill navigation with opaque mobile drawer, click-outside dismissal,
 * active section indication, and pointer-capability aware interactions.
 */
export function Navbar() {
  const { lang, toggleLang, setModal } = useTijrivaStore();
  const ar = lang === "ar";
  const canHover = useCanHover();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("top");
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const sections = NAV_ITEMS.map((item) => item.id);
    const onScroll = () => {
      setScrolled((window.scrollY || 0) > 48);
      let current = "top";
      for (const id of sections) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 180) {
          current = id;
        }
      }
      setActiveSection(current);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header className="fixed top-3 sm:top-4 inset-x-0 z-40 px-4 sm:px-6 lg:px-10 xl:px-12 pointer-events-none">
      {/* Click-away dimmed scrim behind mobile drawer */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden fixed inset-0 bg-[#0B0F1A]/35 backdrop-blur-[2px] pointer-events-auto"
        />
      )}

      <div className="relative z-10 max-w-7xl mx-auto pointer-events-auto">
        <div
          className={`h-14 rounded-full backdrop-blur-md ps-4 sm:ps-5 pe-2 flex items-center justify-between gap-3 sm:gap-4 transition-all duration-300 ${
            scrolled || mobileMenuOpen
              ? "bg-white border border-[#172554]/15 shadow-[0_8px_30px_rgba(23,37,84,0.12)]"
              : "bg-white/95 border border-[#172554]/10 shadow-[0_4px_20px_rgba(15,23,42,0.14)]"
          }`}
        >
          {/* Brand Wordmark Lockup */}
          <a
            href="#top"
            onClick={() => setMobileMenuOpen(false)}
            className="group inline-flex items-center gap-2.5 cursor-pointer shrink-0 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] rounded-full pe-1"
          >
            <TijrivaLogoMark size={24} />
            <span className="font-bold tracking-[-0.01em] text-[15px] text-[#172554]">
              {t(lang, COPY.brand.en, COPY.brand.ar)}
            </span>
          </a>

          {/* Centered Nav Links on Desktop (lg+) */}
          <nav
            aria-label={ar ? "التنقل الرئيسي" : "Primary navigation"}
            className="hidden lg:flex items-center gap-5 xl:gap-7 text-[13px] font-medium text-[#172554]/75"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className={`py-2 px-1 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] rounded-md ${
                    isActive
                      ? "text-[#5B3CC5] font-semibold"
                      : canHover
                        ? "hover:text-[#172554]"
                        : ""
                  }`}
                >
                  {ar ? item.ar : item.en}
                </a>
              );
            })}
          </nav>

          {/* Language Toggle, Primary CTA & Mobile Drawer Trigger (>=44px tap targets) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={ar ? "Switch to English" : "التبديل إلى العربية"}
              className={`cursor-pointer min-h-[44px] h-10 px-3 rounded-full text-[13px] font-semibold text-[#172554]/85 active:bg-[#172554]/10 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] ${
                canHover ? "hover:text-[#172554] hover:bg-[#172554]/5" : ""
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-[#5B3CC5] shrink-0" />
              <span>{ar ? "EN" : "العربية"}</span>
            </button>

            <span
              aria-hidden="true"
              className="hidden sm:block h-4 w-px bg-[#172554]/15"
            />

            <a
              href="#workspace"
              className={`cursor-pointer hidden sm:inline-flex min-h-[44px] h-10 px-4 sm:px-5 rounded-full bg-[#172554] active:scale-[0.985] text-white text-[13px] font-semibold items-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] ${
                canHover ? "hover:bg-[#5B3CC5]" : ""
              }`}
            >
              <span>{ar ? "افتح مساحة العمل" : "Open workspace"}</span>
              <ArrowUpRight className="w-3.5 h-3.5 rtl:-scale-x-100 shrink-0" />
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden cursor-pointer h-11 w-11 min-w-[44px] min-h-[44px] rounded-full border border-[#172554]/15 bg-white active:bg-[#F6F7FB] text-[#172554] inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5]"
              aria-label={ar ? "القائمة" : "Toggle menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Crisp Opaque Mobile & Tablet Menu Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label={ar ? "قائمة الجوال" : "Mobile menu"}
            className="lg:hidden mt-2.5 rounded-2xl bg-white border border-[#D9DCEB] shadow-[0_20px_50px_rgba(23,37,84,0.22)] px-4 py-3 space-y-1 text-sm font-medium text-[#172554]"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`min-h-[44px] px-3 rounded-xl flex items-center justify-between transition-colors ${
                    isActive
                      ? "bg-[#5B3CC5]/10 text-[#5B3CC5] font-semibold"
                      : "hover:bg-[#F6F7FB] active:bg-[#EEF0F8] text-[#172554]"
                  }`}
                >
                  <span>{ar ? item.ar : item.en}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-55 rtl:-scale-x-100" />
                </a>
              );
            })}
            <div className="pt-3 mt-2 border-t border-[#E8EAF2] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <a
                href="#workspace"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 min-h-[44px] px-4 rounded-full bg-[#172554] active:bg-[#5B3CC5] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <span>{ar ? "افتح مساحة العمل" : "Open workspace"}</span>
                <ArrowUpRight className="w-3.5 h-3.5 rtl:-scale-x-100" />
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setModal("upload");
                }}
                className="cursor-pointer min-h-[44px] px-4 rounded-full border border-[#172554]/20 bg-[#F6F7FB] active:bg-[#E8EAF2] text-xs font-semibold text-[#172554]"
              >
                {ar ? "رفع POS / XLSX" : "Upload POS / XLSX"}
              </button>
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
