import { SaleEntry } from '../types/sales';
import { getTodayISO } from '../utils/format';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3/files';

export const DRIVE_FOLDER_NAME = 'MD WOODCHIP';
export const DRIVE_DB_FILENAME = 'md_woodchip_data.json';

export interface DriveFileMeta {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'Sesi akses Google Drive berakhir. Silakan hubungkan kembali.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

async function driveFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthError();
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `Google Drive API error (${res.status})`);
  }
  return res;
}

export async function findOrCreateDriveFolder(accessToken: string): Promise<DriveFileMeta> {
  const query = encodeURIComponent(
    `name = '${DRIVE_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const fields = encodeURIComponent('files(id,name,mimeType,modifiedTime,webViewLink)');
  const listRes = await driveFetch(
    `${DRIVE_API_BASE}?q=${query}&fields=${fields}&spaces=drive&pageSize=5`,
    accessToken
  );
  const listJson = (await listRes.json()) as { files?: DriveFileMeta[] };
  if (listJson.files && listJson.files.length > 0) {
    return listJson.files[0];
  }

  const createRes = await driveFetch(
    `${DRIVE_API_BASE}?fields=${fields}`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: DRIVE_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );
  return (await createRes.json()) as DriveFileMeta;
}

export async function listDriveFolderFiles(
  accessToken: string,
  folderId: string
): Promise<DriveFileMeta[]> {
  const query = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const fields = encodeURIComponent('files(id,name,mimeType,size,modifiedTime,webViewLink)');
  const res = await driveFetch(
    `${DRIVE_API_BASE}?q=${query}&fields=${fields}&orderBy=modifiedTime desc&pageSize=100`,
    accessToken
  );
  const json = (await res.json()) as { files?: DriveFileMeta[] };
  return json.files || [];
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  content: string,
  contentType: string
): { body: string; boundary: string } {
  const boundary = `md_woodchip_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const body =
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${contentType}; charset=UTF-8\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;
  return { body, boundary };
}

export async function createDriveDatabaseFile(
  accessToken: string,
  folderId: string,
  entries: SaleEntry[]
): Promise<DriveFileMeta> {
  const payload = JSON.stringify(
    {
      app: 'MD WOODCHIP',
      updatedAt: new Date().toISOString(),
      totalEntries: entries.length,
      entries,
    },
    null,
    2
  );

  const { body, boundary } = buildMultipartBody(
    {
      name: DRIVE_DB_FILENAME,
      mimeType: 'application/json',
      parents: [folderId],
    },
    payload,
    'application/json'
  );

  const fields = encodeURIComponent('id,name,mimeType,size,modifiedTime,webViewLink');
  const res = await driveFetch(
    `${DRIVE_UPLOAD_BASE}?uploadType=multipart&fields=${fields}`,
    accessToken,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  return (await res.json()) as DriveFileMeta;
}

export async function updateDriveDatabaseFile(
  accessToken: string,
  fileId: string,
  entries: SaleEntry[]
): Promise<DriveFileMeta> {
  const payload = JSON.stringify(
    {
      app: 'MD WOODCHIP',
      updatedAt: new Date().toISOString(),
      totalEntries: entries.length,
      entries,
    },
    null,
    2
  );

  const { body, boundary } = buildMultipartBody(
    {
      name: DRIVE_DB_FILENAME,
      mimeType: 'application/json',
    },
    payload,
    'application/json'
  );

  const fields = encodeURIComponent('id,name,mimeType,size,modifiedTime,webViewLink');
  const res = await driveFetch(
    `${DRIVE_UPLOAD_BASE}/${encodeURIComponent(fileId)}?uploadType=multipart&fields=${fields}`,
    accessToken,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  return (await res.json()) as DriveFileMeta;
}

export async function downloadDriveSalesJson(
  accessToken: string,
  fileId: string
): Promise<SaleEntry[]> {
  const res = await driveFetch(
    `${DRIVE_API_BASE}/${encodeURIComponent(fileId)}?alt=media`,
    accessToken
  );
  const raw = (await res.json()) as unknown;

  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { entries?: unknown[] }).entries)
      ? (raw as { entries: unknown[] }).entries
      : null;

  if (!list) {
    throw new Error('Format file JSON di Google Drive tidak valid.');
  }

  const nowISO = new Date().toISOString();
  return list
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).tanggal === 'string' &&
        typeof (item as Record<string, unknown>).namaSupir === 'string' &&
        typeof (item as Record<string, unknown>).kg === 'number' &&
        typeof (item as Record<string, unknown>).harga === 'number' &&
        typeof (item as Record<string, unknown>).total === 'number'
    )
    .map((item, idx) => ({
      id:
        typeof item.id === 'string' && item.id
          ? item.id
          : `drv-${Date.now()}-${idx}`,
      notaNo:
        typeof item.notaNo === 'string' && item.notaNo
          ? item.notaNo
          : `MDW-${String(item.tanggal).replace(/-/g, '').slice(2)}-${idx + 1}`,
      tanggal: String(item.tanggal),
      namaSupir: String(item.namaSupir),
      nomorPolisi: typeof item.nomorPolisi === 'string' ? item.nomorPolisi : '',
      kg: Number(item.kg),
      harga: Number(item.harga),
      total: Number(item.total),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : nowISO,
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : nowISO,
    }));
}

export async function uploadCsvReportToDrive(
  accessToken: string,
  folderId: string,
  entries: SaleEntry[]
): Promise<DriveFileMeta> {
  const headers = [
    'No',
    'No. Nota',
    'Tanggal',
    'Nama Supir',
    'Nomor Polisi',
    'Berat (Kg)',
    'Harga / Kg (Rp)',
    'Total (Rp)',
  ];

  const escapeCell = (val: string | number): string => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = entries.map((entry, idx) => [
    idx + 1,
    entry.notaNo,
    entry.tanggal,
    entry.namaSupir,
    entry.nomorPolisi || '-',
    entry.kg,
    entry.harga,
    entry.total,
  ]);

  const totalKg = entries.reduce((sum, e) => sum + e.kg, 0);
  const grandTotal = entries.reduce((sum, e) => sum + e.total, 0);
  rows.push(['', '', '', 'TOTAL KESELURUHAN', '', totalKg, '', grandTotal]);

  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');

  const now = new Date();
  const timeTag = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  const fileName = `MD_WOODCHIP_Laporan_${getTodayISO()}_${timeTag}.csv`;

  const { body, boundary } = buildMultipartBody(
    {
      name: fileName,
      mimeType: 'text/csv',
      parents: [folderId],
    },
    csvContent,
    'text/csv'
  );

  const fields = encodeURIComponent('id,name,mimeType,size,modifiedTime,webViewLink');
  const res = await driveFetch(
    `${DRIVE_UPLOAD_BASE}?uploadType=multipart&fields=${fields}`,
    accessToken,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  return (await res.json()) as DriveFileMeta;
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  await driveFetch(`${DRIVE_API_BASE}/${encodeURIComponent(fileId)}`, accessToken, {
    method: 'DELETE',
  });
}
