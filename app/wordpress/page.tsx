"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { Badge } from "@/components/ui/Badge";

interface WPInstall {
  id: string;
  domain_id: string;
  domain_name: string;
  wp_version: string;
  wp_url: string;
  admin_user: string;
  admin_email: string;
  debug_mode: boolean;
  status: string;
  created_at: string;
}

export default function WordPressPage() {
  const [installs, setInstalls] = useState<WPInstall[]>([]);
  const [loading, setLoading]   = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    api.get<{ success: boolean; data: WPInstall[] }>("/wordpress")
      .then(r => setInstalls(r.data.data ?? []))
      .catch(() => setInstalls([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">WordPress Sites</h1>
          <p className="text-sm text-slate-500 mt-1">
            {installs.length} site{installs.length !== 1 ? "s" : ""} installed
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#2a2d3e]">
              {["Domain", "Version", "Admin", "Debug", "Installed", ""].map((h, i) => (
                <th key={i} className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2a2d3e]">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-slate-600 text-sm">
                  Loading WordPress sites…
                </td>
              </tr>
            ) : installs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-slate-600 text-sm">
                  No WordPress sites yet.{" "}
                  <Link href="/domains" className="text-blue-400 hover:underline">
                    Go to a domain
                  </Link>{" "}
                  and install WordPress from the WordPress tab.
                </td>
              </tr>
            ) : installs.map(wp => (
              <tr key={wp.id} className="hover:bg-[#252840] transition-colors">
                {/* Domain */}
                <td className="px-5 py-3.5">
                  <Link
                    href={`/domains/${wp.domain_id}`}
                    className="flex items-center gap-2 text-slate-200 hover:text-blue-400 transition-colors font-medium group"
                  >
                    <svg className="w-4 h-4 text-slate-500 group-hover:text-blue-400 flex-shrink-0 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {wp.domain_name}
                  </Link>
                  <p className="text-slate-600 text-xs mt-0.5 pl-6">
                    <a href={wp.wp_url} target="_blank" rel="noreferrer" className="hover:text-blue-400 transition-colors">
                      {wp.wp_url}
                    </a>
                  </p>
                </td>

                {/* Version */}
                <td className="px-5 py-3.5">
                  {wp.wp_version ? (
                    <span className="text-slate-300 text-xs font-mono">{wp.wp_version}</span>
                  ) : (
                    <span className="text-slate-600 text-xs">—</span>
                  )}
                </td>

                {/* Admin */}
                <td className="px-5 py-3.5">
                  <p className="text-slate-300 text-xs">{wp.admin_user}</p>
                  <p className="text-slate-600 text-xs">{wp.admin_email}</p>
                </td>

                {/* Debug */}
                <td className="px-5 py-3.5">
                  {wp.debug_mode ? (
                    <Badge variant="amber">Debug On</Badge>
                  ) : (
                    <Badge variant="gray">Debug Off</Badge>
                  )}
                </td>

                {/* Installed date */}
                <td className="px-5 py-3.5 text-slate-500 text-xs">
                  {new Date(wp.created_at).toLocaleDateString()}
                </td>

                {/* Actions */}
                <td className="px-5 py-3.5 text-right">
                  <Link
                    href={`/domains/${wp.domain_id}?tab=wordpress`}
                    className="px-3 py-1.5 rounded-lg bg-[#252840] hover:bg-[#2e3250] border border-[#2a2d3e] text-slate-400 hover:text-slate-200 text-xs font-medium transition-colors"
                  >
                    Manage
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
