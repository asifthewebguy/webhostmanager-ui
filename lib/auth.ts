import api from "./api";

export interface LoginResponse {
  token: string;
  user_id: string;
  username: string;
  email: string;
  role: string;
}

export interface SetupStatus {
  is_complete: boolean;
  current_step: number;
  total_steps: number;
}

export async function login(username: string, password: string): Promise<LoginResponse> {
  const { data } = await api.post<{ success: boolean; data: LoginResponse }>(
    "/auth/login",
    { username, password }
  );
  return data.data;
}

export async function logout(): Promise<void> {
  await api.post("/auth/logout").catch(() => {});
}

export async function getMe(): Promise<LoginResponse> {
  const { data } = await api.get<{ success: boolean; data: LoginResponse }>("/auth/me");
  return data.data;
}

export async function getSetupStatus(): Promise<SetupStatus> {
  const { data } = await api.get<{ success: boolean; data: SetupStatus }>("/setup/status");
  return data.data;
}

export async function postSetupStep(step: number, body: object): Promise<void> {
  await api.post(`/setup/step/${step}`, body);
}

const TOKEN_KEY = "whm_token";
const USER_KEY  = "whm_user";

export function saveSession(resp: LoginResponse): void {
  localStorage.setItem(TOKEN_KEY, resp.token);
  localStorage.setItem(USER_KEY, JSON.stringify({
    id: resp.user_id,
    username: resp.username,
    email: resp.email,
    role: resp.role,
  }));
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser(): { id: string; username: string; email: string; role: string } | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function isLoggedIn(): boolean {
  if (typeof window === "undefined") return false;
  return !!localStorage.getItem(TOKEN_KEY);
}
