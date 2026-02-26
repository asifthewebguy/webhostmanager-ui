"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { isLoggedIn } from "@/lib/auth";
import api from "@/lib/api";

interface AppNotification {
  id: string;
  title: string;
  message: string;
  severity: string;
  event_type: string;
  read_at: string | null;
  created_at: string;
}

const SEVERITY_DOT: Record<string, string> = {
  critical: "bg-red-500",
  warning:  "bg-amber-500",
  info:     "bg-blue-500",
};

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

type NavItem = {
  href: string;
  label: string;
  icon: string;
  roles?: string[];
};

const NAV: NavItem[] = [
  { href: "/dashboard",      label: "Dashboard",     icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" },
  { href: "/domains",        label: "Domains",       icon: "M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" },
  { href: "/ssl",            label: "SSL",           icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" },
  { href: "/wordpress",      label: "WordPress",     icon: "M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064" },
  { href: "/email",          label: "Email",         icon: "M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" },
  { href: "/dns",            label: "DNS",           icon: "M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" },
  { href: "/notifications",  label: "Notifications", icon: "M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" },
  { href: "/audit-log",      label: "Audit Log",     icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01", roles: ["super_admin", "admin"] },
  { href: "/settings",       label: "Settings",      icon: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z", roles: ["super_admin", "admin"] },
  { href: "/users",          label: "Users",         icon: "M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z", roles: ["super_admin"] },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading, signOut } = useAuth();

  // Notification bell state
  const [unreadCount, setUnreadCount]   = useState(0);
  const [drawerOpen, setDrawerOpen]     = useState(false);
  const [unread, setUnread]             = useState<AppNotification[]>([]);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await api.get<{ success: boolean; data: { count: number } }>("/notifications/unread-count");
      setUnreadCount(res.data.data?.count ?? 0);
    } catch { /* ignore */ }
  }, []);

  const fetchUnread = useCallback(async () => {
    setDrawerLoading(true);
    try {
      const res = await api.get<{ success: boolean; data: AppNotification[] }>("/notifications/unread");
      setUnread((res.data.data ?? []).slice(0, 10));
    } catch {
      setUnread([]);
    } finally {
      setDrawerLoading(false);
    }
  }, []);

  // Poll unread count every 30s
  useEffect(() => {
    if (isLoading || !isLoggedIn()) return;
    fetchUnreadCount();
    const id = setInterval(fetchUnreadCount, 30000);
    return () => clearInterval(id);
  }, [isLoading, fetchUnreadCount]);

  // Close drawer on outside click
  useEffect(() => {
    if (!drawerOpen) return;
    const handler = (e: MouseEvent) => {
      if (drawerRef.current && !drawerRef.current.contains(e.target as Node)) {
        setDrawerOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [drawerOpen]);

  const toggleDrawer = () => {
    if (!drawerOpen) fetchUnread();
    setDrawerOpen(prev => !prev);
  };

  const markRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setUnread(prev => prev.filter(n => n.id !== id));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch { /* ignore */ }
  };

  const markAllRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      setUnread([]);
      setUnreadCount(0);
    } catch { /* ignore */ }
  };

  useEffect(() => {
    if (!isLoading && !isLoggedIn()) {
      router.replace("/login");
    }
  }, [isLoading, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
        <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#0f1117]">
      {/* Sidebar */}
      <aside className="w-56 flex-shrink-0 bg-[#1a1d27] border-r border-[#2a2d3e] flex flex-col">
        {/* Logo + Bell */}
        <div className="flex items-center gap-2.5 px-5 py-5 border-b border-[#2a2d3e]">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </div>
          <span className="text-sm font-semibold text-slate-100 tracking-tight flex-1">WebHostManager</span>

          {/* Bell button */}
          <div className="relative" ref={drawerRef}>
            <button
              onClick={toggleDrawer}
              className="relative p-1 rounded-md text-slate-500 hover:text-slate-300 hover:bg-[#252840] transition-colors"
              title="Notifications"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
              </svg>
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-3.5 flex items-center justify-center rounded-full bg-red-500 text-white text-[9px] font-bold px-0.5 leading-none">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>

            {/* Dropdown drawer */}
            {drawerOpen && (
              <div className="absolute left-0 top-8 z-50 w-80 rounded-xl border border-[#2a2d3e] bg-[#1a1d27] shadow-2xl shadow-black/50 overflow-hidden">
                {/* Drawer header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-[#2a2d3e]">
                  <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllRead}
                      className="text-[11px] text-blue-400 hover:text-blue-300 font-medium transition-colors"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                {/* Notification list */}
                <div className="max-h-80 overflow-y-auto">
                  {drawerLoading ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-slate-600 text-xs">
                      <div className="w-3.5 h-3.5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      Loading…
                    </div>
                  ) : unread.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-600">
                      No unread notifications
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#2a2d3e]">
                      {unread.map(n => (
                        <li key={n.id} className="flex items-start gap-3 px-4 py-3 hover:bg-[#252840] transition-colors">
                          <span className={`mt-1.5 flex-shrink-0 block w-1.5 h-1.5 rounded-full ${SEVERITY_DOT[n.severity] ?? "bg-blue-500"}`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-slate-200 leading-snug truncate">{n.title}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-snug">{n.message}</p>
                            <p className="text-[10px] text-slate-600 mt-1">{relativeTime(n.created_at)}</p>
                          </div>
                          <button
                            onClick={() => markRead(n.id)}
                            className="flex-shrink-0 text-[10px] text-slate-600 hover:text-blue-400 transition-colors mt-0.5"
                            title="Mark as read"
                          >
                            ✕
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Drawer footer */}
                <div className="px-4 py-2.5 border-t border-[#2a2d3e] text-center">
                  <Link
                    href="/notifications"
                    onClick={() => setDrawerOpen(false)}
                    className="text-xs text-blue-400 hover:text-blue-300 font-medium transition-colors"
                  >
                    View all notifications →
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {NAV.filter(item => !item.roles || item.roles.includes(user?.role ?? "")).map(item => {
            const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
            const isNotif = item.href === "/notifications";
            return (
              <Link key={item.href} href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  active
                    ? "bg-blue-500/15 text-blue-400 border border-blue-500/20"
                    : "text-slate-500 hover:text-slate-300 hover:bg-[#252840]"
                }`}>
                <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                  <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                </svg>
                <span className="flex-1">{item.label}</span>
                {isNotif && unreadCount > 0 && (
                  <span className="min-w-[18px] h-4.5 flex items-center justify-center rounded-full bg-red-500 text-white text-[9px] font-bold px-1 leading-none">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User */}
        <div className="px-3 py-4 border-t border-[#2a2d3e]">
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg">
            <div className="w-7 h-7 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 text-xs font-semibold">
              {user?.username?.[0]?.toUpperCase() ?? "?"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-slate-300 truncate">{user?.username ?? "…"}</p>
              <p className="text-[10px] text-slate-600 capitalize">{user?.role?.replace("_", " ")}</p>
            </div>
            <button onClick={signOut} title="Sign out"
              className="text-slate-600 hover:text-red-400 transition-colors">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}
