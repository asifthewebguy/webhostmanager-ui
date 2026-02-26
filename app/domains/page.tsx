"use client";

import { useState, useEffect } from "react";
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

const STATUS_VARIANT: Record<string, "green" | "amber" | "red" | "gray"> = {
  active:    "green",
  suspended: "amber",
  pending:   "gray",
};

export default function DomainsPage() {
  const [domains, setDomains]         = useState<Domain[]>([]);
  const [loading, setLoading]         = useState(true);
  const [search, setSearch]           = useState("");
  const [showAdd, setShowAdd]         = useState(false);
  const [newDomain, setNewDomain]     = useState("");
  const [adding, setAdding]           = useState(false);
  const [addError, setAddError]       = useState("");
  const [confirmDelete, setConfirmDelete] = useState<Domain | null>(null);
  const [deleting, setDeleting]       = useState(false);

  const load = () => {
    setLoading(true);
    api.get<{ success: boolean; data: Domain[] }>("/domains")
      .then(r => setDomains(r.data.data ?? []))
      .catch(() => setDomains([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const filtered = domains.filter(d =>
    d.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdding(true);
    setAddError("");
    try {
      await api.post("/domains", { name: newDomain.trim() });
      setShowAdd(false);
      setNewDomain("");
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      setAddError(msg || "Failed to add domain");
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/domains/${confirmDelete.id}`);
      setConfirmDelete(null);
      load();
    } catch {
      // keep modal open on error
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Domains</h1>
          <p className="text-sm text-slate-500 mt-1">
            {domains.length} domain{domains.length !== 1 ? "s" : ""} hosted
          </p>
        </div>
        <button
          onClick={() => { setShowAdd(true); setAddError(""); setNewDomain(""); }}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors"
        >
          + Add Domain
        </button>
      </div>

      {/* Search */}
      <div className="mb-4">
        <input
          type="text"
          placeholder="Search domains…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-64 px-3 py-2 rounded-lg bg-[#1e2130] border border-[#2a2d3e] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500/60 transition-colors"
        />
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#2a2d3e]">
              {["Domain", "Status", "Disk Usage", "Added", ""].map((h, i) => (
                <th key={i} className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2a2d3e]">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-slate-600 text-sm">
                  Loading domains…
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-600 text-sm">
                  {search
                    ? "No domains match your search."
                    : "No domains yet. Click \"+ Add Domain\" to get started."}
                </td>
              </tr>
            ) : filtered.map(d => (
              <tr key={d.id} className="hover:bg-[#252840] transition-colors">
                <td className="px-5 py-3.5">
                  <Link
                    href={`/domains/${d.id}`}
                    className="flex items-center gap-2 text-slate-200 hover:text-blue-400 transition-colors font-medium group"
                  >
                    <svg className="w-4 h-4 text-slate-500 group-hover:text-blue-400 flex-shrink-0 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                    </svg>
                    {d.name}
                  </Link>
                </td>
                <td className="px-5 py-3.5">
                  <Badge variant={STATUS_VARIANT[d.status] ?? "gray"}>
                    {d.status}
                  </Badge>
                </td>
                <td className="px-5 py-3.5 text-slate-500 text-xs">
                  {d.disk_used_mb > 0 ? `${d.disk_used_mb} MB` : "< 1 MB"}
                </td>
                <td className="px-5 py-3.5 text-slate-500 text-xs">
                  {new Date(d.created_at).toLocaleDateString()}
                </td>
                <td className="px-5 py-3.5 text-right">
                  <button
                    onClick={() => setConfirmDelete(d)}
                    className="text-slate-600 hover:text-red-400 transition-colors p-1 rounded"
                    title="Delete domain"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Domain Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-[#1e2130] border border-[#2a2d3e] rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-lg font-semibold text-slate-100 mb-1">Add Domain</h2>
            <p className="text-sm text-slate-500 mb-5">
              Creates a web root and virtual host configuration on the server.
            </p>
            <form onSubmit={handleAdd}>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Domain Name
              </label>
              <input
                type="text"
                value={newDomain}
                onChange={e => setNewDomain(e.target.value)}
                placeholder="example.com"
                autoFocus
                className="w-full px-3 py-2 rounded-lg bg-[#0f1117] border border-[#2a2d3e] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500/60 mb-4 transition-colors"
              />
              {addError && (
                <p className="text-red-400 text-xs mb-4">{addError}</p>
              )}
              <div className="flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 rounded-lg text-slate-400 hover:text-slate-200 text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adding || !newDomain.trim()}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
                >
                  {adding ? "Adding…" : "Add Domain"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-[#1e2130] border border-[#2a2d3e] rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-lg font-semibold text-slate-100 mb-2">Delete Domain</h2>
            <p className="text-sm text-slate-400 mb-1">
              Are you sure you want to delete{" "}
              <span className="text-slate-200 font-medium">{confirmDelete.name}</span>?
            </p>
            <p className="text-xs text-red-400/80 mb-5">
              This removes the web root and virtual host config from the server. This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-lg text-slate-400 hover:text-slate-200 text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-medium transition-colors"
              >
                {deleting ? "Deleting…" : "Delete Domain"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
