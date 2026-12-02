import React from "react";

export interface RadarStats {
  bat: number;
  pow: number;
  bowl: number;
  field: number;
}

export interface RadarMultiSeries {
  name: string;
  stats: RadarStats;
  color: string;
  crestId?: string | undefined;
  initials?: string | undefined;
}

interface RadarChartProps {
  stats?: RadarStats | undefined;
  compareStats?: RadarStats | null | undefined;
  multiSeries?: RadarMultiSeries[] | undefined;
  size?: number | undefined;
  className?: string | undefined;
  showLabels?: boolean | undefined;
  color?: string | undefined;
  compareColor?: string | undefined;
}

export function RadarChart({
  stats,
  compareStats,
  multiSeries,
  size = 240,
  className = "",
  showLabels = true,
  color = "var(--primary)",
  compareColor = "var(--accent-gold)",
}: RadarChartProps) {
  // Center is at (size/2, size/2)
  const center = size / 2;
  const radius = (size / 2) * 0.68; // Leave room for 12px+ labels

  // 4 axes:
  // Top: BAT (angle = -pi/2)
  // Right: POW (angle = 0)
  // Bottom: BOWL (angle = pi/2)
  // Left: FIELD (angle = pi)
  const axes = [
    { key: "bat" as const, label: "BAT", angle: -Math.PI / 2, labelX: 0, labelY: -14 },
    { key: "pow" as const, label: "POW", angle: 0, labelX: 18, labelY: 3 },
    { key: "bowl" as const, label: "BOWL", angle: Math.PI / 2, labelX: 0, labelY: 16 },
    { key: "field" as const, label: "FIELD", angle: Math.PI, labelX: -20, labelY: 3 },
  ];

  // Grid concentric rings at 25%, 50%, 75%, 100%
  const gridLevels = [0.25, 0.5, 0.75, 1.0];

  const getCoordinates = (value: number, angle: number) => {
    const clamped = Math.max(0, Math.min(100, value));
    const r = (clamped / 100) * radius;
    const x = center + r * Math.cos(angle);
    const y = center + r * Math.sin(angle);
    return { x, y };
  };

  const getPolygonPoints = (data: RadarStats) => {
    return axes
      .map((axis) => {
        const val = data[axis.key] ?? 50;
        const { x, y } = getCoordinates(val, axis.angle);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  };

  const primaryPoints = stats ? getPolygonPoints(stats) : null;
  const comparePoints = compareStats ? getPolygonPoints(compareStats) : null;

  return (
    <div className={`relative flex items-center justify-center select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="overflow-visible"
        aria-label="Tactical Squad Radar Comparison"
      >
        {/* Background Concentric Diamonds / Webs */}
        {gridLevels.map((lvl) => {
          const points = axes
            .map((axis) => {
              const { x, y } = getCoordinates(lvl * 100, axis.angle);
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(" ");
          return (
            <g key={lvl}>
              <polygon
                points={points}
                fill="none"
                stroke="var(--border)"
                strokeWidth={lvl === 1 ? "1.5" : "0.75"}
                strokeDasharray={lvl === 1 ? undefined : "3 3"}
                opacity={lvl === 1 ? "0.8" : "0.5"}
              />
              {/* Concentric level marker along top axis */}
              <text
                x={center + 4}
                y={center - lvl * radius + 3}
                className="font-sans text-xs font-bold fill-[var(--text-muted)] opacity-60 select-none tabular-nums"
              >
                {lvl * 100}
              </text>
            </g>
          );
        })}

        {/* Axis Cross Lines */}
        {axes.map((axis) => {
          const { x, y } = getCoordinates(100, axis.angle);
          return (
            <line
              key={axis.label}
              x1={center}
              y1={center}
              x2={x}
              y2={y}
              stroke="var(--border)"
              strokeWidth="1"
              opacity="0.6"
            />
          );
        })}

        {/* Multi-Series Overlays (for all managers) */}
        {multiSeries &&
          multiSeries.map((s) => {
            const points = getPolygonPoints(s.stats);
            return (
              <g key={s.name}>
                <polygon
                  points={points}
                  fill={s.color}
                  fillOpacity="0.18"
                  stroke={s.color}
                  strokeWidth="2.5"
                />
                {axes.map((axis) => {
                  const val = s.stats[axis.key] ?? 50;
                  const { x, y } = getCoordinates(val, axis.angle);
                  return (
                    <circle
                      key={axis.key}
                      cx={x}
                      cy={y}
                      r="3.5"
                      fill={s.color}
                      stroke="var(--surface-raised)"
                      strokeWidth="1.5"
                    />
                  );
                })}
              </g>
            );
          })}

        {/* Comparison Polygon (if single comparison) */}
        {!multiSeries && comparePoints && (
          <polygon
            points={comparePoints}
            fill={compareColor}
            fillOpacity="0.25"
            stroke={compareColor}
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />
        )}

        {/* Primary Data Polygon (if single series) */}
        {!multiSeries && primaryPoints && (
          <>
            <polygon
              points={primaryPoints}
              fill={color}
              fillOpacity="0.32"
              stroke={color}
              strokeWidth="2.5"
            />
            {axes.map((axis) => {
              const val = (stats && stats[axis.key]) ?? 50;
              const { x, y } = getCoordinates(val, axis.angle);
              return (
                <circle
                  key={axis.key}
                  cx={x}
                  cy={y}
                  r="4"
                  fill={color}
                  stroke="var(--surface-raised)"
                  strokeWidth="1.5"
                />
              );
            })}
          </>
        )}

        {/* Axis Labels & Values (12px minimum) */}
        {showLabels &&
          axes.map((axis) => {
            const { x, y } = getCoordinates(100, axis.angle);
            return (
              <g key={axis.label} transform={`translate(${x + axis.labelX}, ${y + axis.labelY})`}>
                <text
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="font-display font-black text-xs uppercase tracking-wider fill-[var(--text)]"
                >
                  {axis.label}
                </text>
              </g>
            );
          })}
      </svg>
    </div>
  );
}
