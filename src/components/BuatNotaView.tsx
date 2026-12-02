import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, FileText, Plus, Printer, RotateCcw, Save, Trash2 } from 'lucide-react';
import { SaleEntry } from '../types/sales';
import {
  formatNumberID,
  formatRupiah,
  formatTanggalLengkapID,
  generateNotaNumber,
  getTodayISO,
  LAST_PRICE_KEY,
} from '../utils/format';
import { BRAND_LOGO_URL, exportCustomNotaToPDF } from '../utils/pdfExport';

interface DraftLine {
  id: string;
  keterangan: string;
  kgStr: string;
  hargaStr: string;
}

interface BuatNotaViewProps {
  entries: SaleEntry[];
  recentDrivers: string[];
  recentPlates: string[];
  driverPlateMap: Record<string, string>;
  onSaveToHistory: (items: {
    notaNo: string;
    tanggal: string;
    namaSupir: string;
    nomorPolisi: string;
    kg: number;
    harga: number;
    total: number;
  }[]) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

function getDefaultHarga(): string {
  try {
    const saved = localStorage.getItem(LAST_PRICE_KEY);
    return saved && Number(saved) > 0 ? saved : '450';
  } catch {
    return '450';
  }
}

export const BuatNotaView: React.FC<BuatNotaViewProps> = ({
  entries,
  recentDrivers,
  recentPlates,
  driverPlateMap,
  onSaveToHistory,
  onNotify,
}) => {
  const [tanggal, setTanggal] = useState<string>(getTodayISO());
  const [notaNo, setNotaNo] = useState<string>(() =>
    generateNotaNumber(entries.length, getTodayISO())
  );
  const [kepada, setKepada] = useState<string>('');
  const [namaSupir, setNamaSupir] = useState<string>('');
  const [nomorPolisi, setNomorPolisi] = useState<string>('');
  const [pembayaran, setPembayaran] = useState<'Lunas' | 'Tempo' | 'DP'>('Lunas');
  const [potonganStr, setPotonganStr] = useState<string>('');
  const [keterangan, setKeterangan] = useState<string>('');
  const [driverMenuOpen, setDriverMenuOpen] = useState<boolean>(false);
  const driverBoxRef = useRef<HTMLDivElement | null>(null);
  const [lines, setLines] = useState<DraftLine[]>([
    {
      id: `line-${Date.now()}`,
      keterangan: 'Serbuk Kayu',
      kgStr: '',
      hargaStr: getDefaultHarga(),
    },
  ]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (driverBoxRef.current && !driverBoxRef.current.contains(e.target as Node)) {
        setDriverMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const computedItems = useMemo(() => {
    return lines.map((line) => {
      const kg = Math.max(0, Number(line.kgStr.replace(',', '.')) || 0);
      const harga = Math.max(0, Number(line.hargaStr.replace(',', '.')) || 0);
      const subtotal = Math.round(kg * harga);
      return {
        id: line.id,
        keterangan: line.keterangan.trim() || 'Serbuk Kayu',
        kg,
        harga,
        subtotal,
      };
    });
  }, [lines]);

  const totalKg = computedItems.reduce((sum, i) => sum + i.kg, 0);
  const subtotalAmount = computedItems.reduce((sum, i) => sum + i.subtotal, 0);
  const potonganAmount = Math.max(0, Math.round(Number(potonganStr) || 0));
  const grandTotal = Math.max(0, subtotalAmount - potonganAmount);

  const handleLoadFromEntry = (entryId: string) => {
    if (!entryId) return;
    const found = entries.find((e) => e.id === entryId);
    if (!found) return;
    setTanggal(found.tanggal);
    setNotaNo(found.notaNo);
    setNamaSupir(found.namaSupir);
    setNomorPolisi(found.nomorPolisi || '');
    setLines([
      {
        id: `line-${Date.now()}`,
        keterangan: 'Serbuk Kayu',
        kgStr: String(found.kg),
        hargaStr: String(found.harga),
      },
    ]);
    onNotify(`Data nota ${found.notaNo} dimuat ke editor.`);
  };

  const handleResetNota = () => {
    const today = getTodayISO();
    setTanggal(today);
    setNotaNo(generateNotaNumber(entries.length, today));
    setKepada('');
    setNamaSupir('');
    setNomorPolisi('');
    setPembayaran('Lunas');
    setPotonganStr('');
    setKeterangan('');
    setLines([
      {
        id: `line-${Date.now()}`,
        keterangan: 'Serbuk Kayu',
        kgStr: '',
        hargaStr: getDefaultHarga(),
      },
    ]);
  };

  const handleDriverChange = (value: string) => {
    setNamaSupir(value);
    const plate = driverPlateMap[value.trim().toLowerCase()];
    if (plate && !nomorPolisi.trim()) {
      setNomorPolisi(plate);
    }
  };

  const handlePickDriver = (driver: string) => {
    setNamaSupir(driver);
    const plate = driverPlateMap[driver.trim().toLowerCase()];
    if (plate) {
      setNomorPolisi(plate);
    }
    setDriverMenuOpen(false);
  };

  const handleAddLine = () => {
    setLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        keterangan: 'Serbuk Kayu',
        kgStr: '',
        hargaStr: prev[prev.length - 1]?.hargaStr || getDefaultHarga(),
      },
    ]);
  };

