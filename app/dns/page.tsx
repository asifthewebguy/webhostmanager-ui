"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";

interface DNSRecord {
  id: string;
  domain_id: string;
  domain_name: string;
  cloudflare_record_id: string;
  type: string;
  name: string;
  content: string;
  ttl: number;
  proxied: boolean;
  priority: number;
  created_at: string;
}

interface DomainSummary {
  domain_id: string;
  domain_name: string;
  records: DNSRecord[];
  total: number;
  byType: Record<string, number>;
}

export default function DNSPage() {
  const [domains, setDomains] = useState<DomainSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [cfMissing, setCfMissing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Fetch all domains to know which ones exist
      const domainsRes = await api.get<{ success: boolean; data: { id: string; name: string }[] }>("/domains");
      const domainList = domainsRes.data.data ?? [];

      if (domainList.length === 0) {
        setDomains([]);
        setLoading(false);
        return;
      }

      // Fetch DNS records for each domain in parallel
      const results = await Promise.allSettled(
        domainList.map(d =>
          api.get<{ success: boolean; data: DNSRecord[] }>(`/dns/domain/${d.id}`)
            .then(r => ({ domain_id: d.id, domain_name: d.name, records: r.data.data ?? [] }))
        )
      );

      const summaries: DomainSummary[] = [];
      let cfErr = false;

      for (const r of results) {
        if (r.status === "fulfilled") {
          const { domain_id, domain_name, records } = r.value;
          const byType: Record<string, number> = {};
          for (const rec of records) {
            byType[rec.type] = (byType[rec.type] ?? 0) + 1;
          }
          summaries.push({ domain_id, domain_name, records, total: records.length, byType });
        } else {
          // If CF token missing the API returns 502 — flag it
          cfErr = true;
        }
      }

      setCfMissing(cfErr && summaries.every(s => s.total === 0));
      setDomains(summaries);
    } catch {
      setDomains([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const totalRecords = domains.reduce((s, d) => s + d.total, 0);

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">DNS Management</h1>
          <p className="text-sm text-slate-500 mt-1">
            {totalRecords} record{totalRecords !== 1 ? "s" : ""} across {domains.length} domain{domains.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Cloudflare not-configured banner */}
      {cfMissing && !loading && (
        <div className="mb-6 flex items-center gap-3 px-5 py-4 rounded-xl border border-amber-500/25 bg-amber-500/5">
          <svg className="w-5 h-5 text-amber-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <div>
            <p className="text-sm text-amber-300 font-medium">Cloudflare API token not configured</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Add your Cloudflare API token in server settings to enable DNS management.
            </p>
          </div>
        </div>
      )}

      {/* Domain list */}
      <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#2a2d3e]">
              {["Domain", "Records", "Types", ""].map((h, i) => (
                <th key={i} className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2a2d3e]">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-5 py-10 text-center text-slate-600 text-sm">
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                    Loading…
                  </div>
                </td>
              </tr>
            ) : domains.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-12 text-center text-slate-600 text-sm">
                  No DNS records yet.{" "}
                  <Link href="/domains" className="text-blue-400 hover:underline">
                    Open a domain
                  </Link>{" "}
                  and use the DNS tab to sync from Cloudflare.
                </td>
              </tr>
            ) : (
              domains.map(d => (
                <tr key={d.domain_id} className="hover:bg-[#252840] transition-colors">
                  <td className="px-5 py-3.5 text-slate-200 font-medium">{d.domain_name}</td>
                  <td className="px-5 py-3.5 text-slate-400">{d.total}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(d.byType).map(([type, count]) => (
                        <span
                          key={type}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20"
                        >
                          {type} <span className="text-blue-300/60">{count}</span>
                        </span>
                      ))}
                      {d.total === 0 && (
                        <span className="text-xs text-slate-600">No records synced</span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href={`/domains/${d.domain_id}?tab=dns`}
                      className="text-xs text-blue-400 hover:text-blue-300 font-medium transition-colors"
                    >
                      Manage →
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
