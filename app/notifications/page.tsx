"use client";

import { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";

interface Notification {
  id: string;
  title: string;
  message: string;
  severity: string;
  event_type: string;
  resource_type: string;
  resource_id: string;
  read_at: string | null;
  created_at: string;
}

const SEVERITY_STYLES: Record<string, { dot: string; badge: string; label: string }> = {
  critical: { dot: "bg-red-500",   badge: "bg-red-500/10 text-red-400 border-red-500/20",   label: "Critical" },
  warning:  { dot: "bg-amber-500", badge: "bg-amber-500/10 text-amber-400 border-amber-500/20", label: "Warning" },
  info:     { dot: "bg-blue-500",  badge: "bg-blue-500/10 text-blue-400 border-blue-500/20",  label: "Info" },
};

type Filter = "all" | "unread" | "critical" | "warning" | "info";

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ success: boolean; data: Notification[] }>("/notifications");
      setNotifications(res.data.data ?? []);
    } catch {
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const markRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications(prev =>
        prev.map(n => n.id === id ? { ...n, read_at: new Date().toISOString() } : n)
      );
    } catch { /* ignore */ }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await api.patch("/notifications/read-all");
      const now = new Date().toISOString();
      setNotifications(prev => prev.map(n => ({ ...n, read_at: n.read_at ?? now })));
    } catch { /* ignore */ }
    setMarkingAll(false);
  };

  const unreadCount = notifications.filter(n => !n.read_at).length;

  const filtered = notifications.filter(n => {
    if (filter === "unread")   return !n.read_at;
    if (filter === "critical") return n.severity === "critical";
    if (filter === "warning")  return n.severity === "warning";
    if (filter === "info")     return n.severity === "info";
    return true;
  });

  const FILTERS: { key: Filter; label: string }[] = [
    { key: "all",      label: "All" },
    { key: "unread",   label: `Unread${unreadCount > 0 ? ` (${unreadCount})` : ""}` },
    { key: "critical", label: "Critical" },
    { key: "warning",  label: "Warning" },
    { key: "info",     label: "Info" },
  ];

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Notifications</h1>
          <p className="text-sm text-slate-500 mt-1">
            Last 90 days — {notifications.length} total
          </p>
        </div>
        <button
          onClick={markAllRead}
          disabled={unreadCount === 0 || markingAll}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[#1e2130] border border-[#2a2d3e] text-slate-300 hover:text-slate-100 hover:border-slate-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          Mark all read
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 mb-6 bg-[#1e2130] p-1 rounded-xl border border-[#2a2d3e] w-fit">
        {FILTERS.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              filter === f.key
                ? "bg-blue-500/15 text-blue-400 border border-blue-500/20"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-slate-600 text-sm">
            <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            Loading…
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <svg className="w-10 h-10 text-slate-700 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
            </svg>
            <p className="text-sm text-slate-600">No notifications</p>
          </div>
        ) : (
          <ul className="divide-y divide-[#2a2d3e]">
            {filtered.map(n => {
              const style = SEVERITY_STYLES[n.severity] ?? SEVERITY_STYLES.info;
              const isUnread = !n.read_at;
              return (
                <li
                  key={n.id}
                  className={`flex items-start gap-4 px-5 py-4 transition-colors ${isUnread ? "bg-blue-500/3" : ""}`}
                >
                  {/* Severity dot */}
                  <div className="mt-1.5 flex-shrink-0">
                    <span className={`block w-2 h-2 rounded-full ${style.dot} ${isUnread ? "ring-2 ring-offset-1 ring-offset-[#1e2130] ring-current opacity-80" : "opacity-40"}`} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className={`text-sm font-medium ${isUnread ? "text-slate-100" : "text-slate-400"}`}>
                        {n.title}
                      </p>
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${style.badge}`}>
                        {style.label}
                      </span>
                      {n.event_type && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-500/10 text-slate-500 border border-slate-500/20">
                          {n.event_type}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{n.message}</p>
                    <p className="text-[10px] text-slate-600 mt-1">{relativeTime(n.created_at)}</p>
                  </div>

                  {/* Action */}
                  {isUnread && (
                    <button
                      onClick={() => markRead(n.id)}
                      className="flex-shrink-0 text-xs text-blue-400 hover:text-blue-300 font-medium transition-colors mt-0.5"
                    >
                      Mark read
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
