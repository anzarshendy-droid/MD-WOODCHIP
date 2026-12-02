import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { BuatNotaView } from './components/BuatNotaView';
import { ImportSyncModal } from './components/ImportSyncModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SaleEntry } from './types/sales';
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
  const [incomingSyncEntries, setIncomingSyncEntries] = useState<SaleEntry[] | null>(null);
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
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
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
          <div className="max-w-[1320px] mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
            {/* Brand */}
            <a
              href="#top"
              onClick={(e) => e.preventDefault()}
              className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0"
            >
              <img
                src={BRAND_LOGO_URL}
                alt="Logo MD WOODCHIP"
                className="h-8 sm:h-9 w-auto object-contain rounded-lg shrink-0"
              />
              <div className="leading-tight min-w-0">
                <span className="block font-display italic text-sm sm:text-base font-extrabold tracking-wide whitespace-nowrap">
                  <span className="text-[#0F3566]">MD</span>{' '}
                  <span className="text-[#3D7B2B]">WOODCHIP</span>
                </span>
                <span className="hidden sm:block text-[11px] font-medium text-slate-500 truncate">
                  Jl. Sindangsari, Kec.Cimerak, Kab.Pangandaran, Jawa Barat 46935
                </span>
              </div>
            </a>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-3 py-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto print:p-0 print:max-w-none">
          <BuatNotaView
            entries={entries}
            recentDrivers={recentDrivers}
            recentPlates={recentPlates}
            driverPlateMap={driverPlateMap}
            onSaveToHistory={handleSaveNotaToHistory}
            onNotify={showToast}
          />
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
