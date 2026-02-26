"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { Badge } from "@/components/ui/Badge";

interface SSLCert {
  id: string;
  domain_id: string;
  domain_name: string;
  status: string;
  is_wildcard: boolean;
  redirect_https: boolean;
  expires_at: string | null;
  issued_at: string | null;
  last_renewed_at: string | null;
  last_error: string;
}

const STATUS_VARIANT: Record<string, "green" | "amber" | "red" | "gray"> = {
  valid:          "green",
  expiring_soon:  "amber",
  expired:        "red",
  failed:         "red",
  pending:        "gray",
};

const STATUS_LABEL: Record<string, string> = {
  valid:          "Valid",
  expiring_soon:  "Expiring Soon",
  expired:        "Expired",
  failed:         "Failed",
  pending:        "Pending",
};

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function ExpiryLabel({ expiresAt, status }: { expiresAt: string | null; status: string }) {
  if (!expiresAt) return <span className="text-slate-600 text-xs">—</span>;
  const days = daysUntil(expiresAt);
  const date = new Date(expiresAt).toLocaleDateString();
  if (days === null) return <span className="text-slate-500 text-xs">{date}</span>;
  if (days < 0)  return <span className="text-red-400 text-xs">{date} (expired)</span>;
  if (days <= 7) return <span className="text-red-400 text-xs">{date} ({days}d)</span>;
  if (days <= 30) return <span className="text-amber-400 text-xs">{date} ({days}d)</span>;
  return <span className="text-slate-400 text-xs">{date} ({days}d)</span>;
}

export default function SSLPage() {
  const [certs, setCerts]         = useState<SSLCert[]>([]);
  const [loading, setLoading]     = useState(true);
  const [renewing, setRenewing]   = useState<string | null>(null);
  const [error, setError]         = useState("");

  const load = useCallback(() => {
    setLoading(true);
    api.get<{ success: boolean; data: SSLCert[] }>("/ssl")
      .then(r => setCerts(r.data.data ?? []))
      .catch(() => setCerts([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRenew = async (cert: SSLCert) => {
    setRenewing(cert.id);
    setError("");
    try {
      await api.post(`/ssl/${cert.id}/renew`);
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      setError(msg || `Failed to renew ${cert.domain_name}`);
    } finally {
      setRenewing(null);
    }
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">SSL Certificates</h1>
          <p className="text-sm text-slate-500 mt-1">
            {certs.filter(c => c.status === "valid" || c.status === "expiring_soon").length} active{" "}
            · {certs.filter(c => c.status === "expiring_soon").length} expiring soon
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#2a2d3e]">
              {["Domain", "Status", "Expires", "Wildcard", "HTTPS Redirect", ""].map((h, i) => (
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
                  Loading certificates…
                </td>
              </tr>
            ) : certs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-slate-600 text-sm">
                  No SSL certificates yet.{" "}
                  <Link href="/domains" className="text-blue-400 hover:underline">
                    Go to a domain
                  </Link>{" "}
                  and provision one from the SSL tab.
                </td>
              </tr>
            ) : certs.map(cert => (
              <tr key={cert.id} className="hover:bg-[#252840] transition-colors">
                {/* Domain */}
                <td className="px-5 py-3.5">
                  <Link
                    href={`/domains/${cert.domain_id}`}
                    className="flex items-center gap-2 text-slate-200 hover:text-blue-400 transition-colors font-medium group"
                  >
                    <svg className="w-4 h-4 text-slate-500 group-hover:text-blue-400 flex-shrink-0 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    {cert.domain_name}
                  </Link>
                </td>

                {/* Status */}
                <td className="px-5 py-3.5">
                  <Badge variant={STATUS_VARIANT[cert.status] ?? "gray"}>
                    {STATUS_LABEL[cert.status] ?? cert.status}
                  </Badge>
                  {cert.last_error && cert.status === "failed" && (
                    <p className="text-red-400/70 text-[10px] mt-1 max-w-[180px] truncate" title={cert.last_error}>
                      {cert.last_error}
                    </p>
                  )}
                </td>

                {/* Expiry */}
                <td className="px-5 py-3.5">
                  <ExpiryLabel expiresAt={cert.expires_at} status={cert.status} />
                </td>

                {/* Wildcard */}
                <td className="px-5 py-3.5">
                  {cert.is_wildcard ? (
                    <Badge variant="blue">Wildcard</Badge>
                  ) : (
                    <span className="text-slate-600 text-xs">Standard</span>
                  )}
                </td>

                {/* Redirect */}
                <td className="px-5 py-3.5">
                  {cert.redirect_https ? (
                    <Badge variant="green">On</Badge>
                  ) : (
                    <Badge variant="gray">Off</Badge>
                  )}
                </td>

                {/* Actions */}
                <td className="px-5 py-3.5 text-right">
                  {(cert.status === "valid" || cert.status === "expiring_soon" || cert.status === "expired") && (
                    <button
                      onClick={() => handleRenew(cert)}
                      disabled={renewing === cert.id}
                      className="px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-400 text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {renewing === cert.id ? "Renewing…" : "Renew Now"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Legend */}
      {certs.length > 0 && (
        <p className="text-xs text-slate-600 mt-4">
          Certificates auto-renew daily when within 30 days of expiry. Use{" "}
          <span className="text-slate-500">Renew Now</span> to force-renew immediately.
        </p>
      )}
    </div>
  );
}
