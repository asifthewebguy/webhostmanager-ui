"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/Badge";

interface User {
  id: string;
  username: string;
  email: string;
  role: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

const ROLE_VARIANT: Record<string, "blue" | "green" | "amber" | "gray"> = {
  super_admin: "blue",
  admin:       "green",
  developer:   "amber",
  viewer:      "gray",
};

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<{ success: boolean; data: User[] }>("/users")
      .then(r => setUsers(r.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Users & Roles</h1>
          <p className="text-sm text-slate-500 mt-1">Manage access to WebHostManager</p>
        </div>
        <button className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors">
          + Invite User
        </button>
      </div>

      <div className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#2a2d3e]">
              {["User", "Role", "Status", "Last Login", "Joined"].map(h => (
                <th key={h} className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2a2d3e]">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-slate-600 text-sm">
                  Loading users…
                </td>
              </tr>
            ) : users.map(u => (
              <tr key={u.id} className="hover:bg-[#252840] transition-colors">
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-500/15 flex items-center justify-center text-blue-400 text-xs font-semibold">
                      {u.username[0].toUpperCase()}
                    </div>
                    <div>
                      <p className="font-medium text-slate-200">{u.username}</p>
                      <p className="text-xs text-slate-600">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3.5">
                  <Badge variant={ROLE_VARIANT[u.role] ?? "gray"}>
                    {u.role.replace("_", " ")}
                  </Badge>
                </td>
                <td className="px-5 py-3.5">
                  <Badge variant={u.is_active ? "green" : "red"}>
                    {u.is_active ? "Active" : "Disabled"}
                  </Badge>
                </td>
                <td className="px-5 py-3.5 text-slate-500 text-xs">
                  {u.last_login_at
                    ? new Date(u.last_login_at).toLocaleDateString()
                    : "Never"}
                </td>
                <td className="px-5 py-3.5 text-slate-500 text-xs">
                  {new Date(u.created_at).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
