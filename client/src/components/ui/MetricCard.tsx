import React from "react";

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  trend?: string;
  trendType?: "positive" | "negative" | "neutral";
  tooltip?: string;
}

export function MetricCard({
  title,
  value,
  subtitle,
  icon,
  trend,
  trendType = "neutral",
  tooltip,
}: MetricCardProps) {
  return (
    <div
      className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between"
      title={tooltip}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          {title}
        </span>
        {icon && (
          <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-indigo-600">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3">
        <div className="text-2xl font-bold tracking-tight text-slate-900">
          {value}
        </div>
        {(subtitle || trend) && (
          <div className="mt-1 flex items-center gap-2 text-xs">
            {trend && (
              <span
                className={`font-medium ${
                  trendType === "positive"
                    ? "text-emerald-600"
                    : trendType === "negative"
                    ? "text-rose-600"
                    : "text-slate-500"
                }`}
              >
                {trend}
              </span>
            )}
            {subtitle && <span className="text-slate-500">{subtitle}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
