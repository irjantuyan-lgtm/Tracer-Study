import { useCallback } from "react";
import { Role } from "../types";

function storedRole(): Role | undefined {
  const role = localStorage.getItem("role");
  return role === "super" || role === "faculty" || role === "program" || role === "alumni"
    ? role
    : undefined;
}

export function can(permission: string, role: Role | undefined = storedRole()): boolean {
  if (role === "super") {
    return true;
  }

  try {
    const permissions = JSON.parse(localStorage.getItem("permissions") || "[]");
    return Array.isArray(permissions) && permissions.includes(permission);
  } catch {
    return false;
  }
}

export function useCan(role?: Role) {
  return useCallback((permission: string) => can(permission, role), [role]);
}

export function storePermissions(permissions: unknown): void {
  const normalized = Array.isArray(permissions)
    ? permissions.filter((permission): permission is string => typeof permission === "string")
    : [];
  localStorage.setItem("permissions", JSON.stringify(normalized));
}

export function clearPermissions(): void {
  localStorage.removeItem("permissions");
}
