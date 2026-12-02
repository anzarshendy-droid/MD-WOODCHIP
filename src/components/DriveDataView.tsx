import React, { useCallback, useEffect, useState } from 'react';
import {
  DownloadCloud,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  HardDrive,
  RefreshCw,
  Save,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  createDriveDatabaseFile,
  deleteDriveFile,
  downloadDriveSalesJson,
  DRIVE_DB_FILENAME,
  DRIVE_FOLDER_NAME,
  DriveAuthError,
  DriveFileMeta,
  findOrCreateDriveFolder,
  listDriveFolderFiles,
  updateDriveDatabaseFile,
  uploadCsvReportToDrive,
} from '../services/googleDrive';
import { SaleEntry } from '../types/sales';
import { ConfirmModal } from './ConfirmModal';
import { GoogleSignInButton } from './GoogleSignInButton';

interface DriveDataViewProps {
  entries: SaleEntry[];
  driveToken: string | null;
  userEmail?: string | null;
  onConnectDrive: () => Promise<void>;
  onTokenExpired: () => void;
  onReplaceAllEntries: (entries: SaleEntry[]) => Promise<void> | void;
  onMergeEntries: (entries: SaleEntry[]) => Promise<void> | void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

function formatBytes(sizeStr?: string): string {
  const bytes = Number(sizeStr || 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTimeID(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export const DriveDataView: React.FC<DriveDataViewProps> = ({
  entries,
  driveToken,
  userEmail,
  onConnectDrive,
  onTokenExpired,
  onReplaceAllEntries,
  onMergeEntries,
  onNotify,
}) => {
  const [folder, setFolder] = useState<DriveFileMeta | null>(null);
  const [files, setFiles] = useState<DriveFileMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Explicit confirmation states (mandatory before mutating/deleting user Drive files)
  const [confirmOverwriteDb, setConfirmOverwriteDb] = useState<DriveFileMeta | null>(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<DriveFileMeta | null>(null);
  const [restorePreview, setRestorePreview] = useState<{
    fileName: string;
    entries: SaleEntry[];
  } | null>(null);

  const dbFile = files.find((f) => f.name === DRIVE_DB_FILENAME) || null;

  const refreshDrive = useCallback(async () => {
    if (!driveToken) return;
    setLoading(true);
    try {
      const targetFolder = await findOrCreateDriveFolder(driveToken);
      setFolder(targetFolder);
      const folderFiles = await listDriveFolderFiles(driveToken, targetFolder.id);
      setFiles(folderFiles);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onTokenExpired();
        onNotify(err.message, 'error');
      } else {
        onNotify('Gagal memuat daftar file Google Drive.', 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [driveToken, onTokenExpired, onNotify]);

  useEffect(() => {
    if (driveToken) {
      void refreshDrive();
    } else {
      setFolder(null);
      setFiles([]);
    }
  }, [driveToken, refreshDrive]);

  const handleSaveDatabaseClick = async () => {
    if (!driveToken) return;
    let activeFolder = folder;
    if (!activeFolder) {
      activeFolder = await findOrCreateDriveFolder(driveToken);
      setFolder(activeFolder);
    }

    if (dbFile) {
      // Existing file will be overwritten: require explicit confirmation first
      setConfirmOverwriteDb(dbFile);
      return;
    }

    setBusyAction('save-db');
    try {
      await createDriveDatabaseFile(driveToken, activeFolder.id, entries);
      onNotify(`Database (${entries.length} transaksi) berhasil dibuat di Google Drive.`);
      await refreshDrive();
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onTokenExpired();
        onNotify(err.message, 'error');
      } else {
        onNotify('Gagal menyimpan database ke Google Drive.', 'error');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmOverwriteDatabase = async () => {
    if (!driveToken || !confirmOverwriteDb) return;
    const target = confirmOverwriteDb;
    setConfirmOverwriteDb(null);
    setBusyAction('save-db');
    try {
      await updateDriveDatabaseFile(driveToken, target.id, entries);
      onNotify(`File ${target.name} di Google Drive berhasil diperbarui (${entries.length} transaksi).`);
      await refreshDrive();
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onTokenExpired();
        onNotify(err.message, 'error');
      } else {
        onNotify('Gagal memperbarui file di Google Drive.', 'error');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleLoadJsonFile = async (file: DriveFileMeta) => {
    if (!driveToken) return;
    setBusyAction(`load-${file.id}`);
    try {
      const loadedEntries = await downloadDriveSalesJson(driveToken, file.id);
      if (loadedEntries.length === 0) {
        onNotify(`File ${file.name} tidak berisi data transaksi.`, 'error');
        return;
      }
      setRestorePreview({ fileName: file.name, entries: loadedEntries });
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onTokenExpired();
        onNotify(err.message, 'error');
      } else {
        onNotify(`Gagal membaca file ${file.name} dari Google Drive.`, 'error');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadCsv = async () => {
    if (!driveToken) return;
    setBusyAction('upload-csv');
    try {
      const activeFolder = folder || (await findOrCreateDriveFolder(driveToken));
      setFolder(activeFolder);
      const created = await uploadCsvReportToDrive(driveToken, activeFolder.id, entries);
      onNotify(`Laporan ${created.name} tersimpan ke folder Google Drive.`);
      await refreshDrive();
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onTokenExpired();
        onNotify(err.message, 'error');
      } else {
        onNotify('Gagal menyimpan laporan CSV ke Google Drive.', 'error');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmDeleteFile = async () => {
    if (!driveToken || !confirmDeleteTarget) return;
    const target = confirmDeleteTarget;
    setConfirmDeleteTarget(null);
    setBusyAction(`del-${target.id}`);
    try {
      await deleteDriveFile(driveToken, target.id);
      onNotify(`File ${target.name} telah dihapus dari Google Drive.`);
      await refreshDrive();
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onTokenExpired();
        onNotify(err.message, 'error');
      } else {
        onNotify(`Gagal menghapus file ${target.name}.`, 'error');
      }
    } finally {
      setBusyAction(null);
    }
  };

  if (!driveToken) {
    return (
      <section className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-8 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="max-w-lg mx-auto text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#0F3566]/10 text-[#0F3566] flex items-center justify-center mx-auto">
            <HardDrive className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0F3566]">
              Simpan Semua Data di Google Drive
            </h2>
            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
              Hubungkan akun Google Anda untuk menyimpan seluruh database penjualan (
              <span className="font-mono">{DRIVE_DB_FILENAME}</span>) dan laporan CSV di folder{' '}
              <strong>{DRIVE_FOLDER_NAME}</strong> pada Google Drive Anda agar mudah dibuka dari
              Android, laptop, maupun iPad.
            </p>
          </div>
          <div className="pt-2 flex justify-center">
            <GoogleSignInButton
              onClick={() => void onConnectDrive()}
              label="Sign in with Google"
            />
          </div>
          {userEmail && (
            <p className="text-[11px] text-slate-500">
              Akun aktif: <strong>{userEmail}</strong> (klik tombol di atas untuk mengizinkan akses
              file Google Drive pada sesi ini).
            </p>
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Top Drive Summary & Actions */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4 sm:space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#3D7B2B] flex items-center justify-center shrink-0">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#0F3566]">
                Folder Google Drive: {DRIVE_FOLDER_NAME}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed break-words">
                {userEmail ? `Terhubung ke ${userEmail}` : 'Terhubung ke Google Drive'} ·{' '}
                {dbFile
                  ? `Terakhir diperbarui ${formatDateTimeID(dbFile.modifiedTime)}`
                  : 'Belum ada file database di Drive'}
              </p>
            </div>
          </div>

          <div
            className={`${
              folder?.webViewLink ? 'grid grid-cols-2' : 'flex'
            } sm:flex sm:items-center gap-2 shrink-0`}
          >
            {folder?.webViewLink && (
              <a
                href={folder.webViewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F3566] transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>Buka Folder</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => void refreshDrive()}
              disabled={loading}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => void handleSaveDatabaseClick()}
            disabled={busyAction !== null}
            className="flex items-center justify-between gap-3 min-h-[60px] px-4 py-3.5 rounded-xl bg-[#3D7B2B] hover:bg-[#316322] text-white text-left disabled:opacity-50 transition-colors"
          >
            <div className="min-w-0">
              <p className="text-xs font-bold">
                {dbFile ? 'Perbarui Database Drive' : 'Simpan Database ke Drive'}
              </p>
              <p className="text-[11px] text-emerald-100 mt-0.5 truncate">
                Simpan {entries.length} transaksi ke {DRIVE_DB_FILENAME}
              </p>
            </div>
            {dbFile ? (
              <Save className="w-4 h-4 shrink-0" />
            ) : (
              <UploadCloud className="w-4 h-4 shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={() => dbFile && void handleLoadJsonFile(dbFile)}
            disabled={!dbFile || busyAction !== null}
            className="flex items-center justify-between gap-3 min-h-[60px] px-4 py-3.5 rounded-xl bg-[#0F3566] hover:bg-[#0B274D] text-white text-left disabled:opacity-45 disabled:pointer-events-none transition-colors"
          >
            <div className="min-w-0">
              <p className="text-xs font-bold">Ambil Data dari Drive</p>
              <p className="text-[11px] text-blue-100 mt-0.5 truncate">
                {dbFile ? `Muat ${DRIVE_DB_FILENAME} ke perangkat ini` : 'Belum ada database di Drive'}
              </p>
            </div>
            <DownloadCloud className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => void handleUploadCsv()}
            disabled={entries.length === 0 || busyAction !== null}
            className="flex items-center justify-between gap-3 min-h-[60px] px-4 py-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0F3566] text-left disabled:opacity-45 disabled:pointer-events-none transition-colors"
          >
            <div className="min-w-0">
              <p className="text-xs font-bold">Simpan Laporan CSV ke Drive</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Buat salinan file Excel/CSV baru di Drive
              </p>
            </div>
            <FileSpreadsheet className="w-4 h-4 shrink-0 text-[#3D7B2B]" />
          </button>
        </div>
      </section>

      {/* Files List in MD WOODCHIP Drive Folder */}
      <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F3566]">
              Daftar File di Google Drive ({files.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Semua file database dan laporan tersimpan di folder {DRIVE_FOLDER_NAME}
            </p>
          </div>
        </div>

        {loading && files.length === 0 ? (
          <div className="py-12 px-4 text-center text-xs text-slate-500">
            Memuat file dari Google Drive...
          </div>
        ) : files.length === 0 ? (
          <div className="py-12 px-4 text-center text-xs text-slate-500 leading-relaxed">
            Folder {DRIVE_FOLDER_NAME} di Google Drive masih kosong. Klik{' '}
            <strong>Simpan Database ke Drive</strong> untuk mulai menyimpan data.
          </div>
        ) : (
          <>
            {/* Mobile File Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {files.map((file) => {
                const isJson = file.name.toLowerCase().endsWith('.json');
                return (
                  <div key={file.id} className="p-4 space-y-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 break-all">{file.name}</p>
                      <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                        {formatBytes(file.size)} · {formatDateTimeID(file.modifiedTime)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isJson && (
                        <button
                          type="button"
                          onClick={() => void handleLoadJsonFile(file)}
                          disabled={busyAction !== null}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#2E5E20] text-xs font-semibold transition-colors"
                        >
                          <DownloadCloud className="w-3.5 h-3.5" />
                          <span>Muat</span>
                        </button>
                      )}
                      {file.webViewLink && (
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0F3566] text-xs font-semibold transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Buka</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTarget(file)}
                        disabled={busyAction !== null}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-red-700 bg-red-50 hover:bg-red-100 text-xs font-semibold transition-colors shrink-0"
                        title="Hapus file dari Google Drive"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Nama File</th>
                    <th className="py-2.5 px-4">Ukuran</th>
                    <th className="py-2.5 px-4">Terakhir Diubah</th>
                    <th className="py-2.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {files.map((file) => {
                    const isJson = file.name.toLowerCase().endsWith('.json');
                    return (
                      <tr key={file.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-medium text-slate-900">
                          <div className="flex items-center gap-2">
                            <span>{file.name}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                          {formatBytes(file.size)}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {formatDateTimeID(file.modifiedTime)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            {isJson && (
                              <button
                                type="button"
                                onClick={() => void handleLoadJsonFile(file)}
                                disabled={busyAction !== null}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#2E5E20] font-semibold transition-colors"
                              >
                                <DownloadCloud className="w-3.5 h-3.5" />
                                <span>Muat</span>
                              </button>
                            )}
                            {file.webViewLink && (
                              <a
                                href={file.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#0F3566] font-semibold transition-colors"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Buka</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTarget(file)}
                              disabled={busyAction !== null}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-red-700 bg-red-50 hover:bg-red-100 font-semibold transition-colors"
                              title="Hapus file dari Google Drive"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Mandatory Confirmation Before Overwriting Existing File in Google Drive */}
      <ConfirmModal
        open={Boolean(confirmOverwriteDb)}
        title="Perbarui File Database di Google Drive?"
        description={
          confirmOverwriteDb
            ? `Isi file "${confirmOverwriteDb.name}" di Google Drive akan ditimpa dengan ${entries.length} transaksi penjualan terbaru dari aplikasi.`
            : ''
        }
        confirmLabel="Ya, Perbarui File Drive"
        variant="primary"
        onConfirm={() => void handleConfirmOverwriteDatabase()}
        onCancel={() => setConfirmOverwriteDb(null)}
      />

      {/* Mandatory Confirmation Before Deleting File in Google Drive */}
      <ConfirmModal
        open={Boolean(confirmDeleteTarget)}
        title="Hapus File dari Google Drive?"
        description={
          confirmDeleteTarget
            ? `File "${confirmDeleteTarget.name}" akan dihapus permanen dari folder ${DRIVE_FOLDER_NAME} di Google Drive Anda.`
            : ''
        }
        confirmLabel="Hapus File"
        onConfirm={() => void handleConfirmDeleteFile()}
        onCancel={() => setConfirmDeleteTarget(null)}
      />

      {/* Restore / Merge Confirmation when Loading from Drive */}
      {restorePreview && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#0F3566]">
              Muat Data dari {restorePreview.fileName}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Ditemukan <strong>{restorePreview.entries.length} transaksi</strong> di file Google
              Drive ini. Pilih cara memuatnya ke aplikasi:
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={async () => {
                  const loaded = restorePreview.entries;
                  setRestorePreview(null);
                  await onMergeEntries(loaded);
                }}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#3D7B2B] hover:bg-[#316322] text-white text-xs font-semibold transition-colors"
              >
                Gabungkan dengan Data Saat Ini
              </button>
              <button
                type="button"
                onClick={async () => {
                  const loaded = restorePreview.entries;
                  setRestorePreview(null);
                  await onReplaceAllEntries(loaded);
                }}
                className="w-full min-h-[44px] py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0F3566] text-xs font-semibold transition-colors"
              >
                Ganti Semua Data dengan Data Drive
              </button>
              <button
                type="button"
                onClick={() => setRestorePreview(null)}
                className="w-full min-h-[40px] py-2 text-xs font-medium text-slate-500 hover:text-slate-700"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
