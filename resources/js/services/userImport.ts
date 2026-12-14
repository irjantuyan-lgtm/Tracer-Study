import { strFromU8, unzipSync } from "fflate";
import { ApiError, apiRequest } from "./api";
import { UserRoleOption } from "./user";

export interface UserImportFailure {
  baris: number;
  username: string;
  pesan: string;
}

export interface UserImportResult {
  berhasil: number;
  gagal: number;
  errors: UserImportFailure[];
}

interface UserImportRow {
  rowNumber: number;
  username: string;
  password: string;
  role: string;
  prodi_id: string;
  is_active: string;
}

function parseCsvRows(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted && character === '"' && source[index + 1] === '"') {
      value += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (!quoted && character === ",") {
      row.push(value.trim());
      value = "";
    } else if (!quoted && (character === "\r" || character === "\n")) {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      row.push(value.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      value = "";
    } else {
      value += character;
    }
  }
  row.push(value.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function columnIndex(reference: string): number {
  const letters = reference.match(/[A-Z]+/i)?.[0]?.toUpperCase() || "";
  return [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

function parseXlsxRows(buffer: ArrayBuffer): string[][] {
  try {
    const files = unzipSync(new Uint8Array(buffer));
    const sheetFile = files["xl/worksheets/sheet1.xml"];
    if (!sheetFile) throw new Error("Missing worksheet");
    const parser = new DOMParser();
    const sheet = parser.parseFromString(strFromU8(sheetFile), "application/xml");
    if (sheet.querySelector("parsererror")) throw new Error("Invalid worksheet");

    const sharedStringsFile = files["xl/sharedStrings.xml"];
    const sharedStrings = sharedStringsFile
      ? Array.from(
        parser.parseFromString(strFromU8(sharedStringsFile), "application/xml").getElementsByTagNameNS("*", "si"),
        (item) => Array.from(item.getElementsByTagNameNS("*", "t"), (text) => text.textContent || "").join(""),
      )
      : [];
    return Array.from(sheet.getElementsByTagNameNS("*", "row"), (row) => {
      const values: string[] = [];
      Array.from(row.getElementsByTagNameNS("*", "c")).forEach((cell) => {
        const index = columnIndex(cell.getAttribute("r") || "");
        const type = cell.getAttribute("t");
        const value = type === "inlineStr"
          ? Array.from(cell.getElementsByTagNameNS("*", "t"), (text) => text.textContent || "").join("")
          : cell.getElementsByTagNameNS("*", "v")[0]?.textContent || "";
        values[index] = type === "s" ? sharedStrings[Number(value)] || "" : value;
      });
      return values.map((value) => value || "");
    });
  } catch {
    throw new ApiError("Format Excel tidak sesuai. Gunakan berkas .xlsx atau .csv dengan kolom template.", 422);
  }
}

function parseRows(rows: string[][]): UserImportRow[] {
  const header = (rows[0] || []).map((value) => value.trim().toLowerCase());
  const indexes = new Map(header.map((value, index) => [value, index]));
  if (!indexes.has("username") || !indexes.has("password") || (!indexes.has("role") && !indexes.has("role_id"))) {
    throw new ApiError("Kolom wajib: username, password, dan role atau role_id.", 422);
  }

  return rows.slice(1).map((cells, index) => ({
    rowNumber: index + 2,
    username: (cells[indexes.get("username")!] || "").trim(),
    password: (cells[indexes.get("password")!] || "").trim(),
    role: (cells[indexes.get("role") ?? indexes.get("role_id")!] || "").trim(),
    prodi_id: (cells[indexes.get("prodi_id") ?? -1] || "").trim(),
    is_active: (cells[indexes.get("is_active") ?? -1] || "1").trim(),
  })).filter((row) => row.username || row.password || row.role || row.prodi_id);
}

function resolveRole(value: string, roles: UserRoleOption[]): UserRoleOption | undefined {
  const normalized = value.trim().toLocaleLowerCase("id-ID");
  return roles.find((role) =>
    String(role.id) === normalized || role.nama_role.toLocaleLowerCase("id-ID") === normalized,
  );
}

export async function importUsers(
  file: File,
  roles: UserRoleOption[],
  onProgress: (percentage: number) => void,
): Promise<UserImportResult> {
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith(".xlsx") && !lowerName.endsWith(".csv")) {
    throw new ApiError("Pilih berkas .xlsx atau .csv. Format .xls lama belum didukung.", 422);
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new ApiError("Ukuran berkas maksimal 2 MB.", 422);
  }

  const rows = lowerName.endsWith(".csv")
    ? parseCsvRows(await file.text())
    : parseXlsxRows(await file.arrayBuffer());
  const users = parseRows(rows);
  if (users.length === 0) {
    throw new ApiError("Tidak ada baris akun untuk diimpor.", 422);
  }

  const errors: UserImportFailure[] = [];
  let berhasil = 0;
  for (const [index, user] of users.entries()) {
    const rowNumber = user.rowNumber;
    const role = resolveRole(user.role, roles);
    const activeValue = user.is_active.toLowerCase();
    const isActive = ["1", "true", "aktif", "ya"].includes(activeValue);

    if (!user.username || !user.password || !user.role) {
      errors.push({ baris: rowNumber, username: user.username, pesan: "Username, password, dan role wajib diisi." });
    } else if (user.password.length < 6) {
      errors.push({ baris: rowNumber, username: user.username, pesan: "Password minimal 6 karakter." });
    } else if (!role) {
      errors.push({ baris: rowNumber, username: user.username, pesan: `Role "${user.role}" tidak tersedia untuk akun Anda.` });
    } else if (role.nama_role === "Admin Prodi" && !user.prodi_id) {
      errors.push({ baris: rowNumber, username: user.username, pesan: "prodi_id wajib diisi untuk role Admin Prodi." });
    } else if (user.is_active && !["1", "0", "true", "false", "aktif", "nonaktif", "ya", "tidak"].includes(activeValue)) {
      errors.push({ baris: rowNumber, username: user.username, pesan: "is_active harus bernilai 1/0 atau Aktif/Nonaktif." });
    } else {
      try {
        await apiRequest("/api/users/import-row", {
          method: "POST",
          body: JSON.stringify({
            username: user.username,
            password: user.password,
            role_id: role.id,
            prodi_id: role.nama_role === "Admin Prodi" ? Number(user.prodi_id) : null,
            is_active: isActive,
          }),
        });
        berhasil += 1;
      } catch (error: unknown) {
        errors.push({
          baris: rowNumber,
          username: user.username,
          pesan: error instanceof Error ? error.message : "Gagal membuat akun.",
        });
      }
    }
    onProgress(Math.round(((index + 1) / users.length) * 100));
  }

  return { berhasil, gagal: errors.length, errors };
}
