import { useEffect, useMemo, useState } from "react";
import { DosenApiItem, ProdiApiItem, Role } from "../types";
import { directoryData } from "../data";
import { PageIntro, Button, Toolbar, TableActions } from "../components/common";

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
  openEdit: (item: { dosen?: DosenApiItem; prodi?: ProdiApiItem; name: string }) => void;
  refreshKey?: number;
}) {
  const [search, setSearch] = useState("");
  const [dosenList, setDosenList] = useState<DosenApiItem[]>([]);
  const [prodiList, setProdiList] = useState<ProdiApiItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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

  const readOnly = role === "faculty";

  const fetchData = async () => {
    if (type === "employees") return;
    setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("token");
      const endpoint = type === "lecturers" ? "/api/dosen" : "/api/program-studi";
      const res = await fetch(endpoint, {
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || `Gagal memuat ${meta.title.toLowerCase()}`);
        return;
      }
      if (Array.isArray(json.data)) {
        if (type === "lecturers") setDosenList(json.data);
        else setProdiList(json.data);
      }
    } catch {
      setError("Gagal terhubung ke server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [type, refreshKey]);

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
    return directoryData.employees.filter((row) =>
      row.join(" ").toLowerCase().includes(search.toLowerCase()),
    );
  }, [search]);

  const handleDelete = async (id: number, label: string) => {
    if (!window.confirm(`Hapus data "${label}" secara permanen?`)) return;
    try {
      const token = localStorage.getItem("token");
      const endpoint =
        type === "lecturers" ? `/api/dosen/${id}` : `/api/program-studi/${id}`;
      const res = await fetch(endpoint, {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.message || `Gagal menghapus ${label}`);
        return;
      }
      notify(json.message || `${label} berhasil dihapus`);
      fetchData();
    } catch {
      notify("Gagal terhubung ke server");
    }
  };

  const handleExportCsv = () => {
    let header: string[] = [];
    let csvBody: string[][] = [];

    if (type === "lecturers") {
      header = ["Nama", "NIDN", "Program Studi"];
      csvBody = filteredDosen.map((d) => [
        d.nama_lengkap,
        d.nidn,
        d.program_studi?.nama_prodi || `Prodi #${d.prodi_id}`,
      ]);
    } else if (type === "programs") {
      header = ["Nama Program Studi", "Kode Prodi", "Jenjang"];
      csvBody = filteredProdi.map((p) => [p.nama_prodi, p.kode_prodi, p.jenjang]);
    } else {
      header = ["Nama", "NIP Pegawai", "Unit Kerja", "Status"];
      csvBody = employeeRows;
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

  return (
    <>
      <PageIntro
        eyebrow={meta.eyebrow}
        title={meta.title}
        description={
          readOnly
            ? `${meta.description} Anda memiliki akses lihat saja.`
            : meta.description
        }
        action={
          readOnly ? (
            <b className="badge info large">Mode Lihat</b>
          ) : (
            <Button icon="plus" onClick={openModal}>
              Tambah Data
            </Button>
          )
        }
      />
      <section className="panel table-panel">
        <Toolbar search={search} setSearch={setSearch}>
          <Button variant="secondary" icon="download" onClick={handleExportCsv}>
            Ekspor
          </Button>
        </Toolbar>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>{type === "programs" ? "Nama Program Studi" : "Nama"}</th>
                <th>{meta.id}</th>
                <th>{meta.unit}</th>
                <th>Status</th>
                {!readOnly && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={!readOnly ? 6 : 5} style={{ textAlign: "center", padding: "24px" }}>
                    Memuat {meta.title.toLowerCase()}...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td
                    colSpan={!readOnly ? 6 : 5}
                    style={{ textAlign: "center", padding: "24px", color: "#dc2626" }}
                  >
                    {error}
                  </td>
                </tr>
              ) : totalCount === 0 ? (
                <tr>
                  <td colSpan={!readOnly ? 6 : 5} style={{ textAlign: "center", padding: "24px" }}>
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
                    <td>
                      <b className="badge success">Aktif</b>
                    </td>
                    {!readOnly && (
                      <td>
                        <TableActions
                          onEdit={() => openEdit({ dosen: d, name: d.nama_lengkap })}
                          onDelete={() => handleDelete(d.id, d.nama_lengkap)}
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
                    {!readOnly && (
                      <td>
                        <TableActions
                          onEdit={() => openEdit({ prodi: p, name: p.nama_prodi })}
                          onDelete={() => handleDelete(p.id, p.nama_prodi)}
                        />
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                employeeRows.map((row, index) => (
                  <tr key={row[1]}>
                    <td>{String(index + 1).padStart(2, "0")}</td>
                    <td>
                      <strong>{row[0]}</strong>
                    </td>
                    <td>{row[1]}</td>
                    <td>{row[2]}</td>
                    <td>
                      <b className={`badge ${row[3] === "Aktif" ? "success" : "info"}`}>
                        {row[3]}
                      </b>
                    </td>
                    {!readOnly && (
                      <td>
                        <TableActions
                          onEdit={() => openEdit({ name: row[0] })}
                          onDelete={() =>
                            notify("Endpoint data pegawai belum tersedia di backend")
                          }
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
    </>
  );
}
