import { useEffect, useMemo, useState } from "react";
import { Role, UserApiItem, ProdiApiItem } from "../types";
import { PageIntro, Button, TableActions, Toolbar } from "../components/common";
import { ConfirmDeleteModal } from "../components/common/ConfirmDeleteModal";
import { apiRequest } from "../services/api";
import { can } from "../utils/permissions";
import { fetchUserRoles, UserRoleOption } from "../services/user";
import { UserImportModal } from "../components/common/UserImportModal";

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
  const [roles, setRoles] = useState<UserRoleOption[]>([]);
  const [programs, setPrograms] = useState<ProdiApiItem[]>([]);
  const [selectedRole, setSelectedRole] = useState("all");
  const [selectedProgram, setSelectedProgram] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteItem, setDeleteItem] = useState<UserApiItem | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [userResponse, roleOptions, prodiResponse] = await Promise.all([
        apiRequest<UserApiItem[]>("/api/users"),
        fetchUserRoles(role),
        apiRequest<ProdiApiItem[]>("/api/program-studi"),
      ]);
      setUsers(Array.isArray(userResponse.data) ? userResponse.data : []);
      setRoles(roleOptions);
      setPrograms(Array.isArray(prodiResponse.data) ? prodiResponse.data : []);
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : "Gagal memuat data user.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [refreshKey]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id-ID");
    return users.filter((user) => {
      const name = user.nama || "";
      const prodiValue = typeof user.prodi === "object" ? user.prodi?.id : undefined;
      const programId = String(user.prodi_id ?? user.program_studi?.id ?? prodiValue ?? "");
      const selectedProgramName = programs.find((program) => String(program.id) === selectedProgram)?.nama_prodi;
      const programName = user.program_studi?.nama_prodi ||
        (typeof user.prodi === "string" ? user.prodi : user.prodi?.nama_prodi) ||
        "";
      const matchesRole = selectedRole === "all" || String(user.role_id) === selectedRole;
      const matchesProgram = selectedProgram === "all" ||
        programId === selectedProgram ||
        Boolean(selectedProgramName && programName === selectedProgramName);
      const matchesSearch = `${name} ${user.username}`
        .toLocaleLowerCase("id-ID")
        .includes(query);
      return matchesRole && matchesProgram && matchesSearch;
    });
  }, [users, programs, search, selectedRole, selectedProgram]);

  const handleDelete = async (): Promise<boolean> => {
    if (!deleteItem) return false;
    try {
      const result = await apiRequest<unknown>(`/api/users/${deleteItem.id}`, {
        method: "DELETE",
      });
      notify(result.message || `Akun ${deleteItem.username} berhasil dihapus.`);
      await loadData();
      return true;
    } catch (deleteError: unknown) {
      notify(deleteError instanceof Error ? deleteError.message : "Gagal menghapus user.");
      return false;
    }
  };

  const handleExport = () => {
    if (filteredUsers.length === 0) {
      notify("Tidak ada data user untuk diekspor.");
      return;
    }

    const rows = [
      ["Nama", "Username", "Role", "Prodi", "Jabatan", "Status"],
      ...filteredUsers.map((user) => [
        user.nama || "",
        user.username,
        user.role?.nama_role || `Role #${user.role_id}`,
        user.program_studi?.nama_prodi ||
          (typeof user.prodi === "string" ? user.prodi : user.prodi?.nama_prodi) ||
          "",
        user.jabatan || "",
        user.is_active === true || Number(user.is_active) === 1 ? "Aktif" : "Nonaktif",
      ]),
    ];
    const csv = "\uFEFF" + rows
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "Data_Manajemen_User.csv";
    link.click();
    URL.revokeObjectURL(url);
    notify("Data user berhasil diekspor.");
  };

  const canManage = can("users.ubah", role) || can("users.hapus", role);
  const canCreate = can("users.tambah", role);
  const canExport = can("users.export", role);
  const columnCount = 7 + Number(canManage);

  return (
    <>
      <PageIntro
        eyebrow="KONTROL AKSES"
        title="Manajemen User"
        description="Kelola akun staf, dosen/pegawai, dan alumni dalam satu daftar."
        action={
          canCreate || canExport ? (
            <div className="action-row">
              {canExport && (
                <Button
                  variant="secondary"
                  icon="download"
                  disabled={loading || filteredUsers.length === 0}
                  onClick={handleExport}
                >
                  Ekspor
                </Button>
              )}
              {canCreate && (
                <>
                  <Button variant="secondary" icon="upload" onClick={() => setImportOpen(true)}>
                    Impor Excel
                  </Button>
                  <Button icon="plus" onClick={openModal}>Buat Akun</Button>
                </>
              )}
            </div>
          ) : undefined
        }
      />
      <section className="panel table-panel">
        <Toolbar search={search} setSearch={setSearch} placeholder="Cari nama atau username...">
          <select
            aria-label="Filter role"
            value={selectedRole}
            onChange={(event) => setSelectedRole(event.target.value)}
          >
            <option value="all">Semua Role</option>
            {roles.map((item) => (
              <option key={item.id} value={item.id}>{item.nama_role}</option>
            ))}
          </select>
          <select
            aria-label="Filter program studi"
            value={selectedProgram}
            onChange={(event) => setSelectedProgram(event.target.value)}
          >
            <option value="all">Semua Prodi</option>
            {programs.map((program) => (
              <option key={program.id} value={program.id}>{program.nama_prodi}</option>
            ))}
          </select>
        </Toolbar>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Nama</th>
                <th>Username</th>
                <th>Role</th>
                <th>Prodi</th>
                <th>Jabatan</th>
                <th>Status</th>
                {canManage && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={columnCount} style={{ textAlign: "center", padding: "24px" }}>Memuat daftar user...</td></tr>
              ) : error ? (
                <tr><td colSpan={columnCount} role="alert" style={{ textAlign: "center", padding: "24px", color: "#dc2626" }}>{error}</td></tr>
              ) : filteredUsers.length === 0 ? (
                <tr><td colSpan={columnCount} style={{ textAlign: "center", padding: "24px" }}>Data tidak ditemukan.</td></tr>
              ) : (
                filteredUsers.map((user, index) => {
                  const isActive = user.is_active === true || Number(user.is_active) === 1;
                  return (
                    <tr key={user.id}>
                      <td>{String(index + 1).padStart(2, "0")}</td>
                      <td><strong>{user.nama || "-"}</strong></td>
                      <td>{user.username}</td>
                      <td><b className="badge info">{user.role?.nama_role || `Role #${user.role_id}`}</b></td>
                      <td>{user.program_studi?.nama_prodi || (typeof user.prodi === "string" ? user.prodi : user.prodi?.nama_prodi) || "-"}</td>
                      <td>{user.jabatan || "-"}</td>
                      <td><b className={`badge ${isActive ? "success" : "danger"}`}>{isActive ? "Aktif" : "Nonaktif"}</b></td>
                      {canManage && (
                        <td>
                          <TableActions
                            onEdit={can("users.ubah", role) ? () => openEdit(user) : undefined}
                            onDelete={can("users.hapus", role) && String(user.id) !== localStorage.getItem("user_id") ? () => setDeleteItem(user) : undefined}
                            deleteDisabled={can("users.hapus", role) && String(user.id) === localStorage.getItem("user_id")}
                            deleteTitle={String(user.id) === localStorage.getItem("user_id") ? "Tidak dapat menghapus akun sendiri" : "Hapus"}
                            deleteAriaLabel={String(user.id) === localStorage.getItem("user_id") ? "Tidak dapat menghapus akun sendiri" : "Hapus akun"}
                          />
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {!loading && !error && (
          <div className="pagination">
            <p>Menampilkan <strong>{filteredUsers.length}</strong> dari {users.length} user</p>
          </div>
        )}
      </section>
      {deleteItem && (
        <ConfirmDeleteModal
          itemName={deleteItem.username}
          itemType="Akun"
          onClose={() => setDeleteItem(null)}
          onConfirm={handleDelete}
        />
      )}
      {importOpen && (
        <UserImportModal
          roles={roles}
          onClose={() => setImportOpen(false)}
          onImported={() => { void loadData(); }}
          notify={notify}
        />
      )}
    </>
  );
}
