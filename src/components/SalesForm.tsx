import React, { useEffect, useRef, useState } from 'react';
import { Calculator, Check, ChevronDown, RotateCcw, X } from 'lucide-react';
import { SaleEntry } from '../types/sales';
import { formatNumberID, formatRupiah, getTodayISO, LAST_PRICE_KEY } from '../utils/format';

interface SalesFormProps {
  editingEntry: SaleEntry | null;
  recentDrivers: string[];
  recentPlates: string[];
  driverPlateMap: Record<string, string>;
  onSubmit: (data: {
    tanggal: string;
    namaSupir: string;
    nomorPolisi: string;
    kg: number;
    harga: number;
    total: number;
  }) => void;
  onCancelEdit: () => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

function getDefaultPrice(): string {
  try {
    const saved = localStorage.getItem(LAST_PRICE_KEY);
    return saved && Number(saved) > 0 ? saved : '450';
  } catch {
    return '450';
  }
}

export const SalesForm: React.FC<SalesFormProps> = ({
  editingEntry,
  recentDrivers,
  recentPlates,
  driverPlateMap,
  onSubmit,
  onCancelEdit,
  inputRef,
}) => {
  const [tanggal, setTanggal] = useState<string>(getTodayISO());
  const [namaSupir, setNamaSupir] = useState<string>('');
  const [nomorPolisi, setNomorPolisi] = useState<string>('');
  const [kgStr, setKgStr] = useState<string>('');
  const [hargaStr, setHargaStr] = useState<string>(getDefaultPrice());
  const [manualTotal, setManualTotal] = useState<boolean>(false);
  const [manualTotalStr, setManualTotalStr] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [driverMenuOpen, setDriverMenuOpen] = useState<boolean>(false);
  const driverBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (driverBoxRef.current && !driverBoxRef.current.contains(e.target as Node)) {
        setDriverMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (editingEntry) {
      setTanggal(editingEntry.tanggal);
      setNamaSupir(editingEntry.namaSupir);
      setNomorPolisi(editingEntry.nomorPolisi || '');
      setKgStr(String(editingEntry.kg));
      setHargaStr(String(editingEntry.harga));
      const expected = Math.round(editingEntry.kg * editingEntry.harga);
      const isCustom = Math.abs(editingEntry.total - expected) > 1;
      setManualTotal(isCustom);
      setManualTotalStr(String(editingEntry.total));
      setError(null);
    } else {
      setTanggal(getTodayISO());
      setNamaSupir('');
      setNomorPolisi('');
      setKgStr('');
      setHargaStr(getDefaultPrice());
      setManualTotal(false);
      setManualTotalStr('');
      setError(null);
    }
  }, [editingEntry]);

  const parsedKg = Number(kgStr.replace(',', '.'));
  const parsedHarga = Number(hargaStr.replace(',', '.'));
  const autoCalculatedTotal =
    Number.isFinite(parsedKg) && parsedKg > 0 && Number.isFinite(parsedHarga) && parsedHarga > 0
      ? Math.round(parsedKg * parsedHarga)
      : 0;

  const finalTotal = manualTotal
    ? Math.max(0, Math.round(Number(manualTotalStr) || 0))
    : autoCalculatedTotal;

  const handleDriverChange = (value: string) => {
    setNamaSupir(value);
    const mappedPlate = driverPlateMap[value.trim().toLowerCase()];
    if (mappedPlate && !nomorPolisi.trim()) {
      setNomorPolisi(mappedPlate);
    }
  };

  const handlePickDriver = (driver: string) => {
    setNamaSupir(driver);
    const mappedPlate = driverPlateMap[driver.trim().toLowerCase()];
    if (mappedPlate) {
      setNomorPolisi(mappedPlate);
    }
    setDriverMenuOpen(false);
  };

  const handleReset = () => {
    if (editingEntry) {
      onCancelEdit();
      return;
    }
    setTanggal(getTodayISO());
    setNamaSupir('');
    setNomorPolisi('');
    setKgStr('');
    setManualTotal(false);
    setManualTotalStr('');
    setError(null);
  };

