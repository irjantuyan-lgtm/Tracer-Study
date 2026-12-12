import { strToU8, strFromU8, unzipSync, zipSync } from "fflate";
import { DosenApiItem, PegawaiApiItem } from "../types";
import { apiBlob, apiRequest, ApiError } from "./api";
import { getAuthToken } from "../utils/auth";

export type StaffRecord = DosenApiItem & PegawaiApiItem;
export type StaffFields = Omit<StaffRecord, "id" | "program_studi">;
export type StaffEntity = "lecturers" | "employees";

export interface ImportErrorRow {
  baris: number;
  nidn: string;
  pesan: string;
}

export interface ImportResult {
  berhasil: number;
  gagal: number;
  errors: ImportErrorRow[];
}

export interface ImportResponse {
  status?: string;
  message?: string;
  data: ImportResult;
}

type UploadProgress = (percentage: number) => void;

const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";
const TEMPLATE_FILENAME = "Template_Data_Dosen_Pegawai.xlsx";
const MOCK_DELAY_MS = 400;

export const STAFF_TEMPLATE_HEADERS = [
  "nama_lengkap",
  "gelar_depan",
  "gelar_belakang",
  "nidn",
  "nuptk",
  "nip",
  "nik",
  "jenis_kelamin",
  "tempat_lahir",
  "tanggal_lahir",
  "agama",
  "alamat",
  "rt",
  "rw",
  "kelurahan",
  "kecamatan",
  "kota_kabupaten",
  "provinsi",
  "kode_pos",
  "email",
  "no_telepon",
  "prodi_id",
  "jabatan",
  "status_kepegawaian",
  "pangkat_golongan",
  "pendidikan_terakhir",
  "status_dosen",
] as const;

const mockImportedStaff: DosenApiItem[] = [];
let nextMockId = -1;

function delay(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, MOCK_DELAY_MS));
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
    } else if (!quoted && (character === "\n" || character === "\r")) {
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
  const files = unzipSync(new Uint8Array(buffer));
  const sheetFile = files["xl/worksheets/sheet1.xml"];
  if (!sheetFile) throw new ApiError("Format Excel tidak sesuai template", 422);

  const parser = new DOMParser();
  const sheet = parser.parseFromString(strFromU8(sheetFile), "application/xml");
  if (sheet.querySelector("parsererror")) throw new ApiError("Format Excel tidak sesuai template", 422);

  const sharedFile = files["xl/sharedStrings.xml"];
  const sharedStrings = sharedFile
    ? Array.from(
      parser.parseFromString(strFromU8(sharedFile), "application/xml").getElementsByTagNameNS("*", "si"),
      (item) => Array.from(item.getElementsByTagNameNS("*", "t"), (text) => text.textContent || "").join(""),
    )
    : [];
  const rows: string[][] = [];
  Array.from(sheet.getElementsByTagNameNS("*", "row")).forEach((row) => {
    const values: string[] = [];
    Array.from(row.getElementsByTagNameNS("*", "c")).forEach((cell) => {
      const index = columnIndex(cell.getAttribute("r") || "");
      const type = cell.getAttribute("t");
      const value = type === "inlineStr"
        ? Array.from(cell.getElementsByTagNameNS("*", "t"), (text) => text.textContent || "").join("")
        : cell.getElementsByTagNameNS("*", "v")[0]?.textContent || "";
      values[index] = type === "s" ? sharedStrings[Number(value)] || "" : value;
    });
    rows.push(values.map((value) => value || ""));
  });
  return rows;
}

function parseMockStaffRows(rows: string[][]): {
  records: Array<{ rowNumber: number; fields: Record<string, string> }>;
  errors: ImportErrorRow[];
} {
  const headers = (rows[0] || []).map((value) => value.trim().toLowerCase());
  const headerIndexes = new Map(headers.map((header, index) => [header, index]));
  if (!headerIndexes.has("nama_lengkap") || !headerIndexes.has("prodi_id")) {
    throw new ApiError("Format Excel tidak sesuai template", 422);
  }

  const records: Array<{ rowNumber: number; fields: Record<string, string> }> = [];
  const errors: ImportErrorRow[] = [];
  rows.slice(1).forEach((row, index) => {
    const fields: Record<string, string> = {};
    STAFF_TEMPLATE_HEADERS.forEach((field) => {
      const column = headerIndexes.get(field);
      if (column !== undefined) fields[field] = (row[column] || "").trim();
    });

    if (Object.values(fields).every((value) => value === "")) return;
    const identifier = fields.nidn || fields.nuptk || "";
    if (!fields.nama_lengkap || !fields.prodi_id || (!fields.nidn && !fields.nuptk)) {
      errors.push({
        baris: index + 2,
        nidn: identifier,
        pesan: "Nama lengkap, prodi_id, dan NIDN atau NUPTK wajib diisi.",
      });
      return;
    }

    records.push({ rowNumber: index + 2, fields });
  });
  return { records, errors };
}

export async function listDosen(): Promise<DosenApiItem[]> {
  const { data } = await apiRequest<DosenApiItem[]>("/api/dosen");
  return [...(Array.isArray(data) ? data : []), ...mockImportedStaff];
}

