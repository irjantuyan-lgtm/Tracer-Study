import { useEffect, useMemo, useState } from "react";
import { DosenApiItem, PegawaiApiItem, ProdiApiItem, Role } from "../types";
import { PageIntro, Button, Toolbar, TableActions } from "../components/common";
import { ConfirmDeleteModal } from "../components/common/ConfirmDeleteModal";
import { StaffFormModal } from "../components/common/StaffFormModal";
import { StaffImportModal } from "../components/common/StaffImportModal";
import { getAuthToken } from "../utils/auth";
import { can } from "../utils/permissions";
import { apiErrorMessage, apiRequest } from "../services/api";
import { deleteDosen, downloadDosenTemplate, listDosen, StaffEntity } from "../services/dosen";

export function DirectoryView({
  type,
  role,
  notify,
  openModal,
  openEdit,
  refreshKey = 0,
}: {
  type: "lecturers" | "employees" | "programs";
  role: Role;
  notify: (s: string) => void;
  openModal: () => void;
  openEdit: (item: {
    dosen?: DosenApiItem;
    pegawai?: PegawaiApiItem;
    prodi?: ProdiApiItem;
    name: string;
  }) => void;
  refreshKey?: number;
}) {
  const [search, setSearch] = useState("");
  const [dosenList, setDosenList] = useState<DosenApiItem[]>([]);
  const [pegawaiList, setPegawaiList] = useState<PegawaiApiItem[]>([]);
  const [prodiList, setProdiList] = useState<ProdiApiItem[]>([]);
  const [availableProdiList, setAvailableProdiList] = useState<ProdiApiItem[]>([]);
  const [selectedProdiIds, setSelectedProdiIds] = useState<number[]>([]);
  const [showProgramPicker, setShowProgramPicker] = useState(false);
  const [savingProgramScope, setSavingProgramScope] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [staffModal, setStaffModal] = useState<{ entity: StaffEntity; profile?: DosenApiItem | PegawaiApiItem } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [detailProfile, setDetailProfile] = useState<DosenApiItem | PegawaiApiItem | null>(null);
  const [deleteProfile, setDeleteProfile] = useState<{ id: number; name: string; entity: StaffEntity | "programs" } | null>(null);

  const meta = {
    lecturers: {
      eyebrow: "SUMBER DAYA AKADEMIK",
      title: "Data Dosen",
      description: "Daftar dosen dan homebase program studi.",
      id: "NIDN",
      unit: "Program Studi",
    },
    employees: {
      eyebrow: "SUMBER DAYA FAKULTAS",
      title: "Data Pegawai",
      description: "Daftar pegawai dan unit kerja fakultas.",
      id: "NIP Pegawai",
      unit: "Unit Kerja",
    },
    programs: {
      eyebrow: "STRUKTUR AKADEMIK",
      title: "Data Program Studi",
      description: "Daftar program studi dan jenjang pendidikan.",
      id: "Kode Prodi",
      unit: "Jenjang",
    },
  }[type];

  const resource = type === "lecturers" ? "dosen" : type === "employees" ? "pegawai" : "prodi";
  const canManageProgramScope = role === "faculty" && type === "programs";
  const canScopePrograms = canManageProgramScope && can("prodi.cakupan", role);
  const canCreate = type === "programs" && canManageProgramScope
    ? canScopePrograms
    : can(`${resource}.tambah`, role);
  const canUpdate = type === "programs" && role !== "super"
    ? false
    : can(`${resource}.ubah`, role);
  const canDelete = type === "programs" && role !== "super"
    ? false
    : can(`${resource}.hapus`, role);
  const canExport = can(`${resource}.export`, role);
  const canImport = type === "lecturers" && can("dosen.impor", role);
  const readOnly = type === "programs" && role === "program";
  const canRemoveProgramScope = canScopePrograms;
  const hasActions = type !== "programs" || (!readOnly && (canUpdate || canDelete)) ||
    (canManageProgramScope && (canCreate || canRemoveProgramScope));
  const columnCount = (type === "programs" ? 5 : 7) + Number(hasActions);

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const token = getAuthToken();
      const endpoint =
        type === "lecturers"
          ? "/api/dosen"
          : type === "employees"
            ? "/api/pegawai"
            : canManageProgramScope
              ? "/api/admin-fakultas/program-studi"
              : "/api/program-studi";
      if (type === "lecturers") {
        setDosenList(await listDosen());
        return;
      }

      const res = await fetch(endpoint, {
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await res.json();
      if (!res.ok) {
        setError(apiErrorMessage(res.status, json.message, `Gagal memuat ${meta.title.toLowerCase()}`));
        return;
      }
      if (canManageProgramScope && json.data && !Array.isArray(json.data)) {
        setProdiList(Array.isArray(json.data.assigned) ? json.data.assigned : []);
        setAvailableProdiList(Array.isArray(json.data.available) ? json.data.available : []);
      } else if (Array.isArray(json.data)) {
        if (type === "employees") setPegawaiList(json.data);
        else setProdiList(json.data);
      }
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : "Gagal terhubung ke server");
    } finally {
      setLoading(false);
    }
  };

  function staffProgramLabel(staff: DosenApiItem | PegawaiApiItem): string {
    const program = staff.program_studi;
    if (program && typeof program === "object" && "nama_prodi" in program && typeof program.nama_prodi === "string") {
      return program.nama_prodi;
    }
    const prodiId = staff.prodi_id;
    return typeof prodiId === "number" ? `Prodi #${prodiId}` : "-";
  }

  function staffPhotoUrl(staff: DosenApiItem | PegawaiApiItem): string {
    const photo = Object.entries(staff).find(([field]) => field === "foto" || field === "foto_profil")?.[1];
    if (typeof photo !== "string" || !photo) return "";
    return photo.startsWith("http") ? photo : `/${photo.replace(/^\/+/, "")}`;
  }

  useEffect(() => {
    fetchData();
  }, [type, role, refreshKey]);

  const filteredDosen = useMemo(() => {
    const q = search.toLowerCase();
    return dosenList.filter((d) =>
      `${d.nama_lengkap} ${d.nidn} ${d.program_studi?.nama_prodi || ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [dosenList, search]);

  const filteredProdi = useMemo(() => {
    const q = search.toLowerCase();
    return prodiList.filter((p) =>
      `${p.nama_prodi} ${p.kode_prodi} ${p.jenjang}`.toLowerCase().includes(q),
    );
  }, [prodiList, search]);

  const employeeRows = useMemo(() => {
    const query = search.toLowerCase();
    return pegawaiList.filter((employee) =>
      `${employee.nama_lengkap} ${employee.nip} ${employee.unit_kerja} ${employee.status_pegawai}`
        .toLowerCase()
        .includes(query),
    );
  }, [pegawaiList, search]);

  const handleDelete = async (): Promise<boolean> => {
    if (!deleteProfile) return false;
    try {
      const { id, name, entity } = deleteProfile;
      const result = entity === "lecturers"
        ? { message: await deleteDosen(id) }
        : await apiRequest<unknown>(
          entity === "employees" ? `/api/pegawai/${id}` : `/api/program-studi/${id}`,
          { method: "DELETE" },
        );
      notify(result.message || "Data berhasil dihapus");
      await fetchData();
      return true;
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : "Gagal terhubung ke server");
      return false;
    }
  };

  const handleDownloadTemplate = async () => {
    setTemplateLoading(true);
    try {
      const blob = await downloadDosenTemplate();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "Template_Data_Dosen_Pegawai.xlsx";
      link.click();
      URL.revokeObjectURL(url);
    } catch (downloadError: unknown) {
      notify(downloadError instanceof Error ? downloadError.message : "Gagal mengunduh template.");
    } finally {
      setTemplateLoading(false);
    }
  };

  const openStaffForm = (entity: StaffEntity, profile?: DosenApiItem | PegawaiApiItem) => {
    setStaffModal({ entity, profile });
  };

  const openDelete = (id: number, name: string, entity: StaffEntity | "programs") => {
    setDeleteProfile({ id, name, entity });
  };

  const handleSaveProgramScope = async () => {
    if (selectedProdiIds.length === 0) {
      notify("Pilih minimal satu program studi.");
      return;
    }

    setSavingProgramScope(true);
    try {
      const token = getAuthToken();
      const response = await fetch("/api/admin-fakultas/program-studi", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ prodi_ids: selectedProdiIds }),
      });
      const json = await response.json();
      if (!response.ok) {
        notify(apiErrorMessage(response.status, json.message, "Gagal menambahkan program studi."));
        return;
      }

      setSelectedProdiIds([]);
      setShowProgramPicker(false);
      notify(json.message || "Program studi berhasil ditambahkan.");
      await fetchData();
    } catch {
      notify("Gagal terhubung ke server.");
    } finally {
      setSavingProgramScope(false);
    }
  };

  const handleRemoveProgramScope = async (program: ProdiApiItem) => {
    if (!window.confirm(`Keluarkan ${program.nama_prodi} dari cakupan Anda? Data prodi tidak dihapus.`)) {
      return;
    }

    try {
      const token = getAuthToken();
      const response = await fetch(`/api/admin-fakultas/program-studi/${program.id}`, {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await response.json();
      if (!response.ok) {
        notify(apiErrorMessage(response.status, json.message, "Gagal mengeluarkan program studi."));
        return;
      }

      notify(json.message || "Program studi dikeluarkan dari cakupan.");
      await fetchData();
    } catch {
      notify("Gagal terhubung ke server.");
    }
  };

  const handleExportCsv = () => {
    let header: string[] = [];
    let csvBody: string[][] = [];

    if (type === "lecturers") {
      header = ["Nama", "NIDN", "Jabatan", "Program Studi"];
      csvBody = filteredDosen.map((d) => [
        d.nama_lengkap,
        d.nidn || "",
        d.jabatan || "",
        d.program_studi?.nama_prodi || `Prodi #${d.prodi_id}`,
      ]);
    } else if (type === "programs") {
      header = ["Nama Program Studi", "Kode Prodi", "Jenjang"];
      csvBody = filteredProdi.map((p) => [p.nama_prodi, p.kode_prodi, p.jenjang]);
    } else {
      header = ["Nama", "NIP Pegawai", "Unit Kerja", "Status"];
      csvBody = employeeRows.map((employee) => [
        employee.nama_lengkap,
        employee.nip || "",
        employee.unit_kerja || "",
        employee.status_pegawai || "",
      ]);
    }

    if (csvBody.length === 0) {
      notify("Tidak ada data untuk diekspor");
      return;
    }

    const csv = [header, ...csvBody]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${meta.title.replace(/\s+/g, "_")}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify(`${meta.title} berhasil diekspor ke CSV`);
  };

  const totalCount =
    type === "lecturers"
      ? filteredDosen.length
      : type === "programs"
        ? filteredProdi.length
        : employeeRows.length;
  const showPageActions =
    type === "programs" || type === "lecturers" || canCreate || canImport || canExport;

  return (
    <>
      <PageIntro
        eyebrow={meta.eyebrow}
        title={meta.title}
        description={
          canManageProgramScope
            ? "Daftar hanya menampilkan prodi dalam cakupan Anda. Tambahkan prodi dari daftar master yang dibuat Superadmin."
            : readOnly
            ? `${meta.description} Anda memiliki akses lihat saja.`
            : meta.description
        }
        action={showPageActions ? (
          <div className="action-row page-intro-actions">
            {type === "programs" ? (
              canManageProgramScope && canCreate ? (
                <Button icon="plus" onClick={() => setShowProgramPicker((open) => !open)}>
                  Tambah Prodi
                </Button>
              ) : canCreate ? (
                <Button icon="plus" onClick={openModal}>Tambah Data</Button>
              ) : (
                <b className="badge info large">Mode Lihat</b>
              )
            ) : (
              <>
                {type === "lecturers" && (
                  <Button variant="secondary" icon="download" disabled={templateLoading} onClick={() => void handleDownloadTemplate()}>
                    {templateLoading ? "Mengunduh..." : "Unduh Template"}
                  </Button>
                )}
                {canImport && (
                  <Button variant="secondary" icon="upload" onClick={() => setImportOpen(true)}>
                    Impor Data
                  </Button>
                )}
                {canCreate && (
                  <Button icon="plus" onClick={() => openStaffForm(type, undefined)}>
                    Tambah
                  </Button>
                )}
              </>
            )}
            {canExport && (
              <Button variant="secondary" icon="download" onClick={handleExportCsv}>
                Ekspor
              </Button>
            )}
          </div>
        ) : undefined}
      />
      {canManageProgramScope && canCreate && showProgramPicker && (
        <section className="panel" style={{ marginBottom: "20px", padding: "20px" }}>
          <h3 style={{ marginTop: 0 }}>Pilih prodi dari daftar master</h3>
          {availableProdiList.length === 0 ? (
            <p className="muted">Tidak ada prodi lain yang tersedia untuk ditambahkan.</p>
          ) : (
            <div style={{ display: "grid", gap: "10px", maxHeight: "280px", overflowY: "auto" }}>
              {availableProdiList.map((program) => (
                <label key={program.id} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <input
                    type="checkbox"
                    checked={selectedProdiIds.includes(program.id)}
                    onChange={(event) => {
                      setSelectedProdiIds((current) =>
                        event.target.checked
                          ? [...current, program.id]
                          : current.filter((id) => id !== program.id),
                      );
                    }}
                  />
                  <span>
                    <strong>{program.nama_prodi}</strong>
                    <span className="muted"> · {program.kode_prodi} · {program.jenjang}</span>
                  </span>
                </label>
              ))}
            </div>
          )}
          <div className="action-row" style={{ justifyContent: "flex-end", marginTop: "16px" }}>
            <Button variant="secondary" onClick={() => setShowProgramPicker(false)}>
              Batal
            </Button>
            <Button
              icon="check"
              disabled={savingProgramScope || selectedProdiIds.length === 0}
              onClick={handleSaveProgramScope}
            >
              {savingProgramScope ? "Menyimpan..." : `Tambahkan (${selectedProdiIds.length})`}
            </Button>
          </div>
        </section>
      )}
      <section className="panel table-panel">
        <Toolbar search={search} setSearch={setSearch} />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>{type === "programs" ? "Nama Program Studi" : "Nama"}</th>
                <th>{type === "lecturers" ? "NIDN" : type === "employees" ? "NIDN/NIP" : meta.id}</th>
                {type !== "programs" && <th>Prodi</th>}
                {type !== "programs" && <th>Jabatan</th>}
                {type === "programs" && <th>{meta.unit}</th>}
                {type !== "programs" && <th>Kontak</th>}
                <th>Status</th>
                {hasActions && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={columnCount} style={{ textAlign: "center", padding: "24px" }}>
                    Memuat {meta.title.toLowerCase()}...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td
                    colSpan={columnCount}
                    style={{ textAlign: "center", padding: "24px", color: "#dc2626" }}
                  >
                    {error}
                  </td>
                </tr>
              ) : totalCount === 0 ? (
                <tr>
                  <td colSpan={columnCount} style={{ textAlign: "center", padding: "24px" }}>
                    Belum ada data.
                  </td>
                </tr>
              ) : type === "lecturers" ? (
                filteredDosen.map((d, index) => (
                  <tr key={d.id}>
                    <td>{String(index + 1).padStart(2, "0")}</td>
                    <td>
                      <strong>{d.nama_lengkap}</strong>
                    </td>
                    <td>{d.nidn}</td>
                    <td>{d.program_studi?.nama_prodi || `Prodi #${d.prodi_id}`}</td>
                    <td>{d.jabatan || "-"}</td>
                    <td>{d.email || d.no_telepon || "-"}</td>
                    <td>
                      <b className={`badge ${d.status_dosen === "Non-Aktif" ? "danger" : "success"}`}>{d.status_dosen || "Aktif"}</b>
                    </td>
                    {hasActions && (
                      <td>
                        <TableActions
                          onDetail={() => setDetailProfile(d)}
                          onEdit={canUpdate ? () => openStaffForm("lecturers", d) : undefined}
                          onDelete={canDelete ? () => openDelete(d.id, d.nama_lengkap, "lecturers") : undefined}
                        />
                      </td>
                    )}
                  </tr>
                ))
              ) : type === "programs" ? (
                filteredProdi.map((p, index) => (
                  <tr key={p.id}>
                    <td>{String(index + 1).padStart(2, "0")}</td>
                    <td>
                      <strong>{p.nama_prodi}</strong>
                    </td>
                    <td>{p.kode_prodi}</td>
                    <td>{p.jenjang}</td>
                    <td>
                      <b className="badge success">Aktif</b>
                    </td>
                    {hasActions && (
                      <td>
                        {canManageProgramScope ? (
                          canRemoveProgramScope ? (
                          <Button
                            variant="danger"
                            onClick={() => handleRemoveProgramScope(p)}
                          >
                            Keluarkan
                          </Button>
                          ) : null
                        ) : (
                          <TableActions
                            onEdit={canUpdate ? () => openEdit({ prodi: p, name: p.nama_prodi }) : undefined}
                            onDelete={canDelete ? () => openDelete(p.id, p.nama_prodi, "programs") : undefined}
                          />
                        )}
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                employeeRows.map((employee, index) => (
                  <tr key={employee.id}>
                    <td>{String(index + 1).padStart(2, "0")}</td>
                    <td>
                      <strong>{employee.nama_lengkap}</strong>
                    </td>
                    <td>{employee.nidn || employee.nip || "-"}</td>
                    <td>{staffProgramLabel(employee) === "-" ? employee.unit_kerja || "-" : staffProgramLabel(employee)}</td>
                    <td>{employee.jabatan || "-"}</td>
                    <td>{employee.email || employee.no_telepon || "-"}</td>
                    <td>
                      <b className={`badge ${employee.status_pegawai === "Aktif" ? "success" : "info"}`}>
                        {employee.status_pegawai}
                      </b>
                    </td>
                    {hasActions && (
                      <td>
                        <TableActions
                          onDetail={() => setDetailProfile(employee)}
                          onEdit={canUpdate ? () => openStaffForm("employees", employee) : undefined}
                          onDelete={canDelete ? () => openDelete(employee.id, employee.nama_lengkap, "employees") : undefined}
                        />
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="pagination">
          <p>
            Menampilkan <strong>{totalCount}</strong> data
          </p>
          <div>
            <button disabled>‹</button>
            <button className="current">1</button>
            <button disabled>›</button>
          </div>
        </div>
      </section>
      {staffModal && (
        <StaffFormModal
          entity={staffModal.entity}
          profile={staffModal.profile}
          role={role}
          notify={notify}
          onClose={() => setStaffModal(null)}
          onSaved={() => { void fetchData(); }}
        />
      )}
      {importOpen && (
        <StaffImportModal
          onClose={() => setImportOpen(false)}
          onImported={() => { void fetchData(); }}
          notify={notify}
        />
      )}
      {detailProfile && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDetailProfile(null);
        }}>
          <section className="modal staff-detail-modal" role="dialog" aria-modal="true" aria-labelledby="staff-detail-title">
            <header className="modal-head">
              <div><p className="eyebrow">PROFIL LENGKAP</p><h2 id="staff-detail-title">{detailProfile.nama_lengkap}</h2></div>
              <button type="button" aria-label="Tutup detail" onClick={() => setDetailProfile(null)}><span aria-hidden="true">×</span></button>
            </header>
            <div className="modal-body-scroll">
              {staffPhotoUrl(detailProfile) && <img className="staff-photo-preview" src={staffPhotoUrl(detailProfile)} alt={`Foto ${detailProfile.nama_lengkap}`} />}
              <dl className="staff-detail-grid">
                {Object.entries(detailProfile).filter(([key, value]) =>
                  key !== "id" && key !== "program_studi" && key !== "foto" && key !== "foto_profil" &&
                  value !== null && value !== undefined && value !== "",
                ).map(([key, value]) => (
                  <div key={key}>
                    <dt>{key.replace(/_/g, " ")}</dt>
                    <dd>{typeof value === "object" ? "-" : String(value)}</dd>
                  </div>
                ))}
                <div><dt>Program studi</dt><dd>{staffProgramLabel(detailProfile)}</dd></div>
              </dl>
            </div>
            <footer className="modal-footer"><Button variant="secondary" onClick={() => setDetailProfile(null)}>Tutup</Button></footer>
          </section>
        </div>
      )}
      {deleteProfile && (
        <ConfirmDeleteModal
          itemName={deleteProfile.name}
          onClose={() => setDeleteProfile(null)}
          onConfirm={handleDelete}
        />
      )}
    </>
  );
}
