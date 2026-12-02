import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  FilePlus,
  FileSpreadsheet,
  Plus,
  Share2,
} from 'lucide-react';
import { BuatNotaView } from './components/BuatNotaView';
import { ConfirmModal } from './components/ConfirmModal';
import { ImportSyncModal } from './components/ImportSyncModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReceiptModal } from './components/ReceiptModal';
import { RekapanView } from './components/RekapanView';
import { ReportsView } from './components/ReportsView';
import { SalesForm } from './components/SalesForm';
import { SalesTable } from './components/SalesTable';
import { ShareAppModal } from './components/ShareAppModal';
import {
  ActiveView,
  DateFilterPreset,
  SaleEntry,
  SortDirection,
  SortField,
} from './types/sales';
import {
  createSampleEntries,
  exportSalesToCSV,
  formatNumberID,
  formatRupiah,
  formatTon,
  generateNotaNumber,
  getMonthPrefix,
  getTodayISO,
  loadSalesFromStorage,
  saveSalesToStorage,
} from './utils/format';
import { BRAND_LOGO_URL, exportSalesToPDF } from './utils/pdfExport';
import { decodeSalesSharePayload } from './utils/shareLink';

interface ToastState {
  message: string;
  type: 'success' | 'error';
}

export default function App() {
  const [entries, setEntries] = useState<SaleEntry[]>(() => loadSalesFromStorage());
  const [activeView, setActiveView] = useState<ActiveView>('ledger');
  const [editingEntry, setEditingEntry] = useState<SaleEntry | null>(null);
  const [receiptEntry, setReceiptEntry] = useState<SaleEntry | null>(null);

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('all');
  const [customStartDate, setCustomStartDate] = useState<string>(getTodayISO());
  const [customEndDate, setCustomEndDate] = useState<string>(getTodayISO());
  const [sortField, setSortField] = useState<SortField>('tanggal');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  // Confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<SaleEntry | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState<boolean>(false);
  const [shareModalOpen, setShareModalOpen] = useState<boolean>(false);
  const [incomingSyncEntries, setIncomingSyncEntries] = useState<SaleEntry[] | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<ToastState | null>(null);
  const driverInputRef = useRef<HTMLInputElement | null>(null);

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

  const filteredEntries = useMemo(() => {
    const today = getTodayISO();
    const monthPrefix = getMonthPrefix(today);
    const query = searchQuery.trim().toLowerCase();

    const filtered = entries.filter((item) => {
      if (query) {
        const matchDriver = item.namaSupir.toLowerCase().includes(query);
        const matchPlate = (item.nomorPolisi || '').toLowerCase().includes(query);
        const matchNota = item.notaNo.toLowerCase().includes(query);
        if (!matchDriver && !matchPlate && !matchNota) return false;
      }

      if (datePreset === 'today') {
        if (item.tanggal !== today) return false;
      } else if (datePreset === 'month') {
        if (!item.tanggal.startsWith(monthPrefix)) return false;
      } else if (datePreset === 'custom') {
        if (customStartDate && item.tanggal < customStartDate) return false;
        if (customEndDate && item.tanggal > customEndDate) return false;
      }

      return true;
    });

    return filtered.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'tanggal') {
        cmp = a.tanggal.localeCompare(b.tanggal);
        if (cmp === 0) cmp = a.createdAt.localeCompare(b.createdAt);
      } else if (sortField === 'namaSupir') {
        cmp = a.namaSupir.localeCompare(b.namaSupir, 'id');
      } else if (sortField === 'nomorPolisi') {
        cmp = (a.nomorPolisi || '').localeCompare(b.nomorPolisi || '', 'id');
      } else {
        cmp = a[sortField] - b[sortField];
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [entries, searchQuery, datePreset, customStartDate, customEndDate, sortField, sortDirection]);

  const kpiSource = activeView === 'ledger' ? filteredEntries : entries;
  const kpiStats = useMemo(() => {
    const totalSales = kpiSource.reduce((acc, item) => acc + item.total, 0);
    const totalKg = kpiSource.reduce((acc, item) => acc + item.kg, 0);
    const totalTrips = kpiSource.length;
    const avgPrice = totalKg > 0 ? totalSales / totalKg : 0;
    return { totalSales, totalKg, totalTrips, avgPrice };
  }, [kpiSource]);

  const handleSortChange = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'namaSupir' || field === 'nomorPolisi' ? 'asc' : 'desc');
    }
  };

  const handleSaveSale = (data: {
    tanggal: string;
    namaSupir: string;
    nomorPolisi: string;
    kg: number;
    harga: number;
    total: number;
  }) => {
    const nowISO = new Date().toISOString();

    if (editingEntry) {
      setEntries((prev) =>
        prev.map((item) =>
          item.id === editingEntry.id
            ? {
                ...item,
                tanggal: data.tanggal,
                namaSupir: data.namaSupir,
                nomorPolisi: data.nomorPolisi,
                kg: data.kg,
                harga: data.harga,
                total: data.total,
                updatedAt: nowISO,
              }
            : item
        )
      );
      showToast(`Transaksi ${editingEntry.notaNo} berhasil diperbarui.`);
      setEditingEntry(null);
      return;
    }

    const newEntry: SaleEntry = {
      id: `sale-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      notaNo: generateNotaNumber(entries.length, data.tanggal),
      tanggal: data.tanggal,
      namaSupir: data.namaSupir,
      nomorPolisi: data.nomorPolisi,
      kg: data.kg,
      harga: data.harga,
      total: data.total,
      createdAt: nowISO,
      updatedAt: nowISO,
    };

    setEntries((prev) => [newEntry, ...prev]);
    showToast(`Penjualan atas nama ${data.namaSupir} (${data.nomorPolisi}) berhasil dicatat.`);
  };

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
      tanggal: item.tanggal,
      namaSupir: item.namaSupir,
      nomorPolisi: item.nomorPolisi,
      kg: item.kg,
      harga: item.harga,
      total: item.total,
      createdAt: nowISO,
      updatedAt: nowISO,
    }));
    setEntries((prev) => [...created, ...prev]);
    showToast(`${created.length} item nota berhasil disimpan ke riwayat penjualan.`);
  };

  const handleFocusNewEntry = () => {
    setActiveView('ledger');
    setEditingEntry(null);
    window.setTimeout(() => {
      driverInputRef.current?.focus();
      driverInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    setEntries((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    if (editingEntry?.id === deleteTarget.id) {
      setEditingEntry(null);
    }
    showToast(`Transaksi ${deleteTarget.notaNo} telah dihapus.`);
    setDeleteTarget(null);
  };

  const handleConfirmClearAll = () => {
    setEntries([]);
    setEditingEntry(null);
    setConfirmClearAll(false);
    showToast('Semua data transaksi telah dikosongkan.');
  };

  const handleLoadSamples = () => {
    const samples = createSampleEntries();
    setEntries((prev) => [...samples, ...prev]);
    showToast('5 data contoh penjualan serbuk telah dimuat.');
  };

  const handleImportBackup = (imported: SaleEntry[]) => {
    const normalized = imported.map((item) => ({
      ...item,
      nomorPolisi: typeof item.nomorPolisi === 'string' ? item.nomorPolisi : '',
    }));
    setEntries(normalized);
    showToast(`${normalized.length} transaksi berhasil dipulihkan dari backup.`);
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
        ? `${addedCount} transaksi baru dari link berhasil digabungkan.`
        : 'Semua transaksi dari link sudah ada di perangkat ini.'
    );
  };

  const handleReplaceSyncEntries = (incoming: SaleEntry[]) => {
    setEntries(incoming);
    setIncomingSyncEntries(null);
    clearUrlSyncHash();
    showToast(`${incoming.length} transaksi dari link berhasil dimuat.`);
  };

  const handleDismissSyncEntries = () => {
    setIncomingSyncEntries(null);
    clearUrlSyncHash();
  };

  const viewTitles: Record<ActiveView, string> = {
    ledger: 'Catat & Riwayat Penjualan',
    nota: 'Buat Nota Penjualan',
    rekapan: 'Rekapan Penjualan',
    reports: 'Laporan & Cadangan Data',
  };

  const navItems: { id: ActiveView; label: string; icon: React.ReactNode }[] = [
    {
      id: 'ledger',
      label: 'Catat & Riwayat',
      icon: <ClipboardList className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'nota',
      label: 'Buat Nota',
      icon: <FilePlus className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'rekapan',
      label: 'Rekapan',
      icon: <FileSpreadsheet className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'reports',
      label: 'Laporan & Backup',
      icon: <BarChart3 className="w-4 h-4 shrink-0" />,
    },
  ];

  const filterLabel =
    activeView !== 'ledger'
      ? 'Seluruh riwayat'
      : datePreset === 'today'
        ? 'Hari ini'
        : datePreset === 'month'
          ? 'Bulan ini'
          : datePreset === 'custom'
            ? `${customStartDate} s/d ${customEndDate}`
            : searchQuery.trim()
              ? `Pencarian "${searchQuery.trim()}"`
              : 'Seluruh riwayat';

  return (
    <>
      <div
        className={`min-h-screen flex flex-col lg:flex-row bg-[#F6F8FB] text-slate-900 print:bg-white print:block ${
          receiptEntry ? 'no-print' : ''
        }`}
      >
        {/* Sidebar Navigation */}
        <aside className="no-print w-full lg:w-56 lg:shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col justify-between">
          <div className="p-4 lg:p-4">
            {/* Brand Logo + Wordmark */}
            <div className="flex items-center justify-between lg:block pb-3 lg:pb-4 lg:border-b lg:border-slate-100">
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  setActiveView('ledger');
                }}
                className="flex items-center gap-2.5 group"
              >
                <img
                  src={BRAND_LOGO_URL}
                  alt="Logo MD WOODCHIP"
                  className="h-9 w-auto object-contain rounded-lg shrink-0"
                />
                <span className="font-display text-sm font-extrabold tracking-tight text-[#0F3566] whitespace-nowrap shrink-0">
                  MD WOODCHIP
                </span>
              </a>

              <div className="flex lg:hidden items-center gap-1.5 shrink-0">
                <PWAInstallButton compact />
                <button
                  type="button"
                  onClick={() => setShareModalOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0F3566] bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
                  title="Bagikan link untuk dibuka di Laptop atau iPad"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Bagikan</span>
                </button>
                <button
                  type="button"
                  onClick={handleFocusNewEntry}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0F3566] hover:bg-[#0B274D] rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Catat</span>
                </button>
              </div>
            </div>

            {/* Navigation Links */}
            <nav
              aria-label="Navigasi Utama"
              className="mt-2 lg:mt-5 flex lg:flex-col gap-1 overflow-x-auto"
            >
              {navItems.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveView(item.id)}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 text-left ${
                      isActive
                        ? 'bg-[#0F3566] text-white font-semibold'
                        : 'text-slate-600 hover:text-[#0F3566] hover:bg-slate-100/80'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="hidden lg:block p-5 border-t border-slate-100 text-xs text-slate-500">
            <p className="font-semibold text-[#0F3566]">MD WOODCHIP</p>
            <p className="mt-0.5 tabular-nums">{entries.length} transaksi tersimpan</p>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Bar */}
          <header className="no-print bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-slate-400 font-medium whitespace-nowrap">MD WOODCHIP</span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-bold text-[#0F3566] truncate">{viewTitles[activeView]}</h1>
            </div>

            <div className="hidden lg:flex items-center gap-2.5 shrink-0">
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F3566] bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Bagikan Link</span>
              </button>
              <button
                type="button"
                onClick={handleFocusNewEntry}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F3566] hover:bg-[#0B274D] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Catat Penjualan
              </button>
            </div>
          </header>

          {/* Content Container */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto space-y-6 print:p-0 print:max-w-none">
            {activeView !== 'rekapan' && activeView !== 'nota' && (
              <section
                aria-label="Ringkasan Penjualan"
                className="no-print grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
              >
                <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <p className="text-xs font-medium text-slate-500">Total Penjualan</p>
                  <p className="mt-1.5 text-xl sm:text-2xl font-mono font-bold tabular-nums text-[#3D7B2B]">
                    {formatRupiah(kpiStats.totalSales)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 truncate">{filterLabel}</p>
                </div>

                <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <p className="text-xs font-medium text-slate-500">Total Berat Serbuk</p>
                  <p className="mt-1.5 text-xl sm:text-2xl font-mono font-bold tabular-nums text-[#0F3566]">
                    {formatNumberID(kpiStats.totalKg)} kg
                  </p>
                  <p className="mt-1 text-xs font-mono tabular-nums text-slate-500">
                    Setara {formatTon(kpiStats.totalKg)}
                  </p>
                </div>

                <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <p className="text-xs font-medium text-slate-500">Jumlah Pengiriman</p>
                  <p className="mt-1.5 text-xl sm:text-2xl font-mono font-bold tabular-nums text-[#0F3566]">
                    {kpiStats.totalTrips} rit
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {recentDrivers.length} supir · {recentPlates.length} armada
                  </p>
                </div>

                <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <p className="text-xs font-medium text-slate-500">Rata-rata Harga / Kg</p>
                  <p className="mt-1.5 text-xl sm:text-2xl font-mono font-bold tabular-nums text-slate-900">
                    {kpiStats.avgPrice > 0 ? formatRupiah(kpiStats.avgPrice) : 'Rp 0'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Per kilogram serbuk</p>
                </div>
              </section>
            )}

            {activeView === 'ledger' && (
              <div className="space-y-6">
                <SalesForm
                  editingEntry={editingEntry}
                  recentDrivers={recentDrivers}
                  recentPlates={recentPlates}
                  driverPlateMap={driverPlateMap}
                  onSubmit={handleSaveSale}
                  onCancelEdit={() => setEditingEntry(null)}
                  inputRef={driverInputRef}
                />

                <SalesTable
                  entries={filteredEntries}
                  totalEntriesCount={entries.length}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  datePreset={datePreset}
                  onDatePresetChange={setDatePreset}
                  customStartDate={customStartDate}
                  customEndDate={customEndDate}
                  onCustomStartDateChange={setCustomStartDate}
                  onCustomEndDateChange={setCustomEndDate}
                  sortField={sortField}
                  sortDirection={sortDirection}
                  onSortChange={handleSortChange}
                  onEdit={(entry) => {
                    setEditingEntry(entry);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onDelete={(entry) => setDeleteTarget(entry)}
                  onPrintReceipt={(entry) => setReceiptEntry(entry)}
                  onExportCSV={() => {
                    exportSalesToCSV(filteredEntries);
                    showToast('Laporan CSV berhasil diunduh.');
                  }}
                  onExportPDF={async () => {
                    await exportSalesToPDF(filteredEntries, filterLabel);
                    showToast('Laporan PDF berhasil diunduh.');
                  }}
                  onFocusForm={handleFocusNewEntry}
                  onLoadSamples={handleLoadSamples}
                  onClearFilters={() => {
                    setSearchQuery('');
                    setDatePreset('all');
                  }}
                />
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

            {activeView === 'rekapan' && (
              <RekapanView entries={entries} onNotify={showToast} />
            )}

            {activeView === 'reports' && (
              <ReportsView
                entries={entries}
                onExportCSV={() => {
                  exportSalesToCSV(entries);
                  showToast('Laporan CSV lengkap berhasil diunduh.');
                }}
                onExportPDF={async () => {
                  await exportSalesToPDF(entries, 'Semua Data Penjualan');
                  showToast('Laporan PDF lengkap berhasil diunduh.');
                }}
                onImportBackup={handleImportBackup}
                onLoadSamples={handleLoadSamples}
                onRequestClearAll={() => setConfirmClearAll(true)}
                onNotify={showToast}
              />
            )}
          </main>
        </div>
      </div>

      {/* Receipt Print Preview Modal */}
      <ReceiptModal
        entry={receiptEntry}
        onClose={() => setReceiptEntry(null)}
        onNotify={showToast}
      />

      {/* Delete Entry Confirmation */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Transaksi?"
        description={
          deleteTarget
            ? `Transaksi ${deleteTarget.notaNo} atas nama ${deleteTarget.namaSupir} (${deleteTarget.nomorPolisi || '-'}, ${formatNumberID(deleteTarget.kg)} kg · ${formatRupiah(deleteTarget.total)}) akan dihapus permanen.`
            : ''
        }
        confirmLabel="Hapus Transaksi"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Clear All Data Confirmation */}
      <ConfirmModal
        open={confirmClearAll}
        title="Kosongkan Semua Data?"
        description="Seluruh riwayat penjualan serbuk akan dihapus dari penyimpanan perangkat ini. Pastikan Anda sudah mengunduh PDF atau backup terlebih dahulu."
        confirmLabel="Ya, Kosongkan Semua"
        onConfirm={handleConfirmClearAll}
        onCancel={() => setConfirmClearAll(false)}
      />

      {/* Share App Link & QR Modal */}
      <ShareAppModal
        open={shareModalOpen}
        entries={entries}
        onClose={() => setShareModalOpen(false)}
        onNotify={showToast}
      />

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
          className={`no-print fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl border shadow-lg text-xs font-medium transition-all ${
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