export async function saveStaff(
  entity: StaffEntity,
  id: number | undefined,
  fields: Record<string, string | number | null>,
  photo?: File,
): Promise<string | undefined> {
  const basePath = entity === "lecturers" ? "/api/dosen" : "/api/pegawai";
  const path = id === undefined ? basePath : `${basePath}/${id}`;
  let body: BodyInit;
  let method: "POST" | "PUT" = id === undefined ? "POST" : "PUT";

  if (photo) {
    const formData = new FormData();
    Object.entries(fields).forEach(([key, value]) => formData.append(key, String(value ?? "")));
    formData.append("foto", photo);
    if (id !== undefined) {
      formData.append("_method", "PUT");
      method = "POST";
    }
    body = formData;
  } else {
    body = JSON.stringify(fields);
  }

  const result = await apiRequest<unknown>(path, {
    method,
    body,
  });
  return result.message;
}

export async function deleteDosen(id: number): Promise<string | undefined> {
  const result = await apiRequest<unknown>(`/api/dosen/${id}`, { method: "DELETE" });
  return result.message;
}

export async function downloadDosenTemplate(): Promise<Blob> {
  if (!USE_MOCK) {
    return apiBlob(
      "/api/admin/dosen/template",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json",
    );
  }

  await delay();
  const buffer = zipSync({
    "[Content_Types].xml": strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      "</Types>",
    ),
    "_rels/.rels": strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      "</Relationships>",
    ),
    "xl/workbook.xml": strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets><sheet name="Data Dosen Pegawai" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      "</Relationships>",
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1">' +
      STAFF_TEMPLATE_HEADERS.map((header, index) => {
        let column = index + 1;
        let reference = "";
        while (column > 0) {
          const remainder = (column - 1) % 26;
          reference = String.fromCharCode(65 + remainder) + reference;
          column = Math.floor((column - 1) / 26);
        }
        return `<c r="${reference}1" t="inlineStr"><is><t>${header}</t></is></c>`;
      }).join("") +
      "</row></sheetData></worksheet>",
    ),
  }, { level: 0 });
  return new Blob([buffer as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

function requestImport(
  file: File,
  onProgress: UploadProgress,
): Promise<ImportResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/dosen/import");
    xhr.setRequestHeader("Accept", "application/json");
    const token = getAuthToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onerror = () => reject(new ApiError("Gagal terhubung ke server.", 0));
    xhr.onload = () => {
      let json: ImportResponse;
      try {
        json = JSON.parse(xhr.responseText) as ImportResponse;
      } catch {
        json = { status: "error", message: "Format respons server tidak valid.", data: { berhasil: 0, gagal: 0, errors: [] } };
      }

      if (xhr.status < 200 || xhr.status >= 300 || json.status === "error") {
        const message = xhr.status === 422
          ? json.message || "Format Excel tidak sesuai template"
          : xhr.status === 403
            ? "Anda tidak memiliki hak akses"
            : json.message || "Gagal mengimpor data.";
        reject(new ApiError(message, xhr.status, (json as unknown as { errors?: Record<string, string[]> }).errors || {}));
        return;
      }
      onProgress(100);
      resolve(json);
    };

    const formData = new FormData();
    formData.append("file_excel", file);
    xhr.send(formData);
  });
}

async function importMockFile(file: File, onProgress: UploadProgress): Promise<ImportResponse> {
  onProgress(15);
  await delay();
  if (file.name.toLowerCase().endsWith(".xls") && !file.name.toLowerCase().endsWith(".xlsx")) {
    throw new ApiError("Mode simulasi mendukung berkas .xlsx atau .csv. Simpan berkas .xls sebagai .xlsx.", 422);
  }

  let rows: string[][];
  try {
    if (file.name.toLowerCase().endsWith(".csv")) {
      rows = parseCsvRows(await file.text());
    } else {
      rows = parseXlsxRows(await file.arrayBuffer());
    }
  } catch {
    throw new ApiError("Format Excel tidak sesuai template", 422);
  }
  onProgress(60);

  const { records, errors } = parseMockStaffRows(rows);
  records.forEach(({ fields }) => {
    mockImportedStaff.push({
      ...(fields as unknown as DosenApiItem),
      id: nextMockId--,
      prodi_id: Number(fields.prodi_id),
      nama_lengkap: fields.nama_lengkap,
      nidn: fields.nidn || null,
      nuptk: fields.nuptk || null,
      jabatan: fields.jabatan || null,
    });
  });
  onProgress(100);

  return {
    status: "success",
    message: "Impor data berhasil diproses.",
    data: {
      berhasil: records.length,
      gagal: errors.length,
      errors,
    },
  };
}

export async function importDosen(
  file: File,
  onProgress: UploadProgress,
): Promise<ImportResponse> {
  if (USE_MOCK) return importMockFile(file, onProgress);
  return requestImport(file, onProgress);
}

export function isMockMode(): boolean {
  return USE_MOCK;
}

export { TEMPLATE_FILENAME };
