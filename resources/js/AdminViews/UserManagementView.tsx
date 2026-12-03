import { useEffect, useMemo, useState } from "react";
import { Role, UserApiItem } from "../types";
import { PageIntro, Button, Toolbar, TableActions, Icon } from "../components/common";
import { getAuthToken } from "../utils/auth";

export function UserManagementView({
  role,
  openModal,
  openEdit,
  notify,
  refreshKey = 0,
}: {
  role: Role;
  openModal: () => void;
  openEdit: (item: UserApiItem) => void;
  notify: (s: string) => void;
  refreshKey?: number;
}) {
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState<UserApiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const availableRoles =
    role === "super"
      ? "Admin Fakultas dan Admin Prodi. Akun alumni dibuat melalui menu Alumni."
      : "Admin Prodi saja";

  const fetchUsers = async () => {
    setLoading(true);
    setError("");
    try {
      const token = getAuthToken();
      const res = await fetch("/api/users", {
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || "Gagal memuat data user");
        return;
      }
      if (Array.isArray(json.data)) {
        setUsers(json.data);
      }
    } catch {
      setError("Gagal terhubung ke server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [refreshKey]);

  const allowed = useMemo(() => {
    const q = search.toLowerCase();
    return users.filter((u) => {
      const roleName = u.role?.nama_role || "";
      const roleAllowed =
        (role === "super" && ["Admin Fakultas", "Admin Prodi"].includes(roleName)) ||
        (role === "faculty" && roleName === "Admin Prodi");
      const haystack = `${u.username} ${roleName} ${u.program_studi?.nama_prodi || ""}`.toLowerCase();
      return roleAllowed && haystack.includes(q);
    });
  }, [users, role, search]);

  const handleDelete = async (u: UserApiItem) => {
    if (!window.confirm(`Hapus akun "${u.username}" secara permanen?`)) return;
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/users/${u.id}`, {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.message || "Gagal menghapus user");
        return;
      }
      notify(json.message || `Akun ${u.username} dihapus`);
      fetchUsers();
    } catch {
      notify("Gagal terhubung ke server");
    }
  };

  return (
    <>
      <PageIntro
        eyebrow="KONTROL AKSES"
        title="Manajemen User"
        description={`Anda dapat membuat akun ${availableRoles}.`}
        action={
          <Button icon="plus" onClick={openModal}>
            Buat Akun
          </Button>
        }
      />
      <div className="hierarchy-banner">
        <span>
          <Icon name="shield" size={23} />
        </span>
        <div>
          <strong>Hierarki akses terkontrol</strong>
          <p>
            Setiap admin hanya dapat membuat akun untuk tingkat di bawah
            kewenangannya.
          </p>
        </div>
      </div>
      <section className="panel table-panel">
        <Toolbar search={search} setSearch={setSearch} />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Username / Email</th>
                <th>Role</th>
                <th>Program Studi</th>
                <th>Status</th>
                {role === "super" && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={role === "super" ? 6 : 5} style={{ textAlign: "center", padding: "24px" }}>
                    Memuat daftar user...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td
                    colSpan={role === "super" ? 6 : 5}
                    style={{ textAlign: "center", padding: "24px", color: "#dc2626" }}
                  >
                    {error}
                  </td>
                </tr>
              ) : allowed.length === 0 ? (
                <tr>
                  <td colSpan={role === "super" ? 6 : 5} style={{ textAlign: "center", padding: "24px" }}>
                    Belum ada data user.
                  </td>
                </tr>
              ) : (
                allowed.map((u, idx) => (
                  <tr key={u.id}>
                    <td>{String(idx + 1).padStart(2, "0")}</td>
                    <td>
                      <strong>{u.username}</strong>
                    </td>
                    <td>
                      <b className="badge info">{u.role?.nama_role || `Role #${u.role_id}`}</b>
                    </td>
                    <td>{u.program_studi?.nama_prodi || "-"}</td>
                    <td>
                      <b className={`badge ${u.is_active ? "success" : "danger"}`}>
                        {u.is_active ? "Aktif" : "Nonaktif"}
                      </b>
                    </td>
                    {role === "super" && (
                      <td>
                        <TableActions
                          onEdit={() => openEdit(u)}
                          onDelete={() => handleDelete(u)}
                        />
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
