import { ManagerCrest } from "@/components/shared/manager-crest";
import type { RadarStats } from "@/components/shared/radar-chart";

export interface SquadComparisonSeries {
  name: string;
  stats: RadarStats;
  color: string;
  crestId?: string;
}

export interface SquadComparisonChartProps {
  series: SquadComparisonSeries[];
}

const CATEGORIES: {
  key: keyof RadarStats;
  code: string;
  label: string;
}[] = [
  { key: "bat", code: "BAT", label: "Batting" },
  { key: "pow", code: "POW", label: "Power" },
  { key: "bowl", code: "BOWL", label: "Bowling" },
  { key: "field", code: "FIELD", label: "Fielding" },
];

/** Consistent manager identity colours for 2-player comparison */
const CHART_IDENTITY_COLORS = ["#D4AA45", "#65A9C8", "#4EA87E", "#D6687C"];

export function SquadComparisonChart({ series }: SquadComparisonChartProps) {
  if (series.length === 0) return null;

  const coloredSeries = series.map((s, idx) => ({
    ...s,
    chartColor: CHART_IDENTITY_COLORS[idx] || s.color,
  }));

  return (
    <div className="w-full space-y-4">
      {/* Manager Identification Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-surface-raised/60 px-3 py-2">
        {coloredSeries.map((mgr) => (
          <div key={mgr.name} className="flex items-center gap-2 min-w-0">
            <span
              className="h-3 w-3 rounded-sm shrink-0 shadow-2xs"
              style={{ backgroundColor: mgr.chartColor }}
              aria-hidden="true"
            />
            <ManagerCrest crestId={mgr.crestId} size="xs" />
            <span className="font-display text-xs font-bold text-text truncate max-w-[130px]">
              {mgr.name}
            </span>
          </div>
        ))}
      </div>

      {/* Grouped Horizontal Category Bars (0–100 shared scale) */}
      <div className="space-y-3.5">
        {CATEGORIES.map((cat) => {
          const values = coloredSeries.map((mgr) => ({
            mgr,
            value: Math.max(0, Math.min(100, Math.round(mgr.stats[cat.key]))),
          }));

          const maxVal = Math.max(...values.map((v) => v.value));
          const leaders = values.filter((v) => v.value === maxVal);
          const isTied = leaders.length !== 1;
          const leader = !isTied ? leaders[0] : null;

          return (
            <div
              key={cat.key}
              className="rounded-xl border border-border/50 bg-surface/60 p-2.5 space-y-2"
            >
              {/* Category Title & Leader / Tied Indicator */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-xs font-black uppercase tracking-wider text-text">
                    {cat.code}
                  </span>
                  <span className="text-[11px] font-medium text-text-muted">
                    {cat.label}
                  </span>
                </div>

                {isTied ? (
                  <span className="rounded-full border border-border bg-surface-raised px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Tied
                  </span>
                ) : leader ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-surface-raised px-2 py-0.5 text-[10px] font-bold text-text truncate max-w-[140px]"
                    title={`${leader.mgr.name} leads ${cat.label}`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: leader.mgr.chartColor }}
                    />
                    <span className="truncate">{leader.mgr.name} leads</span>
                  </span>
                ) : null}
              </div>

              {/* Comparable Horizontal Bars on Shared 0–100 Scale */}
              <div className="space-y-1.5">
                {values.map(({ mgr, value }) => (
                  <div key={mgr.name} className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-text-muted truncate max-w-[160px]">
                        {mgr.name}
                      </span>
                      <span className="font-mono font-black text-text tabular-nums shrink-0">
                        {value}
                      </span>
                    </div>
                    <div
                      className="h-2.5 w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.08]"
                      role="progressbar"
                      aria-valuenow={value}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${mgr.name} ${cat.label}: ${value} out of 100`}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{
                          width: `${value}%`,
                          backgroundColor: mgr.chartColor,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
