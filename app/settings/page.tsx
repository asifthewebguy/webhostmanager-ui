"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { getStoredUser } from "@/lib/auth";

/* ─── Types ─────────────────────────────────────────────────────────────── */

interface SettingItem {
  key: string;
  value: string;
  is_encrypted: boolean;
  is_set: boolean;
}

interface ChannelConfig {
  event_type: string;
  channel: string;
  enabled: boolean;
}

interface ProxyStatus {
  type: string;
  status: string;
}

/* ─── Helpers ────────────────────────────────────────────────────────────── */

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden mb-6">
      <div className="px-6 py-4 border-b border-[#2a2d3e]">
        <h2 className="text-sm font-semibold text-slate-300">{title}</h2>
      </div>
      <div className="px-6 py-5">{children}</div>
    </div>
  );
}

function Field({
  label, value, onChange, type = "text", placeholder, hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  hint?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-400 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-[#0f1117] border border-[#2a2d3e] rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/60 transition-colors"
      />
      {hint && <p className="mt-1 text-[11px] text-slate-600">{hint}</p>}
    </div>
  );
}

function SaveBtn({ saving, onClick }: { saving: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={saving}
      className="mt-4 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium transition-colors"
    >
      {saving ? "Saving…" : "Save"}
    </button>
  );
}

function Toast({ msg, ok }: { msg: string; ok: boolean }) {
  return (
    <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg text-sm font-medium shadow-lg border ${
      ok ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
         : "bg-red-500/10 border-red-500/30 text-red-400"
    }`}>
      {msg}
    </div>
  );
}

/* ─── Main Page ──────────────────────────────────────────────────────────── */

export default function SettingsPage() {
  const router = useRouter();
  const user = getStoredUser();

  const [settings, setSettings] = useState<Record<string, SettingItem>>({});
  const [channelConfig, setChannelConfig] = useState<ChannelConfig[]>([]);
  const [proxyStatus, setProxyStatus] = useState<ProxyStatus | null>(null);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  // Field state
  const [cfToken, setCfToken]     = useState("");
  const [cfZone, setCfZone]       = useState("");
  const [cfAccount, setCfAccount] = useState("");

  const [smtpHost, setSmtpHost]     = useState("");
  const [smtpPort, setSmtpPort]     = useState("");
  const [smtpUser, setSmtpUser]     = useState("");
  const [smtpPass, setSmtpPass]     = useState("");
  const [smtpFrom, setSmtpFrom]     = useState("");

  const [slackUrl, setSlackUrl]     = useState("");
  const [discordUrl, setDiscordUrl] = useState("");

  const [currentPw, setCurrentPw]   = useState("");
  const [newPw, setNewPw]           = useState("");
  const [confirmPw, setConfirmPw]   = useState("");

  // Saving flags
  const [savingCf, setSavingCf]         = useState(false);
  const [savingSmtp, setSavingSmtp]     = useState(false);
  const [savingWebhooks, setSavingWebhooks] = useState(false);
  const [restarting, setRestarting]     = useState(false);
  const [changingPw, setChangingPw]     = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [testingSlack, setTestingSlack] = useState(false);
  const [testingDiscord, setTestingDiscord] = useState(false);

  // Redirect if not admin
  useEffect(() => {
    if (user && user.role !== "super_admin" && user.role !== "admin") {
      router.replace("/dashboard");
    }
  }, [user, router]);

  const showToast = (msg: string, ok: boolean) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  };

  const load = useCallback(async () => {
    try {
      const [sRes, cRes, pRes] = await Promise.all([
        api.get<{ success: boolean; data: SettingItem[] }>("/settings"),
        api.get<{ success: boolean; data: ChannelConfig[] }>("/notifications/config"),
        api.get<{ success: boolean; data: ProxyStatus }>("/server/proxy/status"),
      ]);
      const map: Record<string, SettingItem> = {};
      for (const s of sRes.data.data ?? []) map[s.key] = s;
      setSettings(map);
      setChannelConfig(cRes.data.data ?? []);
      setProxyStatus(pRes.data.data ?? null);

      // Pre-fill plaintext fields
      setCfZone(map["cloudflare.zone_id"]?.value ?? "");
      setCfAccount(map["cloudflare.account_id"]?.value ?? "");
      setSmtpHost(map["smtp.host"]?.value ?? "");
      setSmtpPort(map["smtp.port"]?.value ?? "");
      setSmtpUser(map["smtp.user"]?.value ?? "");
      setSmtpFrom(map["smtp.from"]?.value ?? "");
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { load(); }, [load]);

  /* ── PUT helper ───────────────────────────────────────────────────────── */
  const putSetting = async (key: string, value: string) => {
    await api.put("/settings", { key, value });
  };

  /* ── Section savers ───────────────────────────────────────────────────── */
  const saveCf = async () => {
    setSavingCf(true);
    try {
      await Promise.all([
        cfToken   ? putSetting("cloudflare.api_token",   cfToken)   : Promise.resolve(),
        putSetting("cloudflare.zone_id",    cfZone),
        putSetting("cloudflare.account_id", cfAccount),
      ]);
      setCfToken("");
      showToast("Cloudflare settings saved", true);
    } catch { showToast("Failed to save Cloudflare settings", false); }
    setSavingCf(false);
  };

  const saveSmtp = async () => {
    setSavingSmtp(true);
    try {
      await Promise.all([
        putSetting("smtp.host", smtpHost),
        putSetting("smtp.port", smtpPort),
        putSetting("smtp.user", smtpUser),
        putSetting("smtp.from", smtpFrom),
        smtpPass ? putSetting("smtp.password", smtpPass) : Promise.resolve(),
      ]);
      setSmtpPass("");
      showToast("SMTP settings saved", true);
    } catch { showToast("Failed to save SMTP settings", false); }
    setSavingSmtp(false);
  };

  const saveWebhooks = async () => {
    setSavingWebhooks(true);
    try {
      await Promise.all([
        slackUrl   ? putSetting("notifications.slack_webhook",   slackUrl)   : Promise.resolve(),
        discordUrl ? putSetting("notifications.discord_webhook", discordUrl) : Promise.resolve(),
      ]);
      setSlackUrl("");
      setDiscordUrl("");
      showToast("Webhooks saved", true);
    } catch { showToast("Failed to save webhooks", false); }
    setSavingWebhooks(false);
  };

  const testChannel = async (
    channel: string,
    setLoading: (b: boolean) => void,
  ) => {
    setLoading(true);
    try {
      await api.post(`/notifications/test/${channel}`);
      showToast(`Test notification sent to ${channel}`, true);
    } catch { showToast(`${channel} test failed`, false); }
    setLoading(false);
  };

  const toggleChannel = async (eventType: string, channel: string, enabled: boolean) => {
    setChannelConfig(prev =>
      prev.map(c => c.event_type === eventType && c.channel === channel ? { ...c, enabled } : c)
    );
    try {
      await api.put("/notifications/config", { event_type: eventType, channel, enabled });
    } catch {
      // revert
      setChannelConfig(prev =>
        prev.map(c => c.event_type === eventType && c.channel === channel ? { ...c, enabled: !enabled } : c)
      );
      showToast("Failed to update channel config", false);
    }
  };

  const restartProxy = async () => {
    if (!confirm("Restart the reverse proxy? This will briefly interrupt traffic.")) return;
    setRestarting(true);
    try {
      await api.post("/server/proxy/restart");
      showToast("Proxy restarted successfully", true);
      load();
    } catch { showToast("Failed to restart proxy", false); }
    setRestarting(false);
  };

  const changePassword = async () => {
    if (newPw !== confirmPw) { showToast("New passwords do not match", false); return; }
    if (newPw.length < 8)    { showToast("New password must be at least 8 characters", false); return; }
    if (newPw === currentPw) { showToast("New password must differ from current", false); return; }
    setChangingPw(true);
    try {
      await api.patch("/auth/password", { current_password: currentPw, new_password: newPw });
      setCurrentPw(""); setNewPw(""); setConfirmPw("");
      showToast("Password changed successfully", true);
    } catch (e: unknown) {
      const status = (e as { response?: { status?: number } })?.response?.status;
      showToast(status === 401 ? "Current password is incorrect" : "Failed to change password", false);
    }
    setChangingPw(false);
  };

  /* ── Channel Config table helpers ─────────────────────────────────────── */
  const EVENT_TYPES = [...new Set(channelConfig.map(c => c.event_type))].sort();
  const CHANNELS = ["in_app", "email", "slack", "discord"];

  const isEnabled = (eventType: string, channel: string) =>
    channelConfig.find(c => c.event_type === eventType && c.channel === channel)?.enabled ?? false;

  /* ─────────────────────────────────────────────────────────────────────── */
  return (
    <div className="p-8 max-w-3xl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-100">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Manage API credentials, integrations, and system settings</p>
      </div>

      {/* ── 1. Cloudflare ─────────────────────────────────────────────── */}
      <SectionCard title="Cloudflare API">
        <div className="space-y-4">
          <Field
            label="API Token"
            value={cfToken}
            onChange={setCfToken}
            type="password"
            placeholder={settings["cloudflare.api_token"]?.is_set ? "••••••••  (leave blank to keep current)" : "Enter Cloudflare API token"}
            hint={settings["cloudflare.api_token"]?.is_set ? "Token is saved — leave blank to keep it unchanged" : undefined}
          />
          <Field label="Zone ID"     value={cfZone}    onChange={setCfZone} />
          <Field label="Account ID"  value={cfAccount} onChange={setCfAccount} />
        </div>
        <SaveBtn saving={savingCf} onClick={saveCf} />
      </SectionCard>

      {/* ── 2. SMTP Email ─────────────────────────────────────────────── */}
      <SectionCard title="SMTP Email">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Host"      value={smtpHost} onChange={setSmtpHost} />
          <Field label="Port"      value={smtpPort} onChange={setSmtpPort} type="number" placeholder="587" />
          <Field label="Username"  value={smtpUser} onChange={setSmtpUser} />
          <Field
            label="Password"
            value={smtpPass}
            onChange={setSmtpPass}
            type="password"
            placeholder={settings["smtp.password"]?.is_set ? "••••••••  (leave blank to keep current)" : "Enter SMTP password"}
          />
          <div className="col-span-2">
            <Field label="From Address" value={smtpFrom} onChange={setSmtpFrom} placeholder="noreply@example.com" />
          </div>
        </div>
        <div className="flex items-center gap-3 mt-4">
          <SaveBtn saving={savingSmtp} onClick={saveSmtp} />
          <button
            onClick={() => testChannel("email", setTestingEmail)}
            disabled={testingEmail}
            className="px-4 py-2 rounded-lg border border-[#2a2d3e] text-sm text-slate-400 hover:text-slate-200 hover:border-slate-500 disabled:opacity-50 transition-colors"
          >
            {testingEmail ? "Sending…" : "Send test email"}
          </button>
        </div>
      </SectionCard>

      {/* ── 3. Webhooks ───────────────────────────────────────────────── */}
      <SectionCard title="Webhooks">
        <div className="space-y-4">
          <div>
            <Field
              label="Slack Webhook URL"
              value={slackUrl}
              onChange={setSlackUrl}
              type="password"
              placeholder={settings["notifications.slack_webhook"]?.is_set ? "••••••••  (leave blank to keep current)" : "https://hooks.slack.com/…"}
            />
            <button
              onClick={() => testChannel("slack", setTestingSlack)}
              disabled={testingSlack || !settings["notifications.slack_webhook"]?.is_set}
              className="mt-2 text-xs text-blue-400 hover:text-blue-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {testingSlack ? "Sending…" : "Test Slack →"}
            </button>
          </div>
          <div>
            <Field
              label="Discord Webhook URL"
              value={discordUrl}
              onChange={setDiscordUrl}
              type="password"
              placeholder={settings["notifications.discord_webhook"]?.is_set ? "••••••••  (leave blank to keep current)" : "https://discord.com/api/webhooks/…"}
            />
            <button
              onClick={() => testChannel("discord", setTestingDiscord)}
              disabled={testingDiscord || !settings["notifications.discord_webhook"]?.is_set}
              className="mt-2 text-xs text-blue-400 hover:text-blue-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {testingDiscord ? "Sending…" : "Test Discord →"}
            </button>
          </div>
        </div>
        <SaveBtn saving={savingWebhooks} onClick={saveWebhooks} />
      </SectionCard>

      {/* ── 4. Notification Channel Config ────────────────────────────── */}
      <SectionCard title="Notification Channels">
        {EVENT_TYPES.length === 0 ? (
          <p className="text-sm text-slate-600">No channel configuration found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th className="pb-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Event</th>
                  {CHANNELS.map(ch => (
                    <th key={ch} className="pb-3 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">
                      {ch.replace("_", " ")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2a2d3e]">
                {EVENT_TYPES.map(eventType => (
                  <tr key={eventType}>
                    <td className="py-3 pr-4 text-slate-400 font-mono text-xs">{eventType}</td>
                    {CHANNELS.map(ch => (
                      <td key={ch} className="py-3 text-center">
                        <button
                          onClick={() => toggleChannel(eventType, ch, !isEnabled(eventType, ch))}
                          className={`w-9 h-5 rounded-full transition-colors relative ${
                            isEnabled(eventType, ch) ? "bg-blue-600" : "bg-[#2a2d3e]"
                          }`}
                        >
                          <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                            isEnabled(eventType, ch) ? "translate-x-4" : "translate-x-0.5"
                          }`} />
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* ── 5. Reverse Proxy ──────────────────────────────────────────── */}
      <SectionCard title="Reverse Proxy">
        {proxyStatus ? (
          <div className="flex items-center gap-6">
            <div>
              <p className="text-xs text-slate-500 mb-1">Type</p>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-300 border border-slate-500/20 uppercase">
                {proxyStatus.type || "unknown"}
              </span>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">Status</p>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                proxyStatus.status === "running"
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                  : "bg-red-500/10 text-red-400 border-red-500/20"
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${
                  proxyStatus.status === "running" ? "bg-emerald-400" : "bg-red-400"
                }`} />
                {proxyStatus.status}
              </span>
            </div>
            <div className="ml-auto">
              <button
                onClick={restartProxy}
                disabled={restarting}
                className="px-4 py-2 rounded-lg bg-amber-600/20 border border-amber-500/30 text-amber-400 hover:bg-amber-600/30 disabled:opacity-50 text-sm font-medium transition-colors"
              >
                {restarting ? "Restarting…" : "Restart Proxy"}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-600">Proxy status unavailable.</p>
        )}
      </SectionCard>

      {/* ── 6. Change Password ────────────────────────────────────────── */}
      <SectionCard title="Change Password">
        <div className="space-y-4 max-w-sm">
          <Field label="Current Password" value={currentPw} onChange={setCurrentPw} type="password" />
          <Field label="New Password (min 8 chars)" value={newPw} onChange={setNewPw} type="password" />
          <Field label="Confirm New Password" value={confirmPw} onChange={setConfirmPw} type="password" />
        </div>
        <button
          onClick={changePassword}
          disabled={changingPw || !currentPw || !newPw || !confirmPw}
          className="mt-4 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium transition-colors"
        >
          {changingPw ? "Updating…" : "Change Password"}
        </button>
      </SectionCard>

      {toast && <Toast msg={toast.msg} ok={toast.ok} />}
    </div>
  );
}
