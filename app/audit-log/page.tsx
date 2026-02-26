"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { getStoredUser } from "@/lib/auth";

/* ─── Types ─────────────────────────────────────────────────────────────── */

interface AuditEntry {
  id: string;
  username: string;
  role: string;
  action: string;
  resource_type: string;
  resource_id: string;
  details: Record<string, unknown> | null;
  ip_address: string;
  user_agent: string;
  created_at: string;
}

/* ─── Helpers ────────────────────────────────────────────────────────────── */

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const ROLE_BADGE: Record<string, string> = {
  super_admin: "bg-red-500/10 text-red-400 border-red-500/20",
  admin:       "bg-amber-500/10 text-amber-400 border-amber-500/20",
  developer:   "bg-blue-500/10 text-blue-400 border-blue-500/20",
  viewer:      "bg-slate-500/10 text-slate-400 border-slate-500/20",
};

/* ─── Main Page ──────────────────────────────────────────────────────────── */

export default function AuditLogPage() {
  const router = useRouter();
  const user = getStoredUser();

  const [entries, setEntries]     = useState<AuditEntry[]>([]);
  const [loading, setLoading]     = useState(true);
  const [limit, setLimit]         = useState(100);
  const [search, setSearch]       = useState("");
  const [expanded, setExpanded]   = useState<string | null>(null);

  // Redirect if not admin
  useEffect(() => {
    if (user && user.role !== "super_admin" && user.role !== "admin") {
      router.replace("/dashboard");
    }
  }, [user, router]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ success: boolean; data: AuditEntry[] }>(`/audit-log?limit=${limit}`);
      setEntries(res.data.data ?? []);
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [limit]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (!search.trim()) return entries;
    const q = search.toLowerCase();
    return entries.filter(e =>
      e.action.toLowerCase().includes(q) ||
      e.username.toLowerCase().includes(q) ||
      e.resource_type.toLowerCase().includes(q) ||
      e.ip_address.toLowerCase().includes(q)
    );
  }, [entries, search]);

  const toggleExpand = (id: string) => {
    setExpanded(prev => prev === id ? null : id);
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Audit Log</h1>
          <p className="text-sm text-slate-500 mt-1">{entries.length} entries loaded</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-xs text-slate-500">Show</label>
          <select
            value={limit}
            onChange={e => setLimit(Number(e.target.value))}
            className="bg-[#1e2130] border border-[#2a2d3e] rounded-lg px-3 py-1.5 text-sm text-slate-300 focus:outline-none focus:border-blue-500/60"
          >
            <option value={50}>50</option>
            <option value={100}>100</option>
            <option value={200}>200</option>
          </select>
        </div>
      </div>

      {/* Search */}
      <div className="mb-5">
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Filter by action, user, resource, or IP…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-[#1e2130] border border-[#2a2d3e] rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-300 placeholder-slate-600 focus:outline-none focus:border-blue-500/60 transition-colors"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-slate-600 text-sm">
            <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            Loading…
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <svg className="w-10 h-10 text-slate-700 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <p className="text-sm text-slate-600">No audit log entries</p>
          </div>
        ) : (
          <>
            {/* Table header */}
            <div className="grid grid-cols-[140px_130px_90px_1fr_160px_100px] gap-0 border-b border-[#2a2d3e] px-5 py-3">
              {["Time", "User", "Role", "Action", "Resource", "IP"].map(h => (
                <span key={h} className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">{h}</span>
              ))}
            </div>

            {/* Rows */}
            <ul className="divide-y divide-[#2a2d3e]">
              {filtered.map(entry => {
                const isOpen = expanded === entry.id;
                const hasDetails = entry.details && Object.keys(entry.details).length > 0;
                return (
                  <li key={entry.id}>
                    <button
                      className="w-full text-left"
                      onClick={() => hasDetails && toggleExpand(entry.id)}
                    >
                      <div className={`grid grid-cols-[140px_130px_90px_1fr_160px_100px] gap-0 px-5 py-3 transition-colors ${
                        hasDetails ? "hover:bg-[#252840] cursor-pointer" : "cursor-default"
                      }`}>
                        {/* Time */}
                        <div>
                          <p className="text-xs text-slate-400">{relativeTime(entry.created_at)}</p>
                          <p className="text-[10px] text-slate-600 mt-0.5">
                            {new Date(entry.created_at).toLocaleString()}
                          </p>
                        </div>

                        {/* User */}
                        <div className="flex items-center">
                          <span className="text-sm text-slate-300 truncate">{entry.username || "—"}</span>
                        </div>

                        {/* Role */}
                        <div className="flex items-center">
                          {entry.role ? (
                            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${ROLE_BADGE[entry.role] ?? ROLE_BADGE.viewer}`}>
                              {entry.role.replace("_", " ")}
                            </span>
                          ) : <span className="text-slate-600 text-xs">—</span>}
                        </div>

                        {/* Action */}
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-slate-300 truncate">{entry.action}</span>
                          {hasDetails && (
                            <svg className={`w-3 h-3 flex-shrink-0 text-slate-600 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                            </svg>
                          )}
                        </div>

                        {/* Resource */}
                        <div className="flex items-center">
                          {entry.resource_type ? (
                            <span className="text-xs text-slate-500 truncate">
                              {entry.resource_type}
                              {entry.resource_id ? ` #${entry.resource_id.slice(0, 8)}` : ""}
                            </span>
                          ) : <span className="text-slate-600 text-xs">—</span>}
                        </div>

                        {/* IP */}
                        <div className="flex items-center">
                          <span className="text-xs font-mono text-slate-500 truncate">{entry.ip_address || "—"}</span>
                        </div>
                      </div>
                    </button>

                    {/* Expanded details */}
                    {isOpen && entry.details && (
                      <div className="px-5 pb-4 bg-[#161824]">
                        <pre className="text-[11px] font-mono text-slate-400 bg-[#0f1117] rounded-lg p-4 overflow-x-auto border border-[#2a2d3e]">
                          {JSON.stringify(entry.details, null, 2)}
                        </pre>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
