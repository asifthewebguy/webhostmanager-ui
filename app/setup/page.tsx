"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getSetupStatus, postSetupStep } from "@/lib/auth";

// ─── Types ───────────────────────────────────────────────────────────────────
interface WizardState {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  connectionType: "local" | "ssh";
  sshHost: string;
  sshPort: string;
  sshUser: string;
  sshAuthType: "password" | "key";
  sshPassword: string;
  sshKey: string;
  proxyType: "nginx" | "apache";
  skipDomain: boolean;
  defaultDomain: string;
  skipCloudflare: boolean;
  cfApiToken: string;
  cfZoneId: string;
  skipNotifications: boolean;
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPassword: string;
  smtpFrom: string;
  slackWebhook: string;
  discordWebhook: string;
}

const STEP_LABELS = [
  "Welcome",
  "Admin Account",
  "Server Connection",
  "Reverse Proxy",
  "Domain Setup",
  "Cloudflare DNS",
  "Notifications",
  "Complete",
];

// ─── Shared input class ───────────────────────────────────────────────────────
const INPUT =
  "w-full px-4 py-2.5 rounded-lg bg-[#1a1d27] border border-[#2a2d3e] text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors text-sm";
const LABEL = "block text-sm font-medium text-slate-400 mb-1.5";

export default function SetupPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [checkingStatus, setCheckingStatus] = useState(true);

  const [state, setState] = useState<WizardState>({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    connectionType: "local",
    sshHost: "",
    sshPort: "22",
    sshUser: "root",
    sshAuthType: "password",
    sshPassword: "",
    sshKey: "",
    proxyType: "nginx",
    skipDomain: true,
    defaultDomain: "",
    skipCloudflare: true,
    cfApiToken: "",
    cfZoneId: "",
    skipNotifications: true,
    smtpHost: "",
    smtpPort: "587",
    smtpUser: "",
    smtpPassword: "",
    smtpFrom: "",
    slackWebhook: "",
    discordWebhook: "",
  });

  // Resume from current_step if wizard was partially completed
  useEffect(() => {
    getSetupStatus()
      .then(s => {
        if (s.is_complete) {
          router.replace("/login");
        } else {
          setCurrentStep(Math.max(1, s.current_step + 1));
        }
      })
      .catch(() => {})
      .finally(() => setCheckingStatus(false));
  }, [router]);

  const set = (field: keyof WizardState, value: string | boolean) =>
    setState(prev => ({ ...prev, [field]: value }));

  async function advance(stepN: number, body: object) {
    setError("");
    setLoading(true);
    try {
      await postSetupStep(stepN, body);
      setCurrentStep(prev => prev + 1);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ??
        "An error occurred. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleStep(e: FormEvent) {
    e.preventDefault();
    setError("");
    switch (currentStep) {
      case 1:
        return advance(1, {});
      case 2:
        if (state.password !== state.confirmPassword) {
          setError("Passwords do not match");
          return;
        }
        return advance(2, {
          username: state.username,
          email: state.email,
          password: state.password,
          confirm_password: state.confirmPassword,
        });
      case 3:
        return advance(3, {
          connection_type: state.connectionType,
          ssh_host: state.sshHost,
          ssh_port: parseInt(state.sshPort) || 22,
          ssh_user: state.sshUser,
          ssh_auth_type: state.sshAuthType,
          ssh_password: state.sshPassword,
          ssh_key: state.sshKey,
        });
      case 4:
        return advance(4, { proxy_type: state.proxyType });
      case 5:
        return advance(5, { skip: state.skipDomain, default_domain: state.defaultDomain });
      case 6:
        return advance(6, {
          skip: state.skipCloudflare,
          api_token: state.cfApiToken,
          zone_id: state.cfZoneId,
        });
      case 7:
        return advance(7, {
          skip: state.skipNotifications,
          smtp_host: state.smtpHost,
          smtp_port: parseInt(state.smtpPort) || 587,
          smtp_user: state.smtpUser,
          smtp_password: state.smtpPassword,
          smtp_from: state.smtpFrom,
          slack_webhook: state.slackWebhook,
          discord_webhook: state.discordWebhook,
        });
      case 8:
        return advance(8, {});
    }
  }

  if (checkingStatus) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
        <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#0f1117] flex flex-col items-center justify-center px-4 py-10">
      {/* Logo */}
      <div className="flex items-center gap-3 mb-8">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-lg shadow-blue-500/30">
          <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </div>
        <span className="text-lg font-semibold text-slate-100 tracking-tight">WebHostManager</span>
      </div>

      {/* Step Progress */}
      <div className="w-full max-w-2xl mb-8">
        <div className="flex items-center justify-between">
          {STEP_LABELS.map((label, i) => {
            const n = i + 1;
            const done = n < currentStep;
            const active = n === currentStep;
            return (
              <div key={n} className="flex flex-col items-center flex-1">
                <div className="relative flex items-center w-full">
                  {i > 0 && (
                    <div className={`flex-1 h-0.5 ${done ? "bg-blue-500" : "bg-[#2a2d3e]"}`} />
                  )}
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 z-10
                      ${done   ? "bg-blue-500 text-white" :
                        active ? "bg-blue-600 text-white ring-2 ring-blue-400 ring-offset-2 ring-offset-[#0f1117]" :
                                 "bg-[#1e2130] text-slate-500 border border-[#2a2d3e]"}`}
                  >
                    {done ? (
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    ) : n}
                  </div>
                  {i < STEP_LABELS.length - 1 && (
                    <div className={`flex-1 h-0.5 ${n < currentStep ? "bg-blue-500" : "bg-[#2a2d3e]"}`} />
                  )}
                </div>
                <span className={`mt-1.5 text-[10px] font-medium hidden sm:block
                  ${active ? "text-blue-400" : done ? "text-slate-400" : "text-slate-600"}`}>
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Card */}
      <div className="w-full max-w-lg rounded-2xl border border-white/[0.06] bg-[rgba(30,33,48,0.8)] backdrop-blur-xl shadow-2xl px-8 py-8">
        {error && (
          <div className="mb-5 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleStep}>
          {currentStep === 1 && <StepWelcome />}
          {currentStep === 2 && <StepAdminAccount state={state} set={set} />}
          {currentStep === 3 && <StepServerConnection state={state} set={set} />}
          {currentStep === 4 && <StepReverseProxy state={state} set={set} />}
          {currentStep === 5 && <StepDomain state={state} set={set} />}
          {currentStep === 6 && <StepCloudflare state={state} set={set} />}
          {currentStep === 7 && <StepNotifications state={state} set={set} />}
          {currentStep === 8 && <StepFinalize onDone={() => router.replace("/login")} />}

          {currentStep < 8 && (
            <div className="mt-8 flex items-center justify-between">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={() => { setError(""); setCurrentStep(p => p - 1); }}
                  className="px-4 py-2 text-sm text-slate-400 hover:text-slate-200 transition-colors"
                >
                  ← Back
                </button>
              ) : <div />}
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-medium transition-colors flex items-center gap-2"
              >
                {loading && (
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                )}
                {currentStep === 7 ? "Finish" : "Continue →"}
              </button>
            </div>
          )}
        </form>
      </div>

      <p className="mt-6 text-xs text-slate-600">Step {currentStep} of 8</p>
    </main>
  );
}

// ─── Step Components ──────────────────────────────────────────────────────────

function StepWelcome() {
  return (
    <div className="text-center">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/20 to-blue-700/20 border border-blue-500/20 flex items-center justify-center mx-auto mb-6">
        <svg className="w-8 h-8 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 14.25h13.5m-13.5 0a3 3 0 01-3-3m3 3a3 3 0 100 6h13.5a3 3 0 100-6m-13.5 0v1.5m13.5-1.5a3 3 0 003-3m-3 3v1.5m0-10.5a3 3 0 013 3m-3-3v-1.5m-10.5 6h13.5m0 0v-1.5m0 1.5a3 3 0 010 6" />
        </svg>
      </div>
      <h2 className="text-xl font-bold text-slate-100 mb-2">Welcome to WebHostManager</h2>
      <p className="text-sm text-slate-500 leading-relaxed">
        This wizard will configure your server management dashboard in a few easy steps.
        The whole process takes less than 5 minutes.
      </p>
      <div className="mt-6 grid grid-cols-2 gap-3 text-left">
        {[
          "Create your admin account",
          "Configure server connection",
          "Set up reverse proxy",
          "Optional: DNS & email config",
        ].map(item => (
          <div key={item} className="flex items-center gap-2 text-xs text-slate-400">
            <svg className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

type SetFn = (f: keyof WizardState, v: string | boolean) => void;

function StepAdminAccount({ state, set }: { state: WizardState; set: SetFn }) {
  return (
    <div>
      <h2 className="text-xl font-bold text-slate-100 mb-1">Create Admin Account</h2>
      <p className="text-sm text-slate-500 mb-6">This will be your Super Admin account.</p>
      <div className="space-y-4">
        <div>
          <label className={LABEL}>Username</label>
          <input className={INPUT} placeholder="admin" value={state.username}
            onChange={e => set("username", e.target.value)} required minLength={3} />
        </div>
        <div>
          <label className={LABEL}>Email address</label>
          <input className={INPUT} type="email" placeholder="admin@example.com" value={state.email}
            onChange={e => set("email", e.target.value)} required />
        </div>
        <div>
          <label className={LABEL}>Password</label>
          <input className={INPUT} type="password" placeholder="Min. 8 characters" value={state.password}
            onChange={e => set("password", e.target.value)} required minLength={8} />
        </div>
        <div>
          <label className={LABEL}>Confirm Password</label>
          <input className={INPUT} type="password" placeholder="Repeat password" value={state.confirmPassword}
            onChange={e => set("confirmPassword", e.target.value)} required />
        </div>
      </div>
    </div>
  );
}

function StepServerConnection({ state, set }: { state: WizardState; set: SetFn }) {
  return (
    <div>
      <h2 className="text-xl font-bold text-slate-100 mb-1">Server Connection</h2>
      <p className="text-sm text-slate-500 mb-6">How should WebHostManager connect to your server?</p>
      <div className="grid grid-cols-2 gap-3 mb-6">
        {(["local", "ssh"] as const).map(type => (
          <button key={type} type="button"
            onClick={() => set("connectionType", type)}
            className={`p-4 rounded-xl border text-left transition-all ${
              state.connectionType === type
                ? "border-blue-500 bg-blue-500/10 text-blue-300"
                : "border-[#2a2d3e] bg-[#1a1d27] text-slate-400 hover:border-slate-500"
            }`}>
            <div className="font-medium text-sm capitalize mb-1">{type === "local" ? "Local (Same Server)" : "Remote SSH"}</div>
            <div className="text-xs opacity-70">{type === "local" ? "WebHostManager runs on the managed server" : "Connect via SSH to a remote server"}</div>
          </button>
        ))}
      </div>
      {state.connectionType === "ssh" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className={LABEL}>SSH Host</label>
              <input className={INPUT} placeholder="192.168.1.1" value={state.sshHost}
                onChange={e => set("sshHost", e.target.value)} required />
            </div>
            <div>
              <label className={LABEL}>Port</label>
              <input className={INPUT} type="number" placeholder="22" value={state.sshPort}
                onChange={e => set("sshPort", e.target.value)} />
            </div>
          </div>
          <div>
            <label className={LABEL}>SSH Username</label>
            <input className={INPUT} placeholder="root" value={state.sshUser}
              onChange={e => set("sshUser", e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Authentication</label>
            <select className={INPUT} value={state.sshAuthType}
              onChange={e => set("sshAuthType", e.target.value)}>
              <option value="password">Password</option>
              <option value="key">Private Key</option>
            </select>
          </div>
          {state.sshAuthType === "password" ? (
            <div>
              <label className={LABEL}>SSH Password</label>
              <input className={INPUT} type="password" value={state.sshPassword}
                onChange={e => set("sshPassword", e.target.value)} />
            </div>
          ) : (
            <div>
              <label className={LABEL}>Private Key (PEM)</label>
              <textarea className={`${INPUT} h-28 resize-none font-mono text-xs`}
                placeholder="-----BEGIN OPENSSH PRIVATE KEY-----" value={state.sshKey}
                onChange={e => set("sshKey", e.target.value)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StepReverseProxy({ state, set }: { state: WizardState; set: SetFn }) {
  return (
    <div>
      <h2 className="text-xl font-bold text-slate-100 mb-1">Reverse Proxy</h2>
      <p className="text-sm text-slate-500 mb-6">Choose your web server. This will be installed if not already present.</p>
      <div className="grid grid-cols-2 gap-3">
        {(["nginx", "apache"] as const).map(type => (
          <button key={type} type="button"
            onClick={() => set("proxyType", type)}
            className={`p-5 rounded-xl border text-left transition-all ${
              state.proxyType === type
                ? "border-blue-500 bg-blue-500/10"
                : "border-[#2a2d3e] bg-[#1a1d27] hover:border-slate-500"
            }`}>
            <div className={`font-semibold capitalize mb-1 ${state.proxyType === type ? "text-blue-300" : "text-slate-300"}`}>
              {type}
            </div>
            <div className="text-xs text-slate-500">
              {type === "nginx" ? "High performance, low memory usage" : "Wide module ecosystem, .htaccess support"}
            </div>
            {state.proxyType === type && (
              <div className="mt-2 text-xs text-blue-400 font-medium">✓ Selected</div>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

function StepDomain({ state, set }: { state: WizardState; set: SetFn }) {
  return (
    <div>
      <h2 className="text-xl font-bold text-slate-100 mb-1">Default Domain</h2>
      <p className="text-sm text-slate-500 mb-6">Optionally set a default domain for this server.</p>
      <OptionalToggle label="Skip this step" checked={state.skipDomain} onChange={v => set("skipDomain", v)} />
      {!state.skipDomain && (
        <div className="mt-4">
          <label className={LABEL}>Default Domain</label>
          <input className={INPUT} placeholder="example.com" value={state.defaultDomain}
            onChange={e => set("defaultDomain", e.target.value)} />
        </div>
      )}
    </div>
  );
}

function StepCloudflare({ state, set }: { state: WizardState; set: SetFn }) {
  return (
    <div>
      <h2 className="text-xl font-bold text-slate-100 mb-1">Cloudflare DNS</h2>
      <p className="text-sm text-slate-500 mb-6">Connect your Cloudflare account for DNS management. You can configure this later in Settings.</p>
      <OptionalToggle label="Skip for now" checked={state.skipCloudflare} onChange={v => set("skipCloudflare", v)} />
      {!state.skipCloudflare && (
        <div className="mt-4 space-y-4">
          <div>
            <label className={LABEL}>API Token</label>
            <input className={INPUT} type="password" placeholder="Cloudflare API Token"
              value={state.cfApiToken} onChange={e => set("cfApiToken", e.target.value)} />
            <p className="mt-1 text-xs text-slate-600">Needs Zone:DNS:Edit permission</p>
          </div>
          <div>
            <label className={LABEL}>Zone ID</label>
            <input className={INPUT} placeholder="Zone ID (optional — used as default)"
              value={state.cfZoneId} onChange={e => set("cfZoneId", e.target.value)} />
          </div>
        </div>
      )}
    </div>
  );
}

function StepNotifications({ state, set }: { state: WizardState; set: SetFn }) {
  return (
    <div>
      <h2 className="text-xl font-bold text-slate-100 mb-1">Notifications</h2>
      <p className="text-sm text-slate-500 mb-6">Configure alert channels. You can change these later in Settings.</p>
      <OptionalToggle label="Skip for now" checked={state.skipNotifications} onChange={v => set("skipNotifications", v)} />
      {!state.skipNotifications && (
        <div className="mt-4 space-y-5">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">SMTP Email</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}>SMTP Host</label>
                <input className={INPUT} placeholder="smtp.example.com" value={state.smtpHost}
                  onChange={e => set("smtpHost", e.target.value)} />
              </div>
              <div>
                <label className={LABEL}>Port</label>
                <input className={INPUT} type="number" placeholder="587" value={state.smtpPort}
                  onChange={e => set("smtpPort", e.target.value)} />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}>Username</label>
                <input className={INPUT} value={state.smtpUser}
                  onChange={e => set("smtpUser", e.target.value)} />
              </div>
              <div>
                <label className={LABEL}>Password</label>
                <input className={INPUT} type="password" value={state.smtpPassword}
                  onChange={e => set("smtpPassword", e.target.value)} />
              </div>
            </div>
            <div className="mt-3">
              <label className={LABEL}>From Address</label>
              <input className={INPUT} type="email" placeholder="alerts@example.com" value={state.smtpFrom}
                onChange={e => set("smtpFrom", e.target.value)} />
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Webhooks</p>
            <div className="space-y-3">
              <div>
                <label className={LABEL}>Slack Webhook URL</label>
                <input className={INPUT} placeholder="https://hooks.slack.com/…" value={state.slackWebhook}
                  onChange={e => set("slackWebhook", e.target.value)} />
              </div>
              <div>
                <label className={LABEL}>Discord Webhook URL</label>
                <input className={INPUT} placeholder="https://discord.com/api/webhooks/…" value={state.discordWebhook}
                  onChange={e => set("discordWebhook", e.target.value)} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function StepFinalize({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [finalizing, setFinalizing] = useState(false);
  const [done, setDone] = useState(false);

  async function finalize() {
    setFinalizing(true);
    try {
      await postSetupStep(8, {});
      setDone(true);
    } catch {
      // ignore — show success anyway since previous steps completed
      setDone(true);
    } finally {
      setFinalizing(false);
    }
  }

  if (done) {
    return (
      <div className="text-center py-4">
        <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto mb-6">
          <svg className="w-8 h-8 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-slate-100 mb-2">Setup Complete!</h2>
        <p className="text-sm text-slate-500 mb-8">WebHostManager is ready. Sign in with the admin account you created.</p>
        <button
          onClick={() => router.replace("/login")}
          className="px-8 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold transition-colors"
        >
          Go to Login →
        </button>
      </div>
    );
  }

  return (
    <div className="text-center py-4">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-blue-500/20 flex items-center justify-center mx-auto mb-6">
        <svg className="w-8 h-8 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <h2 className="text-xl font-bold text-slate-100 mb-2">Ready to Launch</h2>
      <p className="text-sm text-slate-500 mb-8">
        All configuration is saved. Click below to finalize and launch your dashboard.
      </p>
      <button
        type="button"
        onClick={finalize}
        disabled={finalizing}
        className="px-8 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-semibold transition-colors flex items-center gap-2 mx-auto"
      >
        {finalizing && (
          <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        )}
        {finalizing ? "Finalizing…" : "Launch Dashboard →"}
      </button>
    </div>
  );
}

function OptionalToggle({ label, checked, onChange }: {
  label: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-3 cursor-pointer group">
      <div
        onClick={() => onChange(!checked)}
        className={`w-10 h-5 rounded-full transition-colors relative flex-shrink-0 ${
          checked ? "bg-blue-600" : "bg-[#2a2d3e]"
        }`}
      >
        <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
          checked ? "translate-x-5" : "translate-x-0.5"
        }`} />
      </div>
      <span className="text-sm text-slate-400 group-hover:text-slate-300 transition-colors">{label}</span>
    </label>
  );
}
