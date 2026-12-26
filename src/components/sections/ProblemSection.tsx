"use client";

import { useTijrivaStore } from "@/store/useTijrivaStore";
import { MaskedReveal, ScrollFade } from "@/components/ui/MotionPrimitives";

const PROBLEMS = [
  {
    num: "01",
    title_en: "High sales hide thin-margin best-sellers",
    title_ar: "المبيعات المرتفعة تخفي ضعف هامش بعض الأصناف",
    desc_en:
      "A top-selling dessert like Honey cake can sit at 9% margin once ingredients and packaging are counted, while Iced latte drives 38%.",
    desc_ar:
      "صنف شائع مثل كيكة العسل قد يحقق هامش 9% فقط بعد احتساب المكونات والتغليف، مقابل 38% للآيس لاتيه.",
  },
  {
    num: "02",
    title_en: "Supplier increases surface weeks too late",
    title_ar: "ارتفاع أسعار الموردين يُكتشف متأخراً",
    desc_en:
      "An 18% month-over-month milk cost jump or evening discount creep erodes SAR 5,100/month before traditional accounting closes.",
    desc_ar:
      "ارتفاع تكلفة الحليب 18% شهرياً أو تضخم خصومات المساء قد يكلفك 5,100 ريال شهرياً قبل إغلاق الحسابات.",
  },
  {
    num: "03",
    title_en: "Ramadan & Eid shifts planned by memory",
    title_ar: "مواسم رمضان والعيد تُدار بالتخمين",
    desc_en:
      "Demand shifts sharply between Iftar and Suhoor. Without 30, 14, and 7-day procurement milestones, cafés over-stock or run out.",
    desc_ar:
      "يتغير الطلب بحدة بين الإفطار والسحور؛ وبدون تذكيرات 30 و14 و7 أيام تتكرر أخطاء المخزون والمناوبات.",
  },
] as const;

export function ProblemSection() {
  const lang = useTijrivaStore((s) => s.lang);
  const ar = lang === "ar";

  return (
    <section
      id="philosophy"
      className="scroll-mt-24 bg-[#172554] text-white py-14 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-10 xl:px-12"
    >
      <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Sticky Asymmetric Problem Statement */}
        <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#CAD3EA]">
            {ar ? "لماذا تيجريفا" : "THE PROBLEM"}
          </p>
          <MaskedReveal>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.025em] leading-[1.12] text-white text-balance">
              {ar
                ? "رؤية مبيعات اليوم لا تكفي عندما تضيع التكاليف بين الأنظمة."
                : "Daily POS totals miss true profit when invoices, payroll, and waste live separately."}
            </h2>
          </MaskedReveal>
          <ScrollFade delay={0.1}>
            <p className="text-sm sm:text-base text-[#CAD3EA] leading-relaxed">
              {ar
                ? "المقاهي ومتاجر التجزئة في السعودية تتابع المبيعات يومياً، لكن احتساب صافي الربح يتطلب جمع نقاط البيع وفواتير الموردين والرواتب في تقرير واحد."
                : "Saudi cafés and small retailers see daily sales in their POS, while supplier bills, salaries, and stock sit in separate sheets—making busy months still lose money."}
            </p>
          </ScrollFade>
        </div>

        {/* Right Clean Ruled List with Circled Indices */}
        <div className="lg:col-span-7 divide-y divide-white/15 border-y border-white/15">
          {PROBLEMS.map((item, idx) => (
            <ScrollFade
              key={item.num}
              delay={idx * 0.08}
              className="py-6 first:pt-5 last:pb-5 grid sm:grid-cols-12 gap-4 items-start"
            >
              <span className="sm:col-span-2">
                <span className="inline-flex items-center justify-center h-6 px-3 rounded-full border border-white/25 font-num text-xs font-semibold text-[#CAD3EA]">
                  {item.num}
                </span>
              </span>
              <div className="sm:col-span-10 space-y-1.5">
                <h3 className="text-base sm:text-lg font-bold text-white">
                  {ar ? item.title_ar : item.title_en}
                </h3>
                <p className="text-sm text-[#CAD3EA] leading-relaxed">
                  {ar ? item.desc_ar : item.desc_en}
                </p>
              </div>
            </ScrollFade>
          ))}
        </div>
      </div>
    </section>
  );
}
