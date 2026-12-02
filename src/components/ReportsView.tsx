import React, { useMemo, useRef } from 'react';
import { Download, FileSpreadsheet, FileText, RotateCcw, Trash2, Upload } from 'lucide-react';
import { SaleEntry } from '../types/sales';
import { formatNumberID, formatRupiah, formatTanggalID, formatTon } from '../utils/format';

interface ReportsViewProps {
  entries: SaleEntry[];
  onExportCSV: () => void;
  onExportPDF: () => void;
  onImportBackup: (imported: SaleEntry[]) => void;
  onLoadSamples: () => void;
  onRequestClearAll: () => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  entries,
  onExportCSV,
  onExportPDF,
  onImportBackup,
  onLoadSamples,
  onRequestClearAll,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const dailySummary = useMemo(() => {
    const map = new Map<
      string,
      { tanggal: string; jumlahRit: number; totalKg: number; totalRp: number }
    >();
    for (const item of entries) {
      const existing = map.get(item.tanggal);
      if (!existing) {
        map.set(item.tanggal, {
          tanggal: item.tanggal,
          jumlahRit: 1,
          totalKg: item.kg,
          totalRp: item.total,
        });
      } else {
        existing.jumlahRit += 1;
        existing.totalKg += item.kg;
        existing.totalRp += item.total;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [entries]);

  const chartDays = useMemo(() => {
    return [...dailySummary].slice(0, 10).reverse();
  }, [dailySummary]);

  const maxChartRp = Math.max(...chartDays.map((d) => d.totalRp), 1);

  const handleDownloadJSON = () => {
    const payload = JSON.stringify(entries, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MD_WOODCHIP_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('File backup JSON berhasil diunduh.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) {
          onNotify('Format file backup tidak valid.', 'error');
          return;
        }
        const valid = parsed.filter(
          (item) =>
            item &&
            typeof item.tanggal === 'string' &&
            typeof item.namaSupir === 'string' &&
            typeof item.kg === 'number' &&
            typeof item.harga === 'number' &&
            typeof item.total === 'number'
        );
        if (valid.length === 0 && parsed.length > 0) {
          onNotify('Tidak ditemukan data transaksi yang valid di file tersebut.', 'error');
          return;
        }
        onImportBackup(valid);
      } catch {
        onNotify('Gagal membaca file backup JSON.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chart Panel */}
        <section className="lg:col-span-8 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-[#0F3566]">
                Grafik Penjualan 10 Hari Terakhir
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan nilai penjualan serbuk per tanggal pengiriman
              </p>
            </div>
          </div>

          {chartDays.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500">
              Belum ada data transaksi untuk ditampilkan pada grafik.
            </div>
          ) : (
            <div className="mt-6">
              <div className="h-56 flex items-end gap-3 sm:gap-4 pt-6 border-b border-slate-200 pb-2">
                {chartDays.map((day, i) => {
                  const pct = Math.max(8, Math.round((day.totalRp / maxChartRp) * 100));
                  return (
                    <div
                      key={day.tanggal}
                      className="flex-1 min-w-0 flex flex-col items-center justify-end h-full"
                    >
                      <span className="text-[10px] font-mono tabular-nums text-slate-600 mb-1.5 truncate max-w-full">
                        {formatNumberID(day.totalRp / 1000, 0)}rb
                      </span>
                      <div
                        className={`w-full max-w-12 rounded-t-md transition-all ${
                          i === chartDays.length - 1
                            ? 'bg-[#3D7B2B] hover:bg-[#316322]'
                            : 'bg-[#0F3566] hover:bg-[#0B274D]'
                        }`}
                        style={{ height: `${pct}%` }}
                        title={`${formatTanggalID(day.tanggal)}: ${formatRupiah(day.totalRp)} (${formatNumberID(day.totalKg)} kg)`}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-3 sm:gap-4 pt-2">
                {chartDays.map((day) => (
                  <div key={day.tanggal} className="flex-1 min-w-0 text-center">
                    <div className="text-[11px] font-mono tabular-nums text-slate-700 truncate">
                      {day.tanggal.slice(5)}
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-slate-400">
                      {day.jumlahRit} rit
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Export & Backup Panel */}
        <section className="lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div>
            <h2 className="text-base font-bold text-[#0F3566]">Ekspor &amp; Cadangan Data</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unduh laporan PDF/Excel atau simpan cadangan data Anda dengan mudah.
            </p>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={onExportPDF}
                disabled={entries.length === 0}
                className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-white bg-[#3D7B2B] hover:bg-[#316322] disabled:opacity-45 disabled:pointer-events-none rounded-xl transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  Unduh Laporan PDF
                </span>
                <Download className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onExportCSV}
                disabled={entries.length === 0}
                className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-white bg-[#0F3566] hover:bg-[#0B274D] disabled:opacity-45 disabled:pointer-events-none rounded-xl transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4" />
                  Unduh Excel (.CSV)
                </span>
                <Download className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleDownloadJSON}
                disabled={entries.length === 0}
                className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-45 disabled:pointer-events-none rounded-xl transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Download className="w-4 h-4" />
                  Simpan Backup (.JSON)
                </span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Upload className="w-4 h-4" />
                  Pulihkan Backup (.JSON)
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2">
            <button
              type="button"
              onClick={onLoadSamples}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Muat 5 Data Contoh
            </button>
            <button
              type="button"
              onClick={onRequestClearAll}
              disabled={entries.length === 0}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 disabled:opacity-45 disabled:pointer-events-none rounded-xl transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Kosongkan Semua Data
            </button>
          </div>
        </section>
      </div>

      {/* Daily Breakdown Table */}
      <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="p-4 sm:p-5 border-b border-slate-200">
          <h2 className="text-base font-bold text-[#0F3566]">Ringkasan Harian</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Total berat dan pemasukan per tanggal pengiriman
          </p>
        </div>

        {dailySummary.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            Belum ada riwayat penjualan harian.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Tanggal</th>
                  <th className="py-2.5 px-4 text-right">Jumlah Pengiriman</th>
                  <th className="py-2.5 px-4 text-right">Total Berat (Kg)</th>
                  <th className="py-2.5 px-4 text-right">Setara Ton</th>
                  <th className="py-2.5 px-4 text-right">Rata-rata Harga</th>
                  <th className="py-2.5 px-4 text-right">Total Penjualan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {dailySummary.map((day) => (
                  <tr key={day.tanggal} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs font-medium text-slate-900">
                      {formatTanggalID(day.tanggal)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {day.jumlahRit} rit
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatNumberID(day.totalKg)} kg
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500 text-xs">
                      {formatTon(day.totalKg)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {day.totalKg > 0 ? formatRupiah(day.totalRp / day.totalKg) : '-'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#3D7B2B]">
                      {formatRupiah(day.totalRp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
