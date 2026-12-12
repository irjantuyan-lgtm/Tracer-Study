import { Role } from "../types";
import { clearPermissions } from "./permissions";

const roleMap: Record<string, Role> = {
  Superadmin: "super",
  "Admin Fakultas": "faculty",
  "Admin Prodi": "program",
  Alumni: "alumni",
};

const rememberedLoginIdKeys = {
  admin: "remembered_admin_login_id",
  alumni: "remembered_alumni_login_id",
};

export function roleFromServer(roleName?: string | null): Role | null {
  return roleName ? roleMap[roleName] ?? null : null;
}

export function getRememberedLoginId(portal: "admin" | "alumni"): string {
  return localStorage.getItem(rememberedLoginIdKeys[portal]) || "";
}

export function storeRememberedLoginId(
  portal: "admin" | "alumni",
  loginId: string,
  remember: boolean,
): void {
  const key = rememberedLoginIdKeys[portal];
  const normalizedLoginId = loginId.trim();

  if (remember && normalizedLoginId) {
    localStorage.setItem(key, normalizedLoginId);
    return;
  }

  localStorage.removeItem(key);
}

export function getAuthToken(): string | null {
  return localStorage.getItem("token") || sessionStorage.getItem("token");
}

export function storeAuthToken(token: string, remember: boolean): void {
  if (remember) {
    localStorage.setItem("token", token);
    sessionStorage.removeItem("token");
    return;
  }

  sessionStorage.setItem("token", token);
  localStorage.removeItem("token");
}

export function clearAuthToken(): void {
  localStorage.removeItem("token");
  sessionStorage.removeItem("token");
  clearPermissions();
}

export async function revokeCurrentSession(): Promise<boolean> {
  const token = getAuthToken();
  if (!token) return true;

  try {
    const response = await fetch("/api/logout", {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    return response.ok;
  } catch {
    return false;
  }
}
