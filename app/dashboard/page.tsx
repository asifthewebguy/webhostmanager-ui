export default function DashboardPage() {
  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-100">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">Server overview — metrics coming in Phase 3</p>
      </div>

      {/* Placeholder metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: "Domains",      value: "—", color: "blue"   },
          { label: "SSL Certs",    value: "—", color: "green"  },
          { label: "WordPress",    value: "—", color: "purple" },
          { label: "Email Accounts", value: "—", color: "amber" },
        ].map(card => (
          <div key={card.label}
            className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] p-5">
            <p className="text-xs font-medium text-slate-500 mb-2">{card.label}</p>
            <p className="text-3xl font-bold text-slate-200">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Server metrics placeholder */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[
          { label: "CPU Usage",  sub: "Live metrics in Phase 3" },
          { label: "RAM Usage",  sub: "Live metrics in Phase 3" },
          { label: "Disk Usage", sub: "Live metrics in Phase 3" },
        ].map(item => (
          <div key={item.label}
            className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] p-5">
            <p className="text-sm font-medium text-slate-300 mb-1">{item.label}</p>
            <p className="text-xs text-slate-600">{item.sub}</p>
            <div className="mt-4 h-2 rounded-full bg-[#2a2d3e]">
              <div className="h-2 rounded-full bg-blue-500/30 w-2/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
