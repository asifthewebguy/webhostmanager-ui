"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import api from "@/lib/api";
import { Badge } from "@/components/ui/Badge";

interface Domain {
  id: string;
  name: string;
  status: string;
  disk_used_mb: number;
  web_root: string;
  created_at: string;
}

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

interface Plugin {
  name: string;
  status: string;
  version: string;
  update: string;
}

type Tab = "overview" | "ssl" | "wordpress" | "email" | "dns";

const DOMAIN_STATUS_VARIANT: Record<string, "green" | "amber" | "red" | "gray"> = {
  active:    "green",
  suspended: "amber",
  pending:   "gray",
};

const SSL_STATUS_VARIANT: Record<string, "green" | "amber" | "red" | "gray"> = {
  valid:         "green",
  expiring_soon: "amber",
  expired:       "red",
  failed:        "red",
  pending:       "gray",
};

const SSL_STATUS_LABEL: Record<string, string> = {
  valid:         "Valid",
  expiring_soon: "Expiring Soon",
  expired:       "Expired",
  failed:        "Failed",
  pending:       "Pending",
};

const TABS: { id: Tab; label: string }[] = [
  { id: "overview",  label: "Overview" },
  { id: "ssl",       label: "SSL" },
  { id: "wordpress", label: "WordPress" },
  { id: "email",     label: "Email" },
  { id: "dns",       label: "DNS" },
];

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86_400_000);
}

// ─── SSL Tab ─────────────────────────────────────────────────────────────────

