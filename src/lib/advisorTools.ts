import { buildAgentChartSpec } from "@/agent/tools";
import type { AdvisorChartSpec, ComputedMetrics, Lang } from "@/types/tijriva";

export type ChartPreset =
  | "monthly_revenue_profit"
  | "product_margins"
  | "product_revenue_cost"
  | "seasonal_demand";

export function buildChartFromPreset(
  preset: ChartPreset,
  metrics: ComputedMetrics,
  lang: Lang
): AdvisorChartSpec {
  const mappedPreset =
    preset === "product_margins" || preset === "product_revenue_cost"
      ? preset
      : "monthly_sales_gross_profit";

  const built = buildAgentChartSpec(mappedPreset, metrics.insights, lang);
  if (built) return built;

  return {
    type: "bar",
    title: lang === "ar" ? "الأداء الشهري" : "Monthly Performance",
    xKey: "month",
    unit: "SAR",
    series: [{ key: "revenue", label: "Sales", color: "#5B3CC5", kind: "bar" }],
    data: [],
  };
}
