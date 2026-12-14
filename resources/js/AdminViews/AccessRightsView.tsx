import { useEffect, useMemo, useState } from "react";
import { Button, PageIntro } from "../components/common";
import { ApiError, apiRequest } from "../services/api";

interface AccessRole {
  id: number;
  nama_role: string;
}

interface Permission {
  id: number;
  nama_permission: string;
  grup: string;
  label: string;
}

interface AccessRightsData {
  roles: AccessRole[];
  permissions: Permission[];
  matriks: Record<string, number[]>;
  terkunci: Record<string, number[]>;
}

type Matrix = Record<string, number[]>;

function sameMatrix(first: Matrix, second: Matrix, roleIds: number[]): boolean {
  return roleIds.every((roleId) => {
    const firstIds = [...(first[String(roleId)] || [])].sort((a, b) => a - b);
    const secondIds = [...(second[String(roleId)] || [])].sort((a, b) => a - b);
    return firstIds.length === secondIds.length &&
      firstIds.every((permissionId, index) => permissionId === secondIds[index]);
  });
}

export function AccessRightsView({
  onDirtyChange,
  notify,
}: {
  onDirtyChange: (dirty: boolean) => void;
  notify: (message: string) => void;
}) {
  const [roles, setRoles] = useState<AccessRole[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [savedMatrix, setSavedMatrix] = useState<Matrix>({});
  const [matrix, setMatrix] = useState<Matrix>({});
  const [lockedMatrix, setLockedMatrix] = useState<Matrix>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const superRoleIds = useMemo(
    () => new Set(roles.filter((role) => role.nama_role === "Superadmin").map((role) => role.id)),
    [roles],
  );
  const editableRoleIds = useMemo(
    () => roles.filter((role) => !superRoleIds.has(role.id)).map((role) => role.id),
    [roles, superRoleIds],
  );
  const groups = useMemo(
    () => Array.from(new Set(permissions.map((permission) => permission.grup))),
    [permissions],
  );
  const dirty = !sameMatrix(matrix, savedMatrix, editableRoleIds);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<AccessRightsData>("/api/admin/hak-akses")
      .then(({ data }) => {
        if (!active) return;
        const receivedMatrix = Object.fromEntries(
          Object.entries(data.matriks || {}).map(([roleId, permissionIds]) => [
            roleId,
            Array.isArray(permissionIds) ? permissionIds : [],
          ]),
        );
        setRoles(Array.isArray(data.roles) ? data.roles : []);
        setPermissions(Array.isArray(data.permissions) ? data.permissions : []);
        setSavedMatrix(receivedMatrix);
        setMatrix(receivedMatrix);
        setLockedMatrix(data.terkunci || {});
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof ApiError && loadError.status === 404
              ? "Endpoint hak akses tidak ditemukan. Pastikan backend sudah diperbarui."
              : loadError instanceof Error
                ? loadError.message
                : "Gagal memuat hak akses.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const updateRolePermissions = (roleId: number, permissionIds: number[]) => {
    setMatrix((current) => ({ ...current, [String(roleId)]: permissionIds }));
    setFeedback("");
  };

  const togglePermission = (roleId: number, permissionId: number, checked: boolean) => {
    if ((lockedMatrix[String(roleId)] || []).includes(permissionId)) return;
    const currentIds = matrix[String(roleId)] || [];
    updateRolePermissions(
      roleId,
      checked
        ? Array.from(new Set([...currentIds, permissionId]))
        : currentIds.filter((id) => id !== permissionId),
    );
  };

  const toggleGroup = (roleId: number, groupPermissions: Permission[], checked: boolean) => {
    const lockedIds = lockedMatrix[String(roleId)] || [];
    const groupIds = groupPermissions
      .filter((permission) => !lockedIds.includes(permission.id))
      .map((permission) => permission.id);
    const currentIds = matrix[String(roleId)] || [];
    updateRolePermissions(
      roleId,
      checked
        ? Array.from(new Set([...currentIds, ...groupIds]))
        : currentIds.filter((id) => !groupIds.includes(id)),
    );
  };

  const toggleRole = (roleId: number, checked: boolean) => {
    const lockedIds = lockedMatrix[String(roleId)] || [];
    updateRolePermissions(
      roleId,
      checked ? permissions.filter((permission) => !lockedIds.includes(permission.id)).map((permission) => permission.id) : [],
    );
  };

  const cancelChanges = () => {
    setMatrix(savedMatrix);
    setFeedback("");
    notify("Perubahan hak akses dibatalkan.");
  };

  const saveChanges = async () => {
    const changedRoleIds = editableRoleIds.filter((roleId) =>
      !sameMatrix(
        { [String(roleId)]: matrix[String(roleId)] || [] },
        { [String(roleId)]: savedMatrix[String(roleId)] || [] },
        [roleId],
      ),
    );
    if (changedRoleIds.length === 0) return;

    setSaving(true);
    setError("");
    setFeedback("");
    const outcomes = await Promise.allSettled(
      changedRoleIds.map((roleId) =>
        apiRequest<unknown>(`/api/admin/hak-akses/${roleId}`, {
          method: "PUT",
          body: JSON.stringify({ permission_ids: matrix[String(roleId)] || [] }),
        }),
      ),
    );

    const successfulIds = changedRoleIds.filter((_, index) => outcomes[index].status === "fulfilled");
    const failedMessages = outcomes.flatMap((outcome) =>
      outcome.status === "rejected"
        ? [outcome.reason instanceof Error ? outcome.reason.message : "Gagal menyimpan hak akses."]
        : [],
    );
    if (successfulIds.length > 0) {
      setSavedMatrix((current) => {
        const next = { ...current };
        successfulIds.forEach((roleId) => {
          next[String(roleId)] = matrix[String(roleId)] || [];
        });
        return next;
      });
    }

    if (failedMessages.length > 0) {
      const message = `Sebagian perubahan gagal disimpan: ${failedMessages.join(" ")}`;
      setError(message);
      notify(message);
    } else {
      setFeedback("Hak akses berhasil disimpan.");
      notify("Hak akses berhasil disimpan.");
    }
    setSaving(false);
  };

  return (
    <>
      <PageIntro
        eyebrow="KONTROL AKSES"
        title="Hak Akses"
        description="Atur izin setiap role berdasarkan kelompok fitur."
      />
      {error && !loading && (
        <section className="panel" style={{ padding: "24px" }} role="alert">
          <p className="form-error">{error}</p>
          <p className="muted">
            Matriks tidak dapat ditampilkan atau disimpan sampai endpoint daftar dan simpan hak akses tersedia.
          </p>
        </section>
      )}
      {feedback && <p className="form-success" role="status">{feedback}</p>}
      {loading ? (
        <section className="panel" style={{ padding: "24px", textAlign: "center" }}>
          Memuat matriks hak akses...
        </section>
      ) : error ? null : permissions.length === 0 ? (
        <section className="panel" style={{ padding: "24px", textAlign: "center" }}>
          Tidak ada data hak akses.
        </section>
      ) : (
        <>
          <section className="panel table-panel">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Hak Akses</th>
                    {roles.map((role) => (
                      <th key={role.id}>
                        <div style={{ display: "grid", gap: "8px", justifyItems: "center" }}>
                          <span>{role.nama_role}</span>
                          <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            {(() => {
                              const lockedIds = lockedMatrix[String(role.id)] || [];
                              const editablePermissions = permissions.filter((permission) => !lockedIds.includes(permission.id));
                              return (
                                <input
                                  type="checkbox"
                                  aria-label={`Pilih semua hak untuk ${role.nama_role}`}
                                  checked={superRoleIds.has(role.id) || (
                                    editablePermissions.length > 0 &&
                                    editablePermissions.every((permission) =>
                                      (matrix[String(role.id)] || []).includes(permission.id),
                                    )
                                  )}
                                  disabled={saving || superRoleIds.has(role.id) || editablePermissions.length === 0}
                                  onChange={(event) => toggleRole(role.id, event.target.checked)}
                                />
                              );
                            })()}
                            <small>Pilih semua</small>
                          </label>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {groups.map((group) => {
                    const groupPermissions = permissions.filter((permission) => permission.grup === group);
                    return (
                      <FragmentGroup
                        key={group}
                        group={group}
                        permissions={groupPermissions}
                        roles={roles}
                        matrix={matrix}
                        lockedMatrix={lockedMatrix}
                        superRoleIds={superRoleIds}
                        saving={saving}
                        onToggleGroup={toggleGroup}
                        onTogglePermission={togglePermission}
                      />
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          <div className="action-row" style={{ justifyContent: "flex-end", marginTop: "16px" }}>
            <Button variant="secondary" disabled={!dirty || saving} onClick={cancelChanges}>
              Batalkan perubahan
            </Button>
            <Button disabled={!dirty || saving} onClick={() => void saveChanges()}>
              {saving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </>
      )}
    </>
  );
}

function FragmentGroup({
  group,
  permissions,
  roles,
  matrix,
  lockedMatrix,
  superRoleIds,
  saving,
  onToggleGroup,
  onTogglePermission,
}: {
  group: string;
  permissions: Permission[];
  roles: AccessRole[];
  matrix: Matrix;
  lockedMatrix: Matrix;
  superRoleIds: Set<number>;
  saving: boolean;
  onToggleGroup: (roleId: number, permissions: Permission[], checked: boolean) => void;
  onTogglePermission: (roleId: number, permissionId: number, checked: boolean) => void;
}) {
  return (
    <>
      <tr>
        <th>{group}</th>
        {roles.map((role) => {
          const permissionIds = matrix[String(role.id)] || [];
          const lockedIds = lockedMatrix[String(role.id)] || [];
          const editablePermissions = permissions.filter((permission) => !lockedIds.includes(permission.id));
          const checked = editablePermissions.length > 0 &&
            editablePermissions.every((permission) => permissionIds.includes(permission.id));
          return (
            <th key={role.id}>
              <label style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                <input
                  type="checkbox"
                  aria-label={`Pilih semua ${group} untuk ${role.nama_role}`}
                  checked={superRoleIds.has(role.id) || checked}
                  disabled={saving || superRoleIds.has(role.id) || editablePermissions.length === 0}
                  onChange={(event) => onToggleGroup(role.id, permissions, event.target.checked)}
                />
                <small>Pilih grup</small>
              </label>
            </th>
          );
        })}
      </tr>
      {permissions.map((permission) => (
        <tr key={permission.id}>
          <td>
            <strong>{permission.label}</strong>
            <div className="muted">{permission.nama_permission}</div>
          </td>
          {roles.map((role) => {
            const locked = (lockedMatrix[String(role.id)] || []).includes(permission.id);
            return (
              <td key={role.id} style={{ textAlign: "center" }}>
                <input
                  type="checkbox"
                  aria-label={`${permission.label} — ${role.nama_role}`}
                  checked={superRoleIds.has(role.id) || (matrix[String(role.id)] || []).includes(permission.id)}
                  disabled={saving || superRoleIds.has(role.id) || locked}
                  onChange={(event) =>
                    onTogglePermission(role.id, permission.id, event.target.checked)
                  }
                />
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}