function SSLTab({ domainId, domainName }: { domainId: string; domainName: string }) {
  const [cert, setCert]             = useState<SSLCert | null>(null);
  const [loading, setLoading]       = useState(true);
  const [provisioning, setProvisioning] = useState(false);
  const [renewing, setRenewing]     = useState(false);
  const [togglingRedirect, setTogglingRedirect] = useState(false);
  const [wildcard, setWildcard]     = useState(false);
  const [actionError, setActionError] = useState("");

  const loadCert = useCallback(() => {
    setLoading(true);
    api.get<{ success: boolean; data: SSLCert }>(`/ssl/domain/${domainId}`)
      .then(r => setCert(r.data.data))
      .catch(() => setCert(null))
      .finally(() => setLoading(false));
  }, [domainId]);

  useEffect(() => { loadCert(); }, [loadCert]);

  const handleProvision = async () => {
    setProvisioning(true);
    setActionError("");
    try {
      await api.post(`/ssl/domain/${domainId}/provision`, { is_wildcard: wildcard });
      loadCert();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      setActionError(msg || "Provisioning failed");
    } finally {
      setProvisioning(false);
    }
  };

  const handleRenew = async () => {
    if (!cert) return;
    setRenewing(true);
    setActionError("");
    try {
      await api.post(`/ssl/${cert.id}/renew`);
      loadCert();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      setActionError(msg || "Renewal failed");
    } finally {
      setRenewing(false);
    }
  };

  const handleToggleRedirect = async () => {
    if (!cert) return;
    setTogglingRedirect(true);
    setActionError("");
    try {
      await api.patch(`/ssl/${cert.id}/redirect`, { enabled: !cert.redirect_https });
      loadCert();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      setActionError(msg || "Failed to update redirect");
    } finally {
      setTogglingRedirect(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {actionError && (
        <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
          {actionError}
        </div>
      )}

      {!cert && (
        <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] p-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-1">No SSL Certificate</h3>
          <p className="text-sm text-slate-500 mb-5">
            Provision a free Let&apos;s Encrypt certificate for{" "}
            <span className="text-slate-300">{domainName}</span>.
          </p>
          <div className="flex items-center gap-3 mb-5">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={wildcard}
                onChange={e => setWildcard(e.target.checked)}
                className="w-4 h-4 accent-blue-500"
              />
              <span className="text-sm text-slate-400">
                Wildcard certificate{" "}
                <span className="text-slate-600">(requires Cloudflare DNS)</span>
              </span>
            </label>
          </div>
          <button
            onClick={handleProvision}
            disabled={provisioning}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
          >
            {provisioning ? "Provisioning… (this may take a minute)" : "Provision SSL Certificate"}
          </button>
        </div>
      )}

      {cert && (
        <>
          <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] p-5">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">
              Certificate Details
            </h3>
            <dl className="space-y-3.5">
              <div className="flex justify-between items-center">
                <dt className="text-sm text-slate-500">Status</dt>
                <dd>
                  <Badge variant={SSL_STATUS_VARIANT[cert.status] ?? "gray"}>
                    {SSL_STATUS_LABEL[cert.status] ?? cert.status}
                  </Badge>
                </dd>
              </div>
              <div className="flex justify-between items-center">
                <dt className="text-sm text-slate-500">Type</dt>
                <dd>
                  {cert.is_wildcard
                    ? <Badge variant="blue">Wildcard (*.{domainName})</Badge>
                    : <span className="text-sm text-slate-400">Standard</span>}
                </dd>
              </div>
              {cert.expires_at && (
                <div className="flex justify-between items-center">
                  <dt className="text-sm text-slate-500">Expires</dt>
                  <dd className="text-sm text-slate-300">
                    {new Date(cert.expires_at).toLocaleDateString()}
                    {(() => {
                      const d = daysUntil(cert.expires_at);
                      if (d === null) return null;
                      if (d < 0)   return <span className="text-red-400 ml-1.5 text-xs">(expired)</span>;
                      if (d <= 30) return <span className="text-amber-400 ml-1.5 text-xs">({d} days)</span>;
                      return <span className="text-slate-500 ml-1.5 text-xs">({d} days)</span>;
                    })()}
                  </dd>
                </div>
              )}
              {cert.issued_at && (
                <div className="flex justify-between items-center">
                  <dt className="text-sm text-slate-500">Issued</dt>
                  <dd className="text-sm text-slate-400">
                    {new Date(cert.issued_at).toLocaleDateString()}
                  </dd>
                </div>
              )}
              {cert.last_error && cert.status === "failed" && (
                <div className="pt-1">
                  <dt className="text-xs font-medium text-red-400 mb-1">Last Error</dt>
                  <dd className="text-xs text-red-400/70 bg-red-500/5 border border-red-500/20 rounded-lg p-3 font-mono break-all">
                    {cert.last_error}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-medium text-slate-300">HTTP → HTTPS Redirect</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Permanently redirect all HTTP traffic to HTTPS
                </p>
              </div>
              <button
                onClick={handleToggleRedirect}
                disabled={togglingRedirect || (cert.status !== "valid" && cert.status !== "expiring_soon")}
                className={`relative w-11 h-6 rounded-full transition-colors duration-200 disabled:opacity-40 disabled:cursor-not-allowed ${
                  cert.redirect_https ? "bg-blue-600" : "bg-slate-700"
                }`}
                title={cert.redirect_https ? "Disable redirect" : "Enable redirect"}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${
                  cert.redirect_https ? "translate-x-5" : "translate-x-0"
                }`} />
              </button>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleRenew}
              disabled={renewing}
              className="px-4 py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-400 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {renewing ? "Renewing…" : "Renew Now"}
            </button>
            <button
              onClick={handleProvision}
              disabled={provisioning}
              className="px-4 py-2 rounded-lg bg-slate-700/50 hover:bg-slate-700 text-slate-400 hover:text-slate-200 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {provisioning ? "Re-provisioning…" : "Re-provision"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// ─── WordPress Tab ────────────────────────────────────────────────────────────

function WordPressTab({ domainId, domainName }: { domainId: string; domainName: string }) {
  const [install, setInstall]       = useState<WPInstall | null>(null);
  const [plugins, setPlugins]       = useState<Plugin[]>([]);
  const [loading, setLoading]       = useState(true);
  const [loadingPlugins, setLoadingPlugins] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [uninstalling, setUninstalling] = useState(false);
  const [togglingDebug, setTogglingDebug] = useState(false);
  const [updatingCore, setUpdatingCore] = useState(false);
  const [updatingPlugin, setUpdatingPlugin] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [confirmUninstall, setConfirmUninstall] = useState(false);

  // Install form
  const [adminUser, setAdminUser]   = useState("admin");
  const [adminPass, setAdminPass]   = useState("");
  const [adminEmail, setAdminEmail] = useState("");

  const loadInstall = useCallback(() => {
    setLoading(true);
    api.get<{ success: boolean; data: WPInstall }>(`/wordpress/domain/${domainId}`)
      .then(r => setInstall(r.data.data))
      .catch(() => setInstall(null))
      .finally(() => setLoading(false));
  }, [domainId]);

  const loadPlugins = useCallback(() => {
    setLoadingPlugins(true);
    api.get<{ success: boolean; data: Plugin[] }>(`/wordpress/domain/${domainId}/plugins`)
      .then(r => setPlugins(r.data.data ?? []))
      .catch(() => setPlugins([]))
      .finally(() => setLoadingPlugins(false));
  }, [domainId]);

  useEffect(() => { loadInstall(); }, [loadInstall]);
  useEffect(() => {
    if (install) { loadPlugins(); }
  }, [install, loadPlugins]);

  const handleInstall = async (e: React.FormEvent) => {
    e.preventDefault();
    setInstalling(true);
    setActionError("");
    try {
      await api.post(`/wordpress/domain/${domainId}/install`, {
        admin_user: adminUser,
        admin_pass: adminPass,
        admin_email: adminEmail,
      });
      loadInstall();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      setActionError(msg || "Installation failed");
    } finally {
      setInstalling(false);
    }
  };

  const handleUninstall = async () => {
    setUninstalling(true);
    setActionError("");
    try {
      await api.delete(`/wordpress/domain/${domainId}`);
      setInstall(null);
      setPlugins([]);
      setConfirmUninstall(false);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      setActionError(msg || "Uninstall failed");
    } finally {
      setUninstalling(false);
    }
  };

  const handleUpdateCore = async () => {
    setUpdatingCore(true);
    setActionError("");
    try {
      await api.post(`/wordpress/domain/${domainId}/update-core`);
      loadInstall();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      setActionError(msg || "Core update failed");
    } finally {
      setUpdatingCore(false);
    }
  };

  const handleUpdatePlugin = async (plugin: string) => {
    setUpdatingPlugin(plugin);
    setActionError("");
    try {
      await api.post(`/wordpress/domain/${domainId}/plugins/${encodeURIComponent(plugin)}/update`);
      loadPlugins();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      setActionError(msg || `Failed to update ${plugin}`);
    } finally {
      setUpdatingPlugin(null);
    }
  };

  const handleToggleDebug = async () => {
    if (!install) return;
    setTogglingDebug(true);
    setActionError("");
    try {
      await api.patch(`/wordpress/domain/${domainId}/debug`, { enable: !install.debug_mode });
      loadInstall();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      setActionError(msg || "Failed to toggle debug mode");
    } finally {
      setTogglingDebug(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {actionError && (
        <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
          {actionError}
        </div>
      )}

      {/* Not installed */}
      {!install && (
        <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] p-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-1">Install WordPress</h3>
          <p className="text-sm text-slate-500 mb-5">
            One-click WordPress installation on{" "}
            <span className="text-slate-300">{domainName}</span>.
            A MySQL database will be created automatically.
          </p>
          <form onSubmit={handleInstall} className="space-y-4 max-w-sm">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Admin Username</label>
              <input
                type="text"
                value={adminUser}
                onChange={e => setAdminUser(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg bg-[#0f1117] border border-[#2a2d3e] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500/60 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Admin Password</label>
              <input
                type="password"
                value={adminPass}
                onChange={e => setAdminPass(e.target.value)}
                required
                placeholder="Minimum 8 characters"
                className="w-full px-3 py-2 rounded-lg bg-[#0f1117] border border-[#2a2d3e] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500/60 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Admin Email</label>
              <input
                type="email"
                value={adminEmail}
                onChange={e => setAdminEmail(e.target.value)}
                required
                placeholder="admin@example.com"
                className="w-full px-3 py-2 rounded-lg bg-[#0f1117] border border-[#2a2d3e] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500/60 transition-colors"
              />
            </div>
            <button
              type="submit"
              disabled={installing}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
            >
              {installing ? "Installing… (this may take a minute)" : "Install WordPress"}
            </button>
          </form>
        </div>
      )}

      {/* Installed */}
      {install && (
        <>
          {/* Info card */}
          <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] p-5">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">
              WordPress Installation
            </h3>
            <dl className="space-y-3.5">
              <div className="flex justify-between items-center">
                <dt className="text-sm text-slate-500">Version</dt>
                <dd className="text-sm text-slate-300 font-mono">{install.wp_version || "—"}</dd>
              </div>
              <div className="flex justify-between items-center">
                <dt className="text-sm text-slate-500">URL</dt>
                <dd>
                  <a href={install.wp_url} target="_blank" rel="noreferrer"
                    className="text-sm text-blue-400 hover:underline">
                    {install.wp_url}
                  </a>
                </dd>
              </div>
              <div className="flex justify-between items-center">
                <dt className="text-sm text-slate-500">Admin User</dt>
                <dd className="text-sm text-slate-300">{install.admin_user}</dd>
              </div>
              <div className="flex justify-between items-center">
                <dt className="text-sm text-slate-500">Admin Email</dt>
                <dd className="text-sm text-slate-400">{install.admin_email}</dd>
              </div>
              <div className="flex justify-between items-center">
                <dt className="text-sm text-slate-500">Installed</dt>
                <dd className="text-sm text-slate-400">{new Date(install.created_at).toLocaleDateString()}</dd>
              </div>
            </dl>
          </div>

          {/* Debug toggle */}
          <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-medium text-slate-300">WP_DEBUG Mode</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enable WordPress debug logging (disable in production)
                </p>
              </div>
              <button
                onClick={handleToggleDebug}
                disabled={togglingDebug}
                className={`relative w-11 h-6 rounded-full transition-colors duration-200 disabled:opacity-40 disabled:cursor-not-allowed ${
                  install.debug_mode ? "bg-amber-600" : "bg-slate-700"
                }`}
                title={install.debug_mode ? "Disable debug" : "Enable debug"}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${
                  install.debug_mode ? "translate-x-5" : "translate-x-0"
                }`} />
              </button>
            </div>
          </div>

          {/* Actions row */}
          <div className="flex gap-3">
            <button
              onClick={handleUpdateCore}
              disabled={updatingCore}
              className="px-4 py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-400 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {updatingCore ? "Updating…" : "Update Core"}
            </button>
            <a
              href={`${install.wp_url}/wp-admin/`}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-lg bg-[#252840] hover:bg-[#2e3250] border border-[#2a2d3e] text-slate-400 hover:text-slate-200 text-sm font-medium transition-colors"
            >
              WP Admin ↗
            </a>
            <button
              onClick={() => setConfirmUninstall(true)}
              className="ml-auto px-4 py-2 rounded-lg bg-red-600/10 hover:bg-red-600/20 border border-red-500/20 text-red-400 hover:text-red-300 text-sm font-medium transition-colors"
            >
              Uninstall
            </button>
          </div>

          {/* Plugins */}
          <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#2a2d3e] flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Plugins ({plugins.length})
              </h3>
              <button
                onClick={loadPlugins}
                disabled={loadingPlugins}
                className="text-xs text-slate-500 hover:text-slate-300 transition-colors disabled:opacity-50"
              >
                {loadingPlugins ? "Loading…" : "Refresh"}
              </button>
            </div>
            {loadingPlugins ? (
              <div className="px-5 py-6 text-center text-slate-600 text-sm">Loading plugins…</div>
            ) : plugins.length === 0 ? (
              <div className="px-5 py-6 text-center text-slate-600 text-sm">No plugins found.</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#2a2d3e]">
                    {["Plugin", "Version", "Status", ""].map((h, i) => (
                      <th key={i} className="px-5 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2a2d3e]">
                  {plugins.map(p => (
                    <tr key={p.name} className="hover:bg-[#252840] transition-colors">
                      <td className="px-5 py-3 text-slate-200 text-sm">{p.name}</td>
                      <td className="px-5 py-3 text-slate-500 text-xs font-mono">{p.version}</td>
                      <td className="px-5 py-3">
                        <Badge variant={p.status === "active" ? "green" : "gray"}>
                          {p.status}
                        </Badge>
                        {p.update === "available" && (
                          <span className="ml-2 text-amber-400 text-xs">update available</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {p.update === "available" && (
                          <button
                            onClick={() => handleUpdatePlugin(p.name)}
                            disabled={updatingPlugin === p.name}
                            className="px-3 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/30 text-amber-400 text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {updatingPlugin === p.name ? "Updating…" : "Update"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* Uninstall confirm modal */}
      {confirmUninstall && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-[#1e2130] border border-[#2a2d3e] rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-lg font-semibold text-slate-100 mb-2">Uninstall WordPress</h2>
            <p className="text-sm text-slate-400 mb-1">
              Are you sure you want to uninstall WordPress from{" "}
              <span className="text-slate-200 font-medium">{domainName}</span>?
            </p>
            <p className="text-xs text-red-400/80 mb-5">
              This will delete all WordPress files and the MySQL database. This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setConfirmUninstall(false)}
                className="px-4 py-2 rounded-lg text-slate-400 hover:text-slate-200 text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleUninstall}
                disabled={uninstalling}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-medium transition-colors"
              >
                {uninstalling ? "Uninstalling…" : "Uninstall WordPress"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Email Tab ────────────────────────────────────────────────────────────────

interface EmailAccount {
  id: string;
  domain_id: string;
  domain_name: string;
  username: string;
  email: string;
  quota_mb: number;
  status: string;
  created_at: string;
}

interface EmailForwarder {
  id: string;
  domain_id: string;
  source: string;
  destination: string;
  is_catch_all: boolean;
  created_at: string;
}

interface EmailConfig {
  imap_host: string;
  imap_port: number;
  smtp_host: string;
  smtp_port: number;
}

interface MailServerStatus {
  installed: boolean;
}

type EmailModal =
  | { type: "create" }
  | { type: "password"; account: EmailAccount }
  | { type: "quota";    account: EmailAccount }
  | { type: "deleteAccount"; account: EmailAccount }
  | { type: "deleteForwarder"; forwarder: EmailForwarder }
  | null;

// ─── DNS Types ────────────────────────────────────────────────────────────────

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

type DNSModal =
  | { type: "create" }
  | { type: "edit"; record: DNSRecord }
  | { type: "delete"; record: DNSRecord }
  | null;

const DNS_TYPE_COLORS: Record<string, string> = {
  A:     "bg-blue-500/10 text-blue-400 border-blue-500/20",
  AAAA:  "bg-purple-500/10 text-purple-400 border-purple-500/20",
  CNAME: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  MX:    "bg-amber-500/10 text-amber-400 border-amber-500/20",
  TXT:   "bg-slate-500/10 text-slate-400 border-slate-500/20",
  NS:    "bg-rose-500/10 text-rose-400 border-rose-500/20",
  SRV:   "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
};

function DNSTab({ domainId, domainName }: { domainId: string; domainName: string }) {
  const [records, setRecords] = useState<DNSRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [cfMissing, setCfMissing] = useState(false);
  const [modal, setModal] = useState<DNSModal>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Form state for create/edit
  const [form, setForm] = useState({ type: "A", name: "", content: "", ttl: 1, proxied: false, priority: 0 });

  const loadRecords = useCallback(() => {
    setLoading(true);
    api.get<{ success: boolean; data: DNSRecord[] }>(`/dns/domain/${domainId}`)
      .then(r => { setRecords(r.data.data ?? []); setCfMissing(false); })
      .catch(() => { setRecords([]); setCfMissing(true); })
      .finally(() => setLoading(false));
  }, [domainId]);

  useEffect(() => { loadRecords(); }, [loadRecords]);

  const openCreate = () => {
    setForm({ type: "A", name: "", content: "", ttl: 1, proxied: false, priority: 0 });
    setError("");
    setModal({ type: "create" });
  };

  const openEdit = (record: DNSRecord) => {
    setForm({ type: record.type, name: record.name, content: record.content, ttl: record.ttl, proxied: record.proxied, priority: record.priority });
    setError("");
    setModal({ type: "edit", record });
  };

  const sync = async () => {
    setSyncing(true);
    try {
      const r = await api.post<{ success: boolean; data: DNSRecord[] }>(`/dns/domain/${domainId}/sync`);
      setRecords(r.data.data ?? []);
      setCfMissing(false);
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? "Sync failed";
      setError(msg);
    } finally {
      setSyncing(false);
    }
  };

  const saveRecord = async () => {
    setSaving(true);
    setError("");
    try {
      const payload = { ...form, ttl: form.ttl || 1 };
      if (modal?.type === "create") {
        await api.post(`/dns/domain/${domainId}/records`, payload);
      } else if (modal?.type === "edit") {
        await api.put(`/dns/records/${(modal as { type: "edit"; record: DNSRecord }).record.id}`, payload);
      }
      loadRecords();
      setModal(null);
    } catch (e: unknown) {
      setError((e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const deleteRecord = async (record: DNSRecord) => {
    setSaving(true);
    try {
      await api.delete(`/dns/records/${record.id}`);
      setRecords(prev => prev.filter(r => r.id !== record.id));
      setModal(null);
    } catch {
      setError("Delete failed");
    } finally {
      setSaving(false);
    }
  };

  const toggleProxy = async (record: DNSRecord) => {
    try {
      const r = await api.patch<{ success: boolean; data: DNSRecord }>(`/dns/records/${record.id}/proxy`, { proxied: !record.proxied });
      setRecords(prev => prev.map(x => x.id === record.id ? r.data.data : x));
    } catch {
      // ignore
    }
  };

  const DNS_TYPES = ["A", "AAAA", "CNAME", "MX", "TXT", "NS", "SRV"];
  const needsPriority = form.type === "MX" || form.type === "SRV";

  return (
    <div className="space-y-4">
      {/* Cloudflare not-configured banner */}
      {cfMissing && !loading && (
        <div className="flex items-center gap-3 px-5 py-4 rounded-xl border border-amber-500/25 bg-amber-500/5">
          <svg className="w-5 h-5 text-amber-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <div>
            <p className="text-sm text-amber-300 font-medium">Cloudflare API token not configured</p>
            <p className="text-xs text-slate-500 mt-0.5">Configure your Cloudflare API token in server settings to manage DNS records.</p>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-300">DNS Records</h3>
        <div className="flex items-center gap-2">
          <button
            onClick={sync}
            disabled={syncing}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#2a2d3e] bg-[#1e2130] hover:bg-[#252840] text-slate-300 text-xs font-medium transition-colors disabled:opacity-50"
          >
            {syncing ? (
              <div className="w-3 h-3 border border-slate-400 border-t-transparent rounded-full animate-spin" />
            ) : (
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            )}
            {syncing ? "Syncing…" : "Sync from Cloudflare"}
          </button>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Add Record
          </button>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-lg">{error}</p>
      )}

      {/* Records table */}
      <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#2a2d3e]">
              {["Type", "Name", "Content", "TTL", "Proxied", ""].map((h, i) => (
                <th key={i} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2a2d3e]">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-600 text-sm">
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                    Loading…
                  </div>
                </td>
              </tr>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-600 text-sm">
                  No DNS records. Click <span className="text-blue-400">Sync from Cloudflare</span> to import existing records, or <span className="text-blue-400">Add Record</span> to create a new one.
                </td>
              </tr>
            ) : (
              records.map(record => (
                <tr key={record.id} className="hover:bg-[#252840] transition-colors">
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-mono font-semibold border ${DNS_TYPE_COLORS[record.type] ?? "bg-slate-500/10 text-slate-400 border-slate-500/20"}`}>
                      {record.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-300 font-mono text-xs max-w-[180px] truncate">{record.name}</td>
                  <td className="px-4 py-3 text-slate-400 font-mono text-xs max-w-[200px] truncate">{record.content}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{record.ttl === 1 ? "Auto" : record.ttl}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleProxy(record)}
                      title={record.proxied ? "Proxied (click to disable)" : "DNS only (click to enable proxy)"}
                      className={`w-7 h-7 flex items-center justify-center rounded transition-colors ${record.proxied ? "text-orange-400 hover:text-orange-300" : "text-slate-600 hover:text-slate-400"}`}
                    >
                      {/* Cloudflare cloud icon */}
                      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                        <path d="M16.5 10.5a4.5 4.5 0 00-8.73-1.5H7.5a3 3 0 000 6h9a3 3 0 000-6h-.5a.5.5 0 010-1h.5a4 4 0 010 8H7.5a4 4 0 010-8h.27A5.5 5.5 0 0122 10.5h-1.5a4 4 0 00-4-4z" />
                      </svg>
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 justify-end">
                      <button
                        onClick={() => openEdit(record)}
                        className="text-xs text-slate-400 hover:text-slate-200 transition-colors px-2 py-1 rounded hover:bg-[#2a2d3e]"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => { setError(""); setModal({ type: "delete", record }); }}
                        className="text-xs text-red-400 hover:text-red-300 transition-colors px-2 py-1 rounded hover:bg-red-500/10"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit modal */}
      {(modal?.type === "create" || modal?.type === "edit") && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e2130] border border-[#2a2d3e] rounded-xl w-full max-w-md shadow-2xl">
            <div className="px-6 py-5 border-b border-[#2a2d3e]">
              <h2 className="text-lg font-semibold text-slate-100">
                {modal.type === "create" ? "Add DNS Record" : "Edit DNS Record"}
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">{domainName}</p>
            </div>
            <div className="px-6 py-5 space-y-4">
              {/* Type */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Record Type</label>
                <select
                  value={form.type}
                  onChange={e => setForm(f => ({ ...f, type: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0f1117] border border-[#2a2d3e] rounded-lg text-sm text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  {DNS_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              {/* Name */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Name</label>
                <input
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder={`@ or subdomain.${domainName}`}
                  className="w-full px-3 py-2 bg-[#0f1117] border border-[#2a2d3e] rounded-lg text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500"
                />
              </div>
              {/* Content */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Content</label>
                <input
                  value={form.content}
                  onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
                  placeholder={form.type === "A" ? "1.2.3.4" : form.type === "CNAME" ? "target.example.com" : ""}
                  className="w-full px-3 py-2 bg-[#0f1117] border border-[#2a2d3e] rounded-lg text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500"
                />
              </div>
              {/* TTL + Priority row */}
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">TTL</label>
                  <input
                    type="number"
                    value={form.ttl}
                    onChange={e => setForm(f => ({ ...f, ttl: parseInt(e.target.value) || 1 }))}
                    min={1}
                    className="w-full px-3 py-2 bg-[#0f1117] border border-[#2a2d3e] rounded-lg text-sm text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                  <p className="text-xs text-slate-600 mt-1">1 = Auto</p>
                </div>
                {needsPriority && (
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">Priority</label>
                    <input
                      type="number"
                      value={form.priority}
                      onChange={e => setForm(f => ({ ...f, priority: parseInt(e.target.value) || 0 }))}
                      min={0}
                      className="w-full px-3 py-2 bg-[#0f1117] border border-[#2a2d3e] rounded-lg text-sm text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}
              </div>
              {/* Proxied */}
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.proxied}
                  onChange={e => setForm(f => ({ ...f, proxied: e.target.checked }))}
                  className="w-4 h-4 accent-orange-500"
                />
                <div>
                  <p className="text-sm text-slate-300 font-medium">Proxy through Cloudflare</p>
                  <p className="text-xs text-slate-500">Hides origin IP and enables CDN/DDoS protection</p>
                </div>
              </label>
              {error && <p className="text-xs text-red-400">{error}</p>}
            </div>
            <div className="px-6 py-4 border-t border-[#2a2d3e] flex justify-end gap-3">
              <button
                onClick={() => setModal(null)}
                disabled={saving}
                className="px-4 py-2 rounded-lg text-slate-400 hover:text-slate-200 text-sm transition-colors disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                onClick={saveRecord}
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium transition-colors flex items-center gap-2"
              >
                {saving && <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                {saving ? "Saving…" : (modal.type === "create" ? "Add Record" : "Save Changes")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm modal */}
      {modal?.type === "delete" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e2130] border border-[#2a2d3e] rounded-xl w-full max-w-sm shadow-2xl">
            <div className="px-6 py-5">
              <h2 className="text-lg font-semibold text-slate-100 mb-1">Delete DNS Record</h2>
              <p className="text-sm text-slate-400">
                Delete{" "}
                <span className="font-mono text-slate-200">{modal.record.type}</span> record for{" "}
                <span className="font-mono text-slate-200">{modal.record.name}</span>?
              </p>
              <p className="text-xs text-slate-500 mt-1">This will also delete the record from Cloudflare.</p>
              {error && <p className="text-xs text-red-400 mt-2">{error}</p>}
            </div>
            <div className="px-6 py-4 border-t border-[#2a2d3e] flex justify-end gap-3">
              <button
                onClick={() => setModal(null)}
                disabled={saving}
                className="px-4 py-2 rounded-lg text-slate-400 hover:text-slate-200 text-sm transition-colors disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                onClick={() => deleteRecord((modal as { type: "delete"; record: DNSRecord }).record)}
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-medium transition-colors"
              >
                {saving ? "Deleting…" : "Delete Record"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EmailTab({ domainId, domainName }: { domainId: string; domainName: string }) {
  const [accounts,   setAccounts]   = useState<EmailAccount[]>([]);
  const [forwarders, setForwarders] = useState<EmailForwarder[]>([]);
  const [mailStatus, setMailStatus] = useState<MailServerStatus | null>(null);
  const [emailConfig, setEmailConfig] = useState<EmailConfig | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError,   setActionError]   = useState("");
  const [modal, setModal] = useState<EmailModal>(null);

  // Create account form
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newQuota,    setNewQuota]    = useState(500);

  // Change password form
  const [newPass, setNewPass] = useState("");

  // Change quota form
  const [quotaVal, setQuotaVal] = useState(500);

  // New forwarder form
  const [fwdSource, setFwdSource]       = useState("");
  const [fwdDest,   setFwdDest]         = useState("");
  const [fwdCatchAll, setFwdCatchAll]   = useState(false);

  const loadAll = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.get<{ success: boolean; data: EmailAccount[] }>(`/email/domain/${domainId}`),
      api.get<{ success: boolean; data: EmailForwarder[] }>(`/email/domain/${domainId}/forwarders`),
      api.get<{ success: boolean; data: MailServerStatus }>("/email/mail-server/status"),
      api.get<{ success: boolean; data: EmailConfig }>(`/email/domain/${domainId}/config`),
    ])
      .then(([acc, fwd, status, cfg]) => {
        setAccounts(acc.data.data ?? []);
        setForwarders(fwd.data.data ?? []);
        setMailStatus(status.data.data);
        setEmailConfig(cfg.data.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [domainId]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const apiErr = (err: unknown, fallback: string) => {
    const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
    setActionError(msg || fallback);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    setActionError("");
    try {
      await api.post(`/email/domain/${domainId}/accounts`, {
        username: newUsername,
        password: newPassword,
        quota_mb: newQuota,
      });
      setNewUsername(""); setNewPassword(""); setNewQuota(500);
      setModal(null);
      loadAll();
    } catch (err) {
      apiErr(err, "Failed to create account");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteAccount = async (account: EmailAccount) => {
    setActionLoading(true);
    setActionError("");
    try {
      await api.delete(`/email/accounts/${account.id}`);
      setModal(null);
      loadAll();
    } catch (err) {
      apiErr(err, "Failed to delete account");
    } finally {
      setActionLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent, accountId: string) => {
    e.preventDefault();
    setActionLoading(true);
    setActionError("");
    try {
      await api.patch(`/email/accounts/${accountId}/password`, { password: newPass });
      setNewPass(""); setModal(null);
    } catch (err) {
      apiErr(err, "Failed to change password");
    } finally {
      setActionLoading(false);
    }
  };

  const handleChangeQuota = async (e: React.FormEvent, accountId: string) => {
    e.preventDefault();
    setActionLoading(true);
    setActionError("");
    try {
      await api.patch(`/email/accounts/${accountId}/quota`, { quota_mb: quotaVal });
      setModal(null);
      loadAll();
    } catch (err) {
      apiErr(err, "Failed to update quota");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateForwarder = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    setActionError("");
    try {
      await api.post(`/email/domain/${domainId}/forwarders`, {
        source:      fwdCatchAll ? `@${domainName}` : fwdSource,
        destination: fwdDest,
        is_catch_all: fwdCatchAll,
      });
      setFwdSource(""); setFwdDest(""); setFwdCatchAll(false);
      loadAll();
    } catch (err) {
      apiErr(err, "Failed to create forwarder");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteForwarder = async (fwd: EmailForwarder) => {
    setActionLoading(true);
    setActionError("");
    try {
      await api.delete(`/email/forwarders/${fwd.id}`);
      setModal(null);
      loadAll();
    } catch (err) {
      apiErr(err, "Failed to delete forwarder");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Mail server not installed warning */}
      {mailStatus && !mailStatus.installed && (
        <div className="flex items-center gap-3 px-4 py-3.5 rounded-xl border border-amber-500/25 bg-amber-500/5">
          <svg className="w-5 h-5 text-amber-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <p className="text-sm text-amber-300">
            Mail server is not installed.{" "}
            <a href="/email" className="underline hover:text-amber-200">Install it from the Email page.</a>
          </p>
        </div>
      )}

      {actionError && (
        <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
          {actionError}
        </div>
      )}

      {/* ── Email Accounts ── */}
      <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#2a2d3e] flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Email Accounts ({accounts.length})
          </h3>
          <button
            onClick={() => setModal({ type: "create" })}
            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
          >
            + Add Account
          </button>
        </div>
        {accounts.length === 0 ? (
          <div className="px-5 py-8 text-center text-slate-600 text-sm">
            No email accounts for {domainName} yet.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2d3e]">
                {["Address", "Quota", "Status", ""].map((h, i) => (
                  <th key={i} className="px-5 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2d3e]">
              {accounts.map(acc => (
                <tr key={acc.id} className="hover:bg-[#252840] transition-colors">
                  <td className="px-5 py-3 text-slate-200 font-mono text-xs">{acc.email}</td>
                  <td className="px-5 py-3 text-slate-400 text-xs">{acc.quota_mb} MB</td>
                  <td className="px-5 py-3">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />{acc.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => { setNewPass(""); setModal({ type: "password", account: acc }); }}
                        className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
                      >Password</button>
                      <span className="text-slate-700">·</span>
                      <button
                        onClick={() => { setQuotaVal(acc.quota_mb); setModal({ type: "quota", account: acc }); }}
                        className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
                      >Quota</button>
                      <span className="text-slate-700">·</span>
                      <button
                        onClick={() => setModal({ type: "deleteAccount", account: acc })}
                        className="text-xs text-red-500 hover:text-red-400 transition-colors"
                      >Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Forwarders ── */}
      <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#2a2d3e]">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Forwarders &amp; Catch-All ({forwarders.length})
          </h3>
        </div>

        {/* Add forwarder form */}
        <form onSubmit={handleCreateForwarder} className="px-5 py-4 border-b border-[#2a2d3e] space-y-3">
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={fwdCatchAll}
                onChange={e => setFwdCatchAll(e.target.checked)}
                className="w-4 h-4 accent-blue-500"
              />
              <span className="text-xs text-slate-400">Catch-all (@{domainName})</span>
            </label>
          </div>
          <div className="flex gap-2">
            {!fwdCatchAll && (
              <input
                type="text"
                value={fwdSource}
                onChange={e => setFwdSource(e.target.value)}
                placeholder={`source@${domainName}`}
                required={!fwdCatchAll}
                className="flex-1 px-3 py-2 rounded-lg bg-[#0f1117] border border-[#2a2d3e] text-slate-200 text-xs placeholder-slate-600 focus:outline-none focus:border-blue-500/60 transition-colors"
              />
            )}
            <input
              type="text"
              value={fwdDest}
              onChange={e => setFwdDest(e.target.value)}
              placeholder="destination@example.com"
              required
              className="flex-1 px-3 py-2 rounded-lg bg-[#0f1117] border border-[#2a2d3e] text-slate-200 text-xs placeholder-slate-600 focus:outline-none focus:border-blue-500/60 transition-colors"
            />
            <button
              type="submit"
              disabled={actionLoading}
              className="px-3 py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-400 text-xs font-medium transition-colors disabled:opacity-50"
            >
              Add
            </button>
          </div>
        </form>

        {forwarders.length === 0 ? (
          <div className="px-5 py-6 text-center text-slate-600 text-sm">No forwarders configured.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2d3e]">
                {["Source", "Destination", "Type", ""].map((h, i) => (
                  <th key={i} className="px-5 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2d3e]">
              {forwarders.map(fwd => (
                <tr key={fwd.id} className="hover:bg-[#252840] transition-colors">
                  <td className="px-5 py-3 text-slate-300 font-mono text-xs">{fwd.source}</td>
                  <td className="px-5 py-3 text-slate-400 text-xs">{fwd.destination}</td>
                  <td className="px-5 py-3">
                    {fwd.is_catch_all && (
                      <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-purple-500/15 text-purple-400 border border-purple-500/20">
                        catch-all
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      onClick={() => setModal({ type: "deleteForwarder", forwarder: fwd })}
                      className="text-xs text-red-500 hover:text-red-400 transition-colors"
                    >Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── IMAP/SMTP Config ── */}
      {emailConfig && (
        <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] p-5">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">
            Mail Client Settings
          </h3>
          <div className="grid grid-cols-2 gap-x-8 gap-y-3">
            {[
              { label: "IMAP Server", value: emailConfig.imap_host },
              { label: "IMAP Port",   value: `${emailConfig.imap_port} (SSL)` },
              { label: "SMTP Server", value: emailConfig.smtp_host },
              { label: "SMTP Port",   value: `${emailConfig.smtp_port} (STARTTLS)` },
              { label: "Username",    value: "Your full email address" },
            ].map(row => (
              <div key={row.label} className="flex justify-between col-span-1">
                <span className="text-xs text-slate-500">{row.label}</span>
                <span className="text-xs text-slate-300 font-mono">{row.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Modals ── */}

      {/* Create account */}
      {modal?.type === "create" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e2130] border border-[#2a2d3e] rounded-xl p-6 w-full max-w-sm shadow-2xl">
            <h2 className="text-base font-semibold text-slate-100 mb-4">Create Email Account</h2>
            <form onSubmit={handleCreateAccount} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Username</label>
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={newUsername}
                    onChange={e => setNewUsername(e.target.value)}
                    required
                    placeholder="info"
                    className="flex-1 px-3 py-2 rounded-lg bg-[#0f1117] border border-[#2a2d3e] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500/60 transition-colors"
                  />
                  <span className="text-slate-500 text-sm">@{domainName}</span>
                </div>
                {newUsername && (
                  <p className="text-xs text-slate-500 mt-1">{newUsername}@{domainName}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[#0f1117] border border-[#2a2d3e] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500/60 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Quota (MB)</label>
                <input
                  type="number"
                  min={50}
                  value={newQuota}
                  onChange={e => setNewQuota(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#0f1117] border border-[#2a2d3e] text-slate-200 text-sm focus:outline-none focus:border-blue-500/60 transition-colors"
                />
              </div>
              {actionError && <p className="text-xs text-red-400">{actionError}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setModal(null)} className="flex-1 px-4 py-2 rounded-lg text-slate-400 hover:text-slate-200 text-sm transition-colors">Cancel</button>
                <button type="submit" disabled={actionLoading} className="flex-1 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium transition-colors">
                  {actionLoading ? "Creating…" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change password */}
      {modal?.type === "password" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e2130] border border-[#2a2d3e] rounded-xl p-6 w-full max-w-sm shadow-2xl">
            <h2 className="text-base font-semibold text-slate-100 mb-1">Change Password</h2>
            <p className="text-xs text-slate-500 mb-4">{modal.account.email}</p>
            <form onSubmit={e => handleChangePassword(e, modal.account.id)} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">New Password</label>
                <input
                  type="password"
                  value={newPass}
                  onChange={e => setNewPass(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[#0f1117] border border-[#2a2d3e] text-slate-200 text-sm focus:outline-none focus:border-blue-500/60 transition-colors"
                />
              </div>
              {actionError && <p className="text-xs text-red-400">{actionError}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setModal(null)} className="flex-1 px-4 py-2 rounded-lg text-slate-400 hover:text-slate-200 text-sm transition-colors">Cancel</button>
                <button type="submit" disabled={actionLoading} className="flex-1 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium transition-colors">
                  {actionLoading ? "Updating…" : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change quota */}
      {modal?.type === "quota" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e2130] border border-[#2a2d3e] rounded-xl p-6 w-full max-w-sm shadow-2xl">
            <h2 className="text-base font-semibold text-slate-100 mb-1">Change Quota</h2>
            <p className="text-xs text-slate-500 mb-4">{modal.account.email}</p>
            <form onSubmit={e => handleChangeQuota(e, modal.account.id)} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Quota (MB)</label>
                <input
                  type="number"
                  min={50}
                  value={quotaVal}
                  onChange={e => setQuotaVal(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#0f1117] border border-[#2a2d3e] text-slate-200 text-sm focus:outline-none focus:border-blue-500/60 transition-colors"
                />
              </div>
              {actionError && <p className="text-xs text-red-400">{actionError}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setModal(null)} className="flex-1 px-4 py-2 rounded-lg text-slate-400 hover:text-slate-200 text-sm transition-colors">Cancel</button>
                <button type="submit" disabled={actionLoading} className="flex-1 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium transition-colors">
                  {actionLoading ? "Updating…" : "Update Quota"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete account confirm */}
      {modal?.type === "deleteAccount" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e2130] border border-[#2a2d3e] rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-base font-semibold text-slate-100 mb-2">Delete Email Account</h2>
            <p className="text-sm text-slate-400 mb-1">
              Delete <span className="text-slate-200 font-mono text-xs">{modal.account.email}</span>?
            </p>
            <p className="text-xs text-red-400/80 mb-5">
              This permanently deletes the mailbox and all messages. This cannot be undone.
            </p>
            {actionError && <p className="text-xs text-red-400 mb-3">{actionError}</p>}
            <div className="flex gap-3 justify-end">
              <button onClick={() => setModal(null)} className="px-4 py-2 rounded-lg text-slate-400 hover:text-slate-200 text-sm transition-colors">Cancel</button>
              <button
                onClick={() => handleDeleteAccount(modal.account)}
                disabled={actionLoading}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-medium transition-colors"
              >
                {actionLoading ? "Deleting…" : "Delete Account"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete forwarder confirm */}
      {modal?.type === "deleteForwarder" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e2130] border border-[#2a2d3e] rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-base font-semibold text-slate-100 mb-2">Delete Forwarder</h2>
            <p className="text-sm text-slate-400 mb-5">
              Delete forwarder from <span className="text-slate-200 font-mono text-xs">{modal.forwarder.source}</span>?
            </p>
            {actionError && <p className="text-xs text-red-400 mb-3">{actionError}</p>}
            <div className="flex gap-3 justify-end">
              <button onClick={() => setModal(null)} className="px-4 py-2 rounded-lg text-slate-400 hover:text-slate-200 text-sm transition-colors">Cancel</button>
              <button
                onClick={() => handleDeleteForwarder(modal.forwarder)}
                disabled={actionLoading}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-medium transition-colors"
              >
                {actionLoading ? "Deleting…" : "Delete Forwarder"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DomainDetailPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const [domain, setDomain] = useState<Domain | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>(
    (searchParams.get("tab") as Tab) ?? "overview"
  );

  useEffect(() => {
    api.get<{ success: boolean; data: Domain }>(`/domains/${id}`)
      .then(r => setDomain(r.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-64">
        <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!domain) {
    return (
      <div className="p-8">
        <p className="text-slate-500 text-sm">Domain not found.</p>
        <Link href="/domains" className="text-blue-400 text-sm mt-2 block hover:underline">
          ← Back to Domains
        </Link>
      </div>
    );
  }

  return (
    <div className="p-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-slate-500 mb-6">
        <Link href="/domains" className="hover:text-slate-300 transition-colors">Domains</Link>
        <span>/</span>
        <span className="text-slate-300">{domain.name}</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
            <svg className="w-5 h-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-100">{domain.name}</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Added {new Date(domain.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>
        <Badge variant={DOMAIN_STATUS_VARIANT[domain.status] ?? "gray"}>
          {domain.status}
        </Badge>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[#2a2d3e] mb-6">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
              tab === t.id
                ? "text-blue-400 border-blue-500"
                : "text-slate-500 border-transparent hover:text-slate-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] p-5">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">
              Domain Info
            </h3>
            <dl className="space-y-3.5">
              <div className="flex justify-between items-center">
                <dt className="text-sm text-slate-500">Status</dt>
                <dd><Badge variant={DOMAIN_STATUS_VARIANT[domain.status] ?? "gray"}>{domain.status}</Badge></dd>
              </div>
              <div className="flex justify-between items-center">
                <dt className="text-sm text-slate-500">Disk Usage</dt>
                <dd className="text-sm text-slate-300">
                  {domain.disk_used_mb > 0 ? `${domain.disk_used_mb} MB` : "< 1 MB"}
                </dd>
              </div>
              <div className="flex justify-between items-start gap-4">
                <dt className="text-sm text-slate-500 flex-shrink-0">Web Root</dt>
                <dd className="text-sm text-slate-300 font-mono text-right break-all">
                  {domain.web_root || `/var/www/${domain.name}`}
                </dd>
              </div>
              <div className="flex justify-between items-center">
                <dt className="text-sm text-slate-500">Added</dt>
                <dd className="text-sm text-slate-300">{new Date(domain.created_at).toLocaleString()}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] p-5">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">Manage</h3>
            <div className="space-y-1">
              {(["ssl", "wordpress", "email", "dns"] as Tab[]).map(t => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-[#252840] text-slate-400 hover:text-slate-200 transition-colors text-sm"
                >
                  <span>{t === "ssl" ? "SSL Certificate" : t === "dns" ? "DNS Records" : t.charAt(0).toUpperCase() + t.slice(1)}</span>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "ssl" && (
        <SSLTab domainId={domain.id} domainName={domain.name} />
      )}

      {tab === "wordpress" && (
        <WordPressTab domainId={domain.id} domainName={domain.name} />
      )}

      {tab === "email" && (
        <EmailTab domainId={domain.id} domainName={domain.name} />
      )}

      {tab === "dns" && (
        <DNSTab domainId={domain.id} domainName={domain.name} />
      )}
    </div>
  );
}
