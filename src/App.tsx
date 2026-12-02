import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  DownloadCloud,
  FilePlus,
  HardDrive,
} from 'lucide-react';
import { BuatNotaView } from './components/BuatNotaView';
import { DriveDataView } from './components/DriveDataView';
import { ImportSyncModal } from './components/ImportSyncModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  clearDriveAccessToken,
  signInWithGoogleAndDrive,
  subscribeAuthWithDriveTokenCleanup,
} from './firebase';
import {
  downloadDriveSalesJson,
  DRIVE_DB_FILENAME,
  findOrCreateDriveFolder,
  listDriveFolderFiles,
} from './services/googleDrive';
import { ActiveView, SaleEntry } from './types/sales';
import {
  getTodayISO,
  loadSalesFromStorage,
  saveSalesToStorage,
} from './utils/format';
import { BRAND_LOGO_URL } from './utils/pdfExport';
import { decodeSalesSharePayload } from './utils/shareLink';

interface ToastState {
  message: string;
  type: 'success' | 'error';
}

export default function App() {
  const [entries, setEntries] = useState<SaleEntry[]>(() => loadSalesFromStorage());
  const [activeView, setActiveView] = useState<ActiveView>('nota');

  // Sync modal
  const [incomingSyncEntries, setIncomingSyncEntries] = useState<SaleEntry[] | null>(null);

  // Google Drive Auth & in-memory token state
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveAvailableEntries, setDriveAvailableEntries] = useState<SaleEntry[] | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    saveSalesToStorage(entries);
  }, [entries]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const decoded = decodeSalesSharePayload(window.location.hash);
    if (decoded && decoded.length > 0) {
      setIncomingSyncEntries(decoded);
    }
  }, []);

  useEffect(() => {
    const unsubscribeAuth = subscribeAuthWithDriveTokenCleanup((user, token) => {
      setDriveUser(user);
      setDriveToken(token);
      if (!user || !token) {
        setDriveAvailableEntries(null);
      }
    });

    return () => {
      unsubscribeAuth();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  };

  const handleConnectDrive = async () => {
    try {
      const { accessToken } = await signInWithGoogleAndDrive();
      setDriveToken(accessToken);
      if (accessToken) {
        showToast('Google Drive berhasil terhubung.');
        try {
          const folder = await findOrCreateDriveFolder(accessToken);
          const files = await listDriveFolderFiles(accessToken, folder.id);
          const dbFile = files.find((f) => f.name === DRIVE_DB_FILENAME);
          if (dbFile) {
            const driveEntries = await downloadDriveSalesJson(accessToken, dbFile.id);
            if (driveEntries.length > 0) {
              setDriveAvailableEntries(driveEntries);
            }
          }
        } catch {
          // User can browse/manage Drive manually in Google Drive view
        }
      } else {
        showToast('Berhasil masuk dengan akun Google.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Gagal menghubungkan Google Drive. Silakan izinkan popup dan coba lagi.', 'error');
      }
    }
  };

  const { recentDrivers, recentPlates, driverPlateMap } = useMemo(() => {
    const driverSet = new Set<string>();
    const plateSet = new Set<string>();
    const drivers: string[] = [];
    const plates: string[] = [];
    const map: Record<string, string> = {};

    const sorted = [...entries].sort((a, b) => b.tanggal.localeCompare(a.tanggal));
    for (const item of sorted) {
      const cleanDriver = item.namaSupir.trim();
      const driverKey = cleanDriver.toLowerCase();
      const cleanPlate = (item.nomorPolisi || '').trim().toUpperCase();

      if (cleanDriver && !driverSet.has(driverKey)) {
        driverSet.add(driverKey);
        drivers.push(cleanDriver);
      }
      if (cleanPlate && !plateSet.has(cleanPlate)) {
        plateSet.add(cleanPlate);
        plates.push(cleanPlate);
      }
      if (cleanDriver && cleanPlate && !map[driverKey]) {
        map[driverKey] = cleanPlate;
      }
    }

    return { recentDrivers: drivers, recentPlates: plates, driverPlateMap: map };
  }, [entries]);

  const handleSaveNotaToHistory = (
    items: {
      notaNo: string;
      tanggal: string;
      namaSupir: string;
      nomorPolisi: string;
      kg: number;
      harga: number;
      total: number;
    }[]
  ) => {
    const nowISO = new Date().toISOString();
    const created: SaleEntry[] = items.map((item, idx) => ({
      id: `sale-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      notaNo: item.notaNo,
      tanggal: item.tanggal || getTodayISO(),
      namaSupir: item.namaSupir,
      nomorPolisi: item.nomorPolisi,
      kg: item.kg,
      harga: item.harga,
      total: item.total,
      createdAt: nowISO,
      updatedAt: nowISO,
    }));
    setEntries((prev) => [...created, ...prev]);
    showToast(`${created.length} item nota berhasil disimpan ke riwayat.`);
  };

  const clearUrlSyncHash = () => {
    if (typeof window !== 'undefined' && window.location.hash.includes('sync=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const handleMergeSyncEntries = (incoming: SaleEntry[]) => {
    let addedCount = 0;
    setEntries((prev) => {
      const existingSignatures = new Set(
        prev.map(
          (item) =>
            `${item.notaNo}|${item.tanggal}|${item.namaSupir.trim().toLowerCase()}|${item.total}`
        )
      );
      const uniqueNew = incoming.filter((item) => {
        const sig = `${item.notaNo}|${item.tanggal}|${item.namaSupir.trim().toLowerCase()}|${item.total}`;
        return !existingSignatures.has(sig);
      });
      addedCount = uniqueNew.length;
      return [...uniqueNew, ...prev];
    });
    setIncomingSyncEntries(null);
    clearUrlSyncHash();
    showToast(
      addedCount > 0
        ? `${addedCount} data nota baru berhasil digabungkan.`
        : 'Semua data nota tersebut sudah ada di perangkat ini.'
    );
  };

  const handleReplaceSyncEntries = (incoming: SaleEntry[]) => {
    setEntries(incoming);
    setIncomingSyncEntries(null);
    clearUrlSyncHash();
    showToast(`${incoming.length} data nota berhasil dimuat.`);
  };

  const handleDismissSyncEntries = () => {
    setIncomingSyncEntries(null);
    clearUrlSyncHash();
  };

  return (
    <>
      <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-slate-900 print:bg-white print:block">
        {/* Clean Top Header Bar */}
        <header className="no-print bg-white/95 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-30">
          <div className="max-w-[1320px] mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
            {/* Brand */}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveView('nota');
              }}
              className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0"
            >
              <img
                src={BRAND_LOGO_URL}
                alt="Logo MD WOODCHIP"
                className="h-8 sm:h-9 w-auto object-contain rounded-lg shrink-0"
              />
              <div className="leading-tight min-w-0">
                <span className="block font-display text-xs sm:text-sm font-extrabold tracking-tight text-[#0F3566] whitespace-nowrap">
                  MD WOODCHIP
                </span>
                <span className="hidden sm:block text-[11px] font-medium text-slate-500 whitespace-nowrap">
                  Pembuatan Nota Penjualan
                </span>
              </div>
            </a>

            {/* Navigation Switch */}
            <nav
              aria-label="Navigasi Nota"
              className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 shrink-0"
            >
              <button
                type="button"
                onClick={() => setActiveView('nota')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'nota'
                    ? 'bg-[#0F3566] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0F3566]'
                }`}
              >
                <FilePlus className="w-3.5 h-3.5 shrink-0" />
                <span>Buat Nota</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('drive')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'drive'
                    ? 'bg-[#0F3566] text-white shadow-sm'
                    : driveToken
                      ? 'text-[#2E5E20] hover:bg-emerald-50'
                      : 'text-slate-600 hover:text-[#0F3566]'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Google Drive</span>
                <span className="sm:hidden">Drive</span>
              </button>
            </nav>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-3 py-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto space-y-4 sm:space-y-5 print:p-0 print:max-w-none">
          {driveAvailableEntries && driveAvailableEntries.length > 0 && (
            <div className="no-print rounded-2xl bg-white border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-start gap-2.5">
                <DownloadCloud className="w-4 h-4 text-[#3D7B2B] shrink-0 mt-0.5" />
                <div className="text-xs text-slate-700">
                  <p className="font-semibold text-[#0F3566]">
                    Data nota ditemukan di Google Drive ({driveAvailableEntries.length} item)
                  </p>
                  <p className="mt-0.5 text-slate-500">
                    Muat data dari folder MD WOODCHIP di Google Drive ke perangkat ini?
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setDriveAvailableEntries(null)}
                  className="min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-xl border border-slate-200 sm:border-transparent text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const loaded = driveAvailableEntries;
                    setDriveAvailableEntries(null);
                    handleMergeSyncEntries(loaded);
                  }}
                  className="min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0F3566] text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  Gabungkan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const loaded = driveAvailableEntries;
                    setDriveAvailableEntries(null);
                    handleReplaceSyncEntries(loaded);
                  }}
                  className="col-span-2 sm:col-span-1 min-h-[42px] sm:min-h-[34px] px-3.5 py-1.5 rounded-xl bg-[#3D7B2B] hover:bg-[#316322] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  Muat dari Drive
                </button>
              </div>
            </div>
          )}

          {activeView === 'nota' && (
            <BuatNotaView
              entries={entries}
              recentDrivers={recentDrivers}
              recentPlates={recentPlates}
              driverPlateMap={driverPlateMap}
              onSaveToHistory={handleSaveNotaToHistory}
              onNotify={showToast}
            />
          )}

          {activeView === 'drive' && (
            <DriveDataView
              entries={entries}
              driveToken={driveToken}
              userEmail={driveUser?.email}
              onConnectDrive={handleConnectDrive}
              onTokenExpired={() => {
                clearDriveAccessToken();
                setDriveToken(null);
              }}
              onReplaceAllEntries={handleReplaceSyncEntries}
              onMergeEntries={handleMergeSyncEntries}
              onNotify={showToast}
            />
          )}
        </main>
      </div>

      {/* Incoming Sync Data Modal */}
      <ImportSyncModal
        incomingEntries={incomingSyncEntries}
        currentCount={entries.length}
        onMerge={handleMergeSyncEntries}
        onReplace={handleReplaceSyncEntries}
        onDismiss={handleDismissSyncEntries}
      />

      {/* Offline Status Indicator */}
      <OfflineIndicator />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed bottom-4 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-50 flex items-center gap-2 px-4 py-3 sm:py-2.5 rounded-xl border shadow-lg text-xs font-medium transition-all ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-[#0F3566] border-[#0B274D] text-white'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-[#7BD158] shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}
    </>
  );
}
