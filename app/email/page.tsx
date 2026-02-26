"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import api from "@/lib/api";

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

interface MailServerStatus {
  postfix: boolean;
  dovecot: boolean;
  spam_assassin: boolean;
  dkim: boolean;
  installed: boolean;
}

interface InstallProgress {
  running: boolean;
  done: boolean;
  error?: string;
  logs: string[];
}

export default function EmailPage() {
  const [accounts, setAccounts] = useState<EmailAccount[]>([]);
  const [mailStatus, setMailStatus] = useState<MailServerStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusLoading, setStatusLoading] = useState(true);

  // Install wizard state
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [installOpts, setInstallOpts] = useState({ spam_assassin: false, dkim: false });
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState<InstallProgress | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const logsEndRef = useRef<HTMLDivElement | null>(null);

  const loadAccounts = useCallback(() => {
    setLoading(true);
    api.get<{ success: boolean; data: EmailAccount[] }>("/email")
      .then(r => setAccounts(r.data.data ?? []))
      .catch(() => setAccounts([]))
      .finally(() => setLoading(false));
  }, []);

  const loadMailStatus = useCallback(() => {
    setStatusLoading(true);
    api.get<{ success: boolean; data: MailServerStatus }>("/email/mail-server/status")
      .then(r => setMailStatus(r.data.data))
      .catch(() => setMailStatus(null))
      .finally(() => setStatusLoading(false));
  }, []);

  useEffect(() => {
    loadAccounts();
    loadMailStatus();
  }, [loadAccounts, loadMailStatus]);

  // Auto-scroll logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [progress?.logs]);

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const startInstall = async () => {
    setInstalling(true);
    setProgress({ running: true, done: false, logs: [] });
    try {
      await api.post("/email/mail-server/install", installOpts);
    } catch {
      setInstalling(false);
      return;
    }

    // Poll for progress every 2 seconds
    pollRef.current = setInterval(async () => {
      try {
        const r = await api.get<{ success: boolean; data: InstallProgress }>(
          "/email/mail-server/install/progress"
        );
        const p = r.data.data;
        setProgress(p);
        if (p.done) {
          stopPolling();
          setInstalling(false);
          if (!p.error) {
            loadMailStatus();
          }
        }
      } catch {
        stopPolling();
        setInstalling(false);
      }
    }, 2000);
  };

  useEffect(() => () => stopPolling(), []);

  const closeInstallModal = () => {
    if (!installing) {
      setShowInstallModal(false);
      setProgress(null);
      setInstallOpts({ spam_assassin: false, dkim: false });
    }
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Email Accounts</h1>
          <p className="text-sm text-slate-500 mt-1">
            {accounts.length} account{accounts.length !== 1 ? "s" : ""} across all domains
          </p>
        </div>
      </div>

      {/* Mail server status banner */}
      {!statusLoading && (
        <div className="mb-6">
          {mailStatus?.installed ? (
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span className="text-sm text-emerald-400 font-medium">Postfix + Dovecot active</span>
              {mailStatus.spam_assassin && (
                <span className="text-xs text-slate-500">· SpamAssassin</span>
              )}
              {mailStatus.dkim && (
                <span className="text-xs text-slate-500">· OpenDKIM</span>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between px-5 py-4 rounded-xl border border-amber-500/25 bg-amber-500/5">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-amber-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
                <div>
                  <p className="text-sm text-amber-300 font-medium">No mail server detected</p>
                  <p className="text-xs text-slate-500 mt-0.5">Postfix and Dovecot are not installed or not running on this server.</p>
                </div>
              </div>
              <button
                onClick={() => setShowInstallModal(true)}
                className="shrink-0 ml-4 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium transition-colors"
              >
                Install Mail Server
              </button>
            </div>
          )}
        </div>
      )}

      {/* Accounts table */}
      <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#2a2d3e]">
              {["Email Address", "Domain", "Quota", "Status", "Created"].map((h, i) => (
                <th key={i} className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2a2d3e]">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-600 text-sm">
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                    Loading…
                  </div>
                </td>
              </tr>
            ) : accounts.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-slate-600 text-sm">
                  No email accounts yet.{" "}
                  <a href="/domains" className="text-blue-400 hover:underline">
                    Go to a domain
                  </a>{" "}
                  and open the Email tab to create one.
                </td>
              </tr>
            ) : (
              accounts.map(account => (
                <tr key={account.id} className="hover:bg-[#252840] transition-colors">
                  <td className="px-5 py-3.5 text-slate-200 font-mono text-xs">{account.email}</td>
                  <td className="px-5 py-3.5 text-slate-400">{account.domain_name}</td>
                  <td className="px-5 py-3.5 text-slate-400">{account.quota_mb} MB</td>
                  <td className="px-5 py-3.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      {account.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-slate-500 text-xs">
                    {new Date(account.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Install Wizard Modal */}
      {showInstallModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e2130] border border-[#2a2d3e] rounded-xl w-full max-w-lg shadow-2xl">
            <div className="px-6 py-5 border-b border-[#2a2d3e]">
              <h2 className="text-lg font-semibold text-slate-100">Install Mail Server</h2>
              <p className="text-sm text-slate-400 mt-1">
                Installs and configures Postfix + Dovecot for virtual mailbox hosting.
              </p>
            </div>

            <div className="px-6 py-5 space-y-4">
              {/* Options — only shown before install starts */}
              {!progress && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Optional components</p>
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={installOpts.spam_assassin}
                      onChange={e => setInstallOpts(o => ({ ...o, spam_assassin: e.target.checked }))}
                      className="mt-0.5 w-4 h-4 accent-blue-500"
                    />
                    <div>
                      <p className="text-sm text-slate-300 font-medium">SpamAssassin</p>
                      <p className="text-xs text-slate-500">Spam filtering for incoming mail</p>
                    </div>
                  </label>
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={installOpts.dkim}
                      onChange={e => setInstallOpts(o => ({ ...o, dkim: e.target.checked }))}
                      className="mt-0.5 w-4 h-4 accent-blue-500"
                    />
                    <div>
                      <p className="text-sm text-slate-300 font-medium">OpenDKIM</p>
                      <p className="text-xs text-slate-500">DKIM email signing for improved deliverability</p>
                    </div>
                  </label>
                </div>
              )}

              {/* Progress log */}
              {progress && (
                <div>
                  <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-2">
                    Installation log
                  </p>
                  <div className="bg-[#0f1117] rounded-lg border border-[#2a2d3e] p-3 h-56 overflow-y-auto font-mono text-xs text-slate-400 space-y-0.5">
                    {progress.logs.length === 0 ? (
                      <span className="text-slate-600">Starting…</span>
                    ) : (
                      progress.logs.map((line, i) => (
                        <div
                          key={i}
                          className={
                            line.startsWith("ERROR") || line.startsWith("FAILED")
                              ? "text-red-400"
                              : line.startsWith("OK:")
                              ? "text-emerald-400"
                              : line.startsWith(">>>")
                              ? "text-blue-400"
                              : "text-slate-400"
                          }
                        >
                          {line}
                        </div>
                      ))
                    )}
                    <div ref={logsEndRef} />
                  </div>
                  {progress.done && !progress.error && (
                    <p className="mt-2 text-sm text-emerald-400 font-medium">Installation complete!</p>
                  )}
                  {progress.error && (
                    <p className="mt-2 text-sm text-red-400">Error: {progress.error}</p>
                  )}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#2a2d3e] flex justify-end gap-3">
              {progress?.done ? (
                <button
                  onClick={closeInstallModal}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors"
                >
                  Done
                </button>
              ) : (
                <>
                  <button
                    onClick={closeInstallModal}
                    disabled={installing}
                    className="px-4 py-2 rounded-lg text-slate-400 hover:text-slate-200 text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={startInstall}
                    disabled={installing}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors flex items-center gap-2"
                  >
                    {installing && (
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    )}
                    {installing ? "Installing…" : "Install Mail Server"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
