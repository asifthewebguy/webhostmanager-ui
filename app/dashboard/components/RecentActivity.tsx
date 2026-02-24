interface AuditEntry {
  id: string;
  username: string;
  role: string;
  action: string;
  ip_address: string;
  created_at: string;
}

function formatAction(action: string) {
  // "auth.login.success" → "auth › login › success"
  return action.replace(/\./g, " › ");
}

export default function RecentActivity({ entries }: { entries: AuditEntry[] }) {
  if (entries.length === 0) return null;

  return (
    <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden">
      <div className="px-5 py-4 border-b border-[#2a2d3e]">
        <h2 className="text-sm font-semibold text-slate-300">Recent Activity</h2>
      </div>
      <div className="divide-y divide-[#2a2d3e]">
        {entries.map(e => (
          <div key={e.id} className="px-5 py-3 flex items-center justify-between hover:bg-[#252840] transition-colors">
            <div className="min-w-0">
              <p className="text-sm text-slate-300 truncate">{formatAction(e.action)}</p>
              <p className="text-xs text-slate-600">
                {e.username || "—"}
                {e.ip_address ? ` · ${e.ip_address}` : ""}
              </p>
            </div>
            <time className="text-xs text-slate-600 ml-4 flex-shrink-0">
              {new Date(e.created_at).toLocaleString()}
            </time>
          </div>
        ))}
      </div>
    </div>
  );
}
