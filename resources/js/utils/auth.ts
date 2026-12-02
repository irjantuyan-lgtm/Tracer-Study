import { Role } from "../types";

const roleMap: Record<string, Role> = {
  Superadmin: "super",
  "Admin Fakultas": "faculty",
  "Admin Prodi": "program",
  Alumni: "alumni",
};

export function roleFromServer(roleName?: string | null): Role | null {
  return roleName ? roleMap[roleName] ?? null : null;
}

export async function revokeCurrentSession(): Promise<boolean> {
  const token = localStorage.getItem("token");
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
