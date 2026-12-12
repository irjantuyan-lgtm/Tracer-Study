import { apiRequest } from "./api";

export interface UserRoleOption {
  id: number;
  nama_role: string;
}

const knownRoles: UserRoleOption[] = [
  { id: 1, nama_role: "Superadmin" },
  { id: 2, nama_role: "Admin Fakultas" },
  { id: 3, nama_role: "Admin Prodi" },
  { id: 4, nama_role: "Alumni" },
];

export async function fetchUserRoles(
  currentRole: "super" | "faculty" | "program" | "alumni",
): Promise<UserRoleOption[]> {
  try {
    const { data } = await apiRequest<Array<{ role_id: number; role?: { id: number; nama_role: string } }>>("/api/users");
    if (Array.isArray(data)) {
      const roles = new Map<number, UserRoleOption>();
      data.forEach((user) => {
        if (user.role?.id && user.role.nama_role) {
          roles.set(user.role.id, { id: user.role.id, nama_role: user.role.nama_role });
        } else if (user.role_id) {
          const fallback = knownRoles.find((role) => role.id === user.role_id);
          if (fallback) roles.set(fallback.id, fallback);
        }
      });
      if (roles.size > 0) return Array.from(roles.values());
    }
  } catch {
    // Gunakan daftar role baku sesuai urutan RoleSeeder.
  }

  return currentRole === "faculty"
    ? [{ id: 3, nama_role: "Admin Prodi" }]
    : [
        { id: 2, nama_role: "Admin Fakultas" },
        { id: 3, nama_role: "Admin Prodi" },
      ];
}
