interface MetricCardProps {
  label: string;
  percent: number;
  sub: string;
}

function colorScheme(pct: number) {
  if (pct >= 90) return { bar: "bg-red-500",   text: "text-red-400",   ring: "border-red-500/20"   };
  if (pct >= 70) return { bar: "bg-amber-500", text: "text-amber-400", ring: "border-amber-500/20" };
  return             { bar: "bg-blue-500",  text: "text-blue-400",  ring: "border-blue-500/20"  };
}

export default function MetricCard({ label, percent, sub }: MetricCardProps) {
  const c = colorScheme(percent);
  return (
    <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-medium text-slate-300">{label}</p>
        <span className={`text-sm font-bold tabular-nums ${c.text}`}>
          {percent.toFixed(1)}%
        </span>
      </div>
      <div className="h-2 rounded-full bg-[#2a2d3e] overflow-hidden">
        <div
          className={`h-2 rounded-full transition-all duration-700 ${c.bar}`}
          style={{ width: `${Math.min(Math.max(percent, 0), 100)}%` }}
        />
      </div>
      <p className="text-xs text-slate-600 mt-2">{sub}</p>
    </div>
  );
}
