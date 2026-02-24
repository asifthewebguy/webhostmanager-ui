"use client";

import { useState, useEffect, useCallback } from "react";
import api from "@/lib/api";
import MetricCard from "./components/MetricCard";
import SummaryStats from "./components/SummaryStats";
import RecentActivity from "./components/RecentActivity";

interface Metrics {
  cpu_percent: number;
  ram_percent: number;
  disk_percent: number;
  ram_used_mb: number;
  ram_total_mb: number;
  disk_used_gb: number;
  disk_total_gb: number;
  uptime: string;
  collected_at: string;
}

interface Summary {
  domains: number;
  ssl_certs: number;
  wordpress: number;
  email_accounts: number;
}

interface AuditEntry {
  id: string;
  username: string;
  role: string;
  action: string;
  ip_address: string;
  created_at: string;
}

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [activity, setActivity] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const [mRes, sRes, aRes] = await Promise.all([
        api.get<{ success: boolean; data: Metrics }>("/server/metrics"),
        api.get<{ success: boolean; data: Summary }>("/server/summary"),
        api.get<{ success: boolean; data: AuditEntry[] }>("/audit-log?limit=10"),
      ]);
      setMetrics(mRes.data.data);
      setSummary(sRes.data.data);
      setActivity(aRes.data.data ?? []);
      setError(null);
    } catch {
      setError("Failed to load dashboard data — retrying in 30s");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 30_000);
    return () => clearInterval(interval);
  }, [fetchAll]);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-64">
        <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">
            {metrics ? `Uptime: ${metrics.uptime}` : "Server overview"}
          </p>
        </div>
        {metrics && (
          <p className="text-xs text-slate-600">
            Updated {new Date(metrics.collected_at).toLocaleTimeString()}
          </p>
        )}
      </div>

      {error && (
        <div className="mb-6 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Resource counts */}
      {summary && <SummaryStats summary={summary} />}

      {/* Live server metrics */}
      {metrics && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
          <MetricCard
            label="CPU Usage"
            percent={metrics.cpu_percent}
            sub={`${metrics.cpu_percent.toFixed(1)}% utilized`}
          />
          <MetricCard
            label="RAM Usage"
            percent={metrics.ram_percent}
            sub={`${metrics.ram_used_mb.toLocaleString()} MB / ${metrics.ram_total_mb.toLocaleString()} MB`}
          />
          <MetricCard
            label="Disk Usage"
            percent={metrics.disk_percent}
            sub={`${metrics.disk_used_gb.toFixed(1)} GB / ${metrics.disk_total_gb.toFixed(1)} GB`}
          />
        </div>
      )}

      {/* Recent audit activity */}
      <RecentActivity entries={activity} />
    </div>
  );
}