  const handleToggleManualTotal = () => {
    if (!manualTotal) {
      setManualTotalStr(autoCalculatedTotal > 0 ? String(autoCalculatedTotal) : '');
      setManualTotal(true);
    } else {
      setManualTotal(false);
      setManualTotalStr('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedDriver = namaSupir.trim();
    const trimmedPlate = nomorPolisi.trim().toUpperCase();

    if (!tanggal) {
      setError('Tanggal wajib diisi.');
      return;
    }
    if (!trimmedDriver) {
      setError('Nama supir wajib diisi.');
      return;
    }
    if (!trimmedPlate) {
      setError('Nomor polisi kendaraan wajib diisi.');
      return;
    }
    if (!Number.isFinite(parsedKg) || parsedKg <= 0) {
      setError('Berat (Kg) harus lebih dari 0.');
      return;
    }
    if (!Number.isFinite(parsedHarga) || parsedHarga <= 0) {
      setError('Harga per Kg harus lebih dari 0.');
      return;
    }
    if (!Number.isFinite(finalTotal) || finalTotal <= 0) {
      setError('Total penjualan harus lebih dari 0.');
      return;
    }

    try {
      localStorage.setItem(LAST_PRICE_KEY, String(parsedHarga));
    } catch {
      // ignore storage errors
    }

    onSubmit({
      tanggal,
      namaSupir: trimmedDriver,
      nomorPolisi: trimmedPlate,
      kg: parsedKg,
      harga: parsedHarga,
      total: finalTotal,
    });

    if (!editingEntry) {
      setNamaSupir('');
      setNomorPolisi('');
      setKgStr('');
      setManualTotal(false);
      setManualTotalStr('');
    }
    setError(null);
  };

  return (
    <section
      aria-label="Form Input Penjualan Serbuk"
      className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-bold text-[#0F3566]">
            {editingEntry ? `Edit Transaksi · ${editingEntry.notaNo}` : 'Catat Penjualan Baru'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Isi tanggal, nama supir, nomor polisi, berat kg, dan harga untuk menghitung total otomatis.
          </p>
        </div>

        {editingEntry && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            Batal Edit
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        {/* Clean 3-column uniform grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-x-5 gap-y-4">
          {/* 1. Tanggal */}
          <div>
            <label htmlFor="input-tanggal" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tanggal
            </label>
            <input
              id="input-tanggal"
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full h-11 px-3.5 text-sm font-mono tabular-nums bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F3566]/15 focus:border-[#0F3566] transition-colors"
              required
            />
          </div>

          {/* 2. Nama Supir (with clean popover dropdown instead of stacked chips) */}
          <div ref={driverBoxRef} className="relative">
            <label htmlFor="input-supir" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Supir
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                id="input-supir"
                type="text"
                autoComplete="off"
                placeholder="Ketik atau pilih supir..."
                value={namaSupir}
                onChange={(e) => handleDriverChange(e.target.value)}
                onFocus={() => {
                  if (recentDrivers.length > 0) setDriverMenuOpen(true);
                }}
                className={`w-full h-11 pl-3.5 ${
                  recentDrivers.length > 0 ? 'pr-10' : 'pr-3.5'
                } text-sm bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3566]/15 focus:border-[#0F3566] transition-colors`}
                required
              />
              {recentDrivers.length > 0 && (
                <button
                  type="button"
                  aria-label="Pilih nama supir sebelumnya"
                  onClick={() => setDriverMenuOpen((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-slate-400 hover:text-[#0F3566] rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${driverMenuOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              )}
            </div>

            {driverMenuOpen && recentDrivers.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 max-h-52 overflow-y-auto">
                <div className="px-3 py-1 text-[11px] font-medium text-slate-400">
                  Supir Tersimpan
                </div>
                {recentDrivers.map((driver) => {
                  const plate = driverPlateMap[driver.trim().toLowerCase()];
                  return (
                    <button
                      key={driver}
                      type="button"
                      onClick={() => handlePickDriver(driver)}
                      className="w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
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

          {/* 3. Nomor Polisi */}
          <div>
            <label htmlFor="input-nopol" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nomor Polisi
            </label>
            <input
              id="input-nopol"
              type="text"
              list="plate-suggestions"
              placeholder="Contoh: D 8421 XY"
              value={nomorPolisi}
              onChange={(e) => setNomorPolisi(e.target.value.toUpperCase())}
              className="w-full h-11 px-3.5 text-sm font-mono uppercase tracking-wide bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:normal-case placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3566]/15 focus:border-[#0F3566] transition-colors"
              required
            />
            <datalist id="plate-suggestions">
              {recentPlates.map((plate) => (
                <option key={plate} value={plate} />
              ))}
            </datalist>
          </div>

          {/* 4. Berat (Kg) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="input-kg" className="block text-xs font-semibold text-slate-700">
                Berat (Kg)
              </label>
              {parsedKg > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  {formatNumberID(parsedKg / 1000, 2)} ton
                </span>
              )}
            </div>
            <div className="relative">
              <input
                id="input-kg"
                type="number"
                step="any"
                min="0"
                inputMode="decimal"
                placeholder="0"
                value={kgStr}
                onChange={(e) => setKgStr(e.target.value)}
                className="w-full h-11 pl-3.5 pr-11 text-sm font-mono tabular-nums text-right bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3566]/15 focus:border-[#0F3566] transition-colors"
                required
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400 pointer-events-none">
                kg
              </span>
            </div>
          </div>

          {/* 5. Harga / Kg */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="input-harga" className="block text-xs font-semibold text-slate-700">
                Harga / Kg
              </label>
              {parsedHarga > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  {formatRupiah(parsedHarga)}/kg
                </span>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400 pointer-events-none">
                Rp
              </span>
              <input
                id="input-harga"
                type="number"
                step="any"
                min="0"
                inputMode="numeric"
                placeholder="450"
                value={hargaStr}
                onChange={(e) => setHargaStr(e.target.value)}
                className="w-full h-11 pl-9 pr-3.5 text-sm font-mono tabular-nums text-right bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3566]/15 focus:border-[#0F3566] transition-colors"
                required
              />
            </div>
          </div>

          {/* 6. Total Penjualan */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="input-total" className="block text-xs font-semibold text-slate-700">
                Total Penjualan
              </label>
              <button
                type="button"
                onClick={handleToggleManualTotal}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#3D7B2B] hover:underline transition-colors"
              >
                <Calculator className="w-3 h-3" />
                {manualTotal ? 'Hitung Otomatis' : 'Ubah Manual'}
              </button>
            </div>

            {manualTotal ? (
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500 pointer-events-none">
                  Rp
                </span>
                <input
                  id="input-total"
                  type="number"
                  min="0"
                  step="1"
                  value={manualTotalStr}
                  onChange={(e) => setManualTotalStr(e.target.value)}
                  className="w-full h-11 pl-9 pr-3.5 text-sm font-mono font-semibold tabular-nums text-right bg-amber-50/50 border border-amber-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 transition-colors"
                  required
                />
              </div>
            ) : (
              <div
                id="input-total"
                aria-live="polite"
                className="w-full h-11 px-3.5 flex items-center justify-between bg-[#F0F7ED] border border-[#3D7B2B]/25 rounded-xl"
              >
                <span className="text-xs font-medium text-[#3D7B2B]">Otomatis</span>
                <span className="text-sm font-mono font-bold tabular-nums text-[#0F3566]">
                  {formatRupiah(finalTotal)}
                </span>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="px-3.5 py-2.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl"
          >
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="text-xs text-slate-500">
            {manualTotal
              ? `Hitungan otomatis: ${formatRupiah(autoCalculatedTotal)}`
              : parsedKg > 0 && parsedHarga > 0
                ? `Rincian: ${formatNumberID(parsedKg)} kg × ${formatRupiah(parsedHarga)}`
                : 'Data tersimpan otomatis dan siap diekspor ke PDF atau Excel.'}
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {editingEntry ? 'Batal' : 'Reset'}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#0F3566] hover:bg-[#0B274D] rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3566] focus-visible:ring-offset-2"
            >
              <Check className="w-3.5 h-3.5" />
              {editingEntry ? 'Simpan Perubahan' : 'Simpan Penjualan'}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
};