  const handleRemoveLine = (id: string) => {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateLine = (id: string, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const validateForExport = (): boolean => {
    const hasValidItem = computedItems.some((item) => item.kg > 0 && item.harga > 0);
    if (!hasValidItem) {
      onNotify('Isi minimal 1 baris muatan (Kg dan Harga > 0).', 'error');
      return false;
    }
    return true;
  };

  const handleDownloadPDF = async () => {
    if (!validateForExport()) return;
    const validItems = computedItems.filter((item) => item.kg > 0 && item.harga > 0);
    await exportCustomNotaToPDF({
      notaNo: notaNo.trim() || generateNotaNumber(entries.length, tanggal),
      tanggal,
      kepada,
      namaSupir: namaSupir.trim() || '-',
      nomorPolisi: nomorPolisi.trim().toUpperCase() || '-',
      pembayaran,
      potongan: potonganAmount,
      keterangan,
      items: validItems,
      subtotal: subtotalAmount,
      grandTotal,
    });
    onNotify(`Nota ${notaNo} berhasil diunduh sebagai PDF.`);
  };

  const handleSaveToLedger = () => {
    if (!namaSupir.trim()) {
      onNotify('Isi nama supir sebelum menyimpan ke riwayat.', 'error');
      return;
    }
    if (!nomorPolisi.trim()) {
      onNotify('Isi nomor polisi sebelum menyimpan ke riwayat.', 'error');
      return;
    }
    const validItems = computedItems.filter((item) => item.kg > 0 && item.harga > 0);
    if (validItems.length === 0) {
      onNotify('Isi berat (Kg) dan harga terlebih dahulu.', 'error');
      return;
    }

    let remainingDiscount = potonganAmount;
    onSaveToHistory(
      validItems.map((item, idx) => {
        const appliedDiscount = Math.min(item.subtotal, remainingDiscount);
        remainingDiscount -= appliedDiscount;
        return {
          notaNo:
            validItems.length === 1
              ? notaNo.trim() || generateNotaNumber(entries.length, tanggal)
              : `${notaNo.trim() || generateNotaNumber(entries.length, tanggal)}-${idx + 1}`,
          tanggal,
          namaSupir: namaSupir.trim(),
          nomorPolisi: nomorPolisi.trim().toUpperCase(),
          kg: item.kg,
          harga: item.harga,
          total: Math.max(0, item.subtotal - appliedDiscount),
        };
      })
    );
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 items-start">
      {/* Left: Nota Form Editor */}
      <section
        aria-label="Form Buat Nota"
        className="no-print xl:col-span-6 bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4 sm:space-y-5"
      >
        <div className="flex items-start justify-between gap-3 pb-3.5 sm:pb-4 border-b border-slate-100">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#0F3566]">Buat Nota Penjualan</h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Isi detail nota di bawah untuk melihat pratinjau langsung.
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetNota}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Nota Baru
          </button>
        </div>

        {/* Quick load from existing history */}
        {entries.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-slate-50 border border-slate-200/80 rounded-xl p-3">
            <label
              htmlFor="pick-history-nota"
              className="text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              Ambil dari riwayat:
            </label>
            <select
              id="pick-history-nota"
              defaultValue=""
              onChange={(e) => {
                handleLoadFromEntry(e.target.value);
                e.target.value = '';
              }}
              className="flex-1 min-w-0 h-10 sm:h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#0F3566]"
            >
              <option value="">-- Pilih transaksi yang sudah tercatat --</option>
              {entries.slice(0, 25).map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.notaNo} · {entry.namaSupir} ({entry.nomorPolisi || '-'}) ·{' '}
                  {formatNumberID(entry.kg)} kg
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Nota Header Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
          <div>
            <label htmlFor="nota-no" className="block text-xs font-semibold text-slate-700 mb-1.5">
              No. Nota
            </label>
            <input
              id="nota-no"
              type="text"
              value={notaNo}
              onChange={(e) => setNotaNo(e.target.value.toUpperCase())}
              className="w-full h-11 sm:h-10 px-3 text-sm font-mono tabular-nums bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#0F3566]"
            />
          </div>

          <div>
            <label
              htmlFor="nota-tanggal"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Tanggal
            </label>
            <input
              id="nota-tanggal"
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full h-11 sm:h-10 px-3 text-sm font-mono tabular-nums bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#0F3566]"
            />
          </div>

          <div>
            <label
              htmlFor="nota-kepada"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Kepada (Opsional)
            </label>
            <input
              id="nota-kepada"
              type="text"
              placeholder="Contoh: Pabrik Tahu Maju"
              value={kepada}
              onChange={(e) => setKepada(e.target.value)}
              className="w-full h-11 sm:h-10 px-3 text-sm bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F3566]"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Status Pembayaran
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl h-11 sm:h-10">
              {(['Lunas', 'Tempo', 'DP'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setPembayaran(status)}
                  className={`text-xs font-medium rounded-lg transition-colors ${
                    pembayaran === status
                      ? 'bg-white text-[#0F3566] shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {/* Nama Supir with clean dropdown */}
          <div ref={driverBoxRef} className="relative">
            <label
              htmlFor="nota-supir"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Nama Supir
            </label>
            <div className="relative">
              <input
                id="nota-supir"
                type="text"
                autoComplete="off"
                placeholder="Ketik atau pilih supir..."
                value={namaSupir}
                onChange={(e) => handleDriverChange(e.target.value)}
                onFocus={() => {
                  if (recentDrivers.length > 0) setDriverMenuOpen(true);
                }}
                className={`w-full h-11 sm:h-10 pl-3 ${
                  recentDrivers.length > 0 ? 'pr-10' : 'pr-3'
                } text-sm bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F3566]`}
              />
              {recentDrivers.length > 0 && (
                <button
                  type="button"
                  aria-label="Pilih supir"
                  onClick={() => setDriverMenuOpen((prev) => !prev)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-400 hover:text-[#0F3566] rounded-lg hover:bg-slate-100"
                >
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${driverMenuOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              )}
            </div>

            {driverMenuOpen && recentDrivers.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 max-h-48 overflow-y-auto">
                {recentDrivers.map((driver) => {
                  const plate = driverPlateMap[driver.trim().toLowerCase()];
                  return (
                    <button
                      key={driver}
                      type="button"
                      onClick={() => handlePickDriver(driver)}
                      className="w-full px-3 py-2.5 text-left text-xs flex items-center justify-between gap-2 hover:bg-slate-50"
                    >
                      <span className="font-medium text-slate-900 truncate">{driver}</span>
                      {plate && (
                        <span className="font-mono text-[11px] text-[#0F3566] shrink-0">
                          {plate}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="nota-nopol"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Nomor Polisi
            </label>
            <input
              id="nota-nopol"
              type="text"
              list="nota-plate-list"
              placeholder="Contoh: D 8421 XY"
              value={nomorPolisi}
              onChange={(e) => setNomorPolisi(e.target.value.toUpperCase())}
              className="w-full h-11 sm:h-10 px-3 text-sm font-mono uppercase bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-[#0F3566]"
            />
            <datalist id="nota-plate-list">
              {recentPlates.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Line Items (spacious 2-row per item layout so numbers never truncate or stack) */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#0F3566]">Rincian Muatan</h3>
            <button
              type="button"
              onClick={handleAddLine}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#3D7B2B] hover:bg-emerald-50 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Baris
            </button>
          </div>

          <div className="space-y-3">
            {lines.map((line, index) => {
              const subtotal = computedItems[index]?.subtotal ?? 0;
              return (
                <div
                  key={line.id}
                  className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3 sm:p-3.5 space-y-3"
                >
                  <div className="flex items-end gap-2">
                    <div className="flex-1 min-w-0">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Keterangan Barang {lines.length > 1 ? `#${index + 1}` : ''}
                      </label>
                      <input
                        type="text"
                        value={line.keterangan}
                        onChange={(e) => handleUpdateLine(line.id, { keterangan: e.target.value })}
                        className="w-full h-10 sm:h-9 px-3 text-sm sm:text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-[#0F3566]"
                      />
                    </div>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveLine(line.id)}
                        aria-label="Hapus baris"
                        className="h-10 sm:h-9 w-10 sm:w-9 flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Berat (Kg)
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        placeholder="0"
                        value={line.kgStr}
                        onChange={(e) => handleUpdateLine(line.id, { kgStr: e.target.value })}
                        className="w-full h-10 sm:h-9 px-3 text-sm sm:text-xs font-mono tabular-nums text-right bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-[#0F3566]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Harga / Kg (Rp)
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        step="any"
                        placeholder="450"
                        value={line.hargaStr}
                        onChange={(e) => handleUpdateLine(line.id, { hargaStr: e.target.value })}
                        className="w-full h-10 sm:h-9 px-3 text-sm sm:text-xs font-mono tabular-nums text-right bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-[#0F3566]"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Subtotal
                      </span>
                      <div className="h-10 sm:h-9 px-3 flex items-center justify-between sm:justify-end bg-[#F0F7ED] border border-[#3D7B2B]/25 rounded-lg text-xs font-mono font-bold tabular-nums text-[#0F3566]">
                        <span className="sm:hidden font-sans font-medium text-slate-600">Jumlah</span>
                        <span>{formatRupiah(subtotal)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Potongan & Keterangan */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pt-1">
          <div>
            <label
              htmlFor="nota-potongan"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Potongan (Opsional)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400 pointer-events-none">
                Rp
              </span>
              <input
                id="nota-potongan"
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                placeholder="0"
                value={potonganStr}
                onChange={(e) => setPotonganStr(e.target.value)}
                className="w-full h-11 sm:h-10 pl-9 pr-3 text-sm font-mono tabular-nums text-right bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F3566]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="nota-keterangan"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Keterangan (Opsional)
            </label>
            <input
              id="nota-keterangan"
              type="text"
              placeholder="Contoh: Potongan karung / dikirim ke gudang"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              className="w-full h-11 sm:h-10 px-3 text-sm bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F3566]"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={handleSaveToLedger}
            className="col-span-2 sm:col-span-1 order-3 sm:order-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-xs font-medium text-[#0F3566] bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan ke Riwayat
          </button>

          <div className="contents sm:flex sm:items-center sm:gap-2 sm:order-2">
            <button
              type="button"
              onClick={() => {
                if (!validateForExport()) return;
                window.print();
              }}
              className="order-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-[#0F3566] hover:bg-[#0B274D] rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Nota
            </button>
            <button
              type="button"
              onClick={handleDownloadPDF}
              className="order-2 inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-[#3D7B2B] hover:bg-[#316322] rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
              Unduh PDF
            </button>
          </div>
        </div>
      </section>

      {/* Right: Live Printable Nota Preview */}
      <section
        aria-label="Pratinjau Nota Penjualan"
        className="xl:col-span-6 bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-8 shadow-[0_1px_2px_rgba(15,23,42,0.03)] print:border-0 print:shadow-none print:rounded-none print:p-2"
      >
        <p className="no-print xl:hidden text-[11px] font-semibold text-slate-400 mb-3">
          Pratinjau Nota
        </p>

        {/* Nota Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 pb-4 sm:pb-5 border-b-2 border-[#0F3566]">
          <div className="flex items-center gap-3 sm:gap-3.5">
            <img
              src={BRAND_LOGO_URL}
              alt="Logo MD WOODCHIP"
              className="h-11 sm:h-14 w-auto object-contain shrink-0"
            />
            <div className="min-w-0">
              <h3 className="font-display italic text-lg sm:text-xl font-extrabold tracking-wide leading-none whitespace-nowrap">
                <span className="text-[#0F3566]">MD</span>{' '}
                <span className="text-[#3D7B2B]">WOODCHIP</span>
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-600 mt-1 leading-snug">
                Jl. Sindangsari, Kec.Cimerak, Kab.Pangandaran, Jawa Barat 46935
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:block gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 text-left sm:text-right text-xs shrink-0">
            <p className="font-mono font-bold text-[#0F3566] text-xs sm:text-sm">
              {notaNo || '-'}
            </p>
            <p className="text-slate-600 sm:mt-0.5">{formatTanggalLengkapID(tanggal)}</p>
            <p className="text-slate-700 font-semibold sm:mt-0.5">Status: {pembayaran}</p>
          </div>
        </div>

        {/* Recipient & Driver Info */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 py-3.5 sm:py-4 border-b border-slate-200 text-xs">
          <div className="min-w-0">
            <p className="text-slate-500 text-[11px] sm:text-xs">Kepada</p>
            <p className="font-semibold text-slate-900 mt-0.5 break-words">
              {kepada.trim() || 'Pelanggan Umum'}
            </p>
          </div>
          <div className="text-right min-w-0">
            <p className="text-slate-500 text-[11px] sm:text-xs">Supir &amp; Nopol</p>
            <p className="font-semibold text-slate-900 mt-0.5 break-words">
              {namaSupir.trim() || '-'} ·{' '}
              <span className="font-mono text-[#0F3566] whitespace-nowrap">
                {nomorPolisi.trim().toUpperCase() || '-'}
              </span>
            </p>
          </div>
        </div>

        {/* Items Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0F3566] text-white text-[11px] sm:text-xs">
                <th className="py-2 px-1.5 sm:py-2.5 sm:px-3 w-7 sm:w-10 text-center rounded-tl-lg">
                  No
                </th>
                <th className="py-2 px-1.5 sm:py-2.5 sm:px-3">Keterangan</th>
                <th className="py-2 px-1.5 sm:py-2.5 sm:px-3 text-right whitespace-nowrap">Kg</th>
                <th className="py-2 px-1.5 sm:py-2.5 sm:px-3 text-right whitespace-nowrap">
                  Harga
                </th>
                <th className="py-2 px-1.5 sm:py-2.5 sm:px-3 text-right rounded-tr-lg whitespace-nowrap">
                  Jumlah
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[11px] sm:text-xs">
              {computedItems.map((item, idx) => (
                <tr key={item.id}>
                  <td className="py-2 px-1.5 sm:py-2.5 sm:px-3 text-center font-mono tabular-nums text-slate-500">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-1.5 sm:py-2.5 sm:px-3 font-medium text-slate-900">
                    {item.keterangan}
                  </td>
                  <td className="py-2 px-1.5 sm:py-2.5 sm:px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatNumberID(item.kg)}
                  </td>
                  <td className="py-2 px-1.5 sm:py-2.5 sm:px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatRupiah(item.harga)}
                  </td>
                  <td className="py-2 px-1.5 sm:py-2.5 sm:px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                    {formatRupiah(item.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              {potonganAmount > 0 ? (
                <>
                  <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-[11px] sm:text-xs">
                    <td colSpan={2} className="py-2 px-1.5 sm:py-2.5 sm:px-3 text-slate-700">
                      SUBTOTAL
                    </td>
                    <td className="py-2 px-1.5 sm:py-2.5 sm:px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatNumberID(totalKg)} kg
                    </td>
                    <td className="py-2 px-1.5 sm:py-2.5 sm:px-3" />
                    <td className="py-2 px-1.5 sm:py-2.5 sm:px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {formatRupiah(subtotalAmount)}
                    </td>
                  </tr>
                  <tr className="bg-white border-t border-slate-100 text-[11px] sm:text-xs">
                    <td colSpan={4} className="py-2 px-1.5 sm:px-3 text-red-700 font-medium">
                      POTONGAN
                    </td>
                    <td className="py-2 px-1.5 sm:px-3 text-right font-mono tabular-nums font-semibold text-red-700 whitespace-nowrap">
                      - {formatRupiah(potonganAmount)}
                    </td>
                  </tr>
                  <tr className="bg-[#F0F7ED] border-t-2 border-[#0F3566] font-bold text-[11px] sm:text-xs">
                    <td colSpan={4} className="py-2.5 px-1.5 sm:py-3 sm:px-3 text-[#0F3566]">
                      TOTAL AKHIR
                    </td>
                    <td className="py-2.5 px-1.5 sm:py-3 sm:px-3 text-right font-mono tabular-nums text-xs sm:text-sm text-[#3D7B2B] whitespace-nowrap">
                      {formatRupiah(grandTotal)}
                    </td>
                  </tr>
                </>
              ) : (
                <tr className="bg-[#F0F7ED] border-t-2 border-[#0F3566] font-bold text-[11px] sm:text-xs">
                  <td colSpan={2} className="py-2.5 px-1.5 sm:py-3 sm:px-3 text-[#0F3566]">
                    TOTAL
                  </td>
                  <td className="py-2.5 px-1.5 sm:py-3 sm:px-3 text-right font-mono tabular-nums text-[#0F3566] whitespace-nowrap">
                    {formatNumberID(totalKg)} kg
                  </td>
                  <td className="py-2.5 px-1.5 sm:py-3 sm:px-3" />
                  <td className="py-2.5 px-1.5 sm:py-3 sm:px-3 text-right font-mono tabular-nums text-xs sm:text-sm text-[#3D7B2B] whitespace-nowrap">
                    {formatRupiah(grandTotal)}
                  </td>
                </tr>
              )}
            </tfoot>
          </table>
        </div>

        {keterangan.trim() && (
          <p className="mt-4 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Keterangan:</span> {keterangan.trim()}
          </p>
        )}

        {/* Signature Block */}
        <div className="mt-8 sm:mt-10 flex justify-end text-center text-xs text-slate-600">
          <div className="w-40 sm:w-48">
            <p className="mb-10 sm:mb-14">Hormat Kami,</p>
            <p className="border-t border-slate-300 pt-1.5 font-semibold text-[#0F3566]">
              MD WOODCHIP
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
