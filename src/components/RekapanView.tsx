import React, { useMemo, useState } from 'react';
import { Download, FileText, Printer, RotateCcw } from 'lucide-react';
import { SaleEntry } from '../types/sales';
import {
  exportSalesToCSV,
  formatBulanID,
  formatNumberID,
  formatRupiah,
  formatTanggalID,
  formatTanggalLengkapID,
  formatTon,
  getMonthPrefix,
  getTodayISO,
  offsetDateISO,
} from '../utils/format';
import { BRAND_LOGO_URL, exportRecapToPDF } from '../utils/pdfExport';

type RecapPeriod = 'all' | 'today' | '7days' | 'month' | 'custom';
type RecapMode = 'daily' | 'monthly' | 'driverPlate' | 'detail';

interface RekapanViewProps {
  entries: SaleEntry[];
  onNotify: (message: string) => void;
}

export const RekapanView: React.FC<RekapanViewProps> = ({ entries, onNotify }) => {
  const [period, setPeriod] = useState<RecapPeriod>('all');
  const [startDate, setStartDate] = useState<string>(offsetDateISO(30));
  const [endDate, setEndDate] = useState<string>(getTodayISO());
  const [selectedDriver, setSelectedDriver] = useState<string>('all');
  const [selectedPlate, setSelectedPlate] = useState<string>('all');
  const [mode, setMode] = useState<RecapMode>('daily');

  const driverOptions = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => {
      if (e.namaSupir.trim()) set.add(e.namaSupir.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [entries]);

  const plateOptions = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => {
      const p = (e.nomorPolisi || '').trim().toUpperCase();
      if (p) set.add(p);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const today = getTodayISO();
    const sevenDaysAgo = offsetDateISO(6);
    const monthPrefix = getMonthPrefix(today);

    return entries
      .filter((item) => {
        if (period === 'today' && item.tanggal !== today) return false;
        if (period === '7days' && (item.tanggal < sevenDaysAgo || item.tanggal > today)) {
          return false;
        }
        if (period === 'month' && !item.tanggal.startsWith(monthPrefix)) return false;
        if (period === 'custom') {
          if (startDate && item.tanggal < startDate) return false;
          if (endDate && item.tanggal > endDate) return false;
        }
        if (selectedDriver !== 'all' && item.namaSupir.trim() !== selectedDriver) {
          return false;
        }
        if (
          selectedPlate !== 'all' &&
          (item.nomorPolisi || '').trim().toUpperCase() !== selectedPlate
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmp = b.tanggal.localeCompare(a.tanggal);
        return cmp !== 0 ? cmp : b.createdAt.localeCompare(a.createdAt);
      });
  }, [entries, period, startDate, endDate, selectedDriver, selectedPlate]);

  const totals = useMemo(() => {
    const totalRp = filteredEntries.reduce((sum, item) => sum + item.total, 0);
    const totalKg = filteredEntries.reduce((sum, item) => sum + item.kg, 0);
    const totalRit = filteredEntries.length;
    const avgHarga = totalKg > 0 ? totalRp / totalKg : 0;
    return { totalRp, totalKg, totalRit, avgHarga };
  }, [filteredEntries]);

  const dailyRows = useMemo(() => {
    const map = new Map<
      string,
      { tanggal: string; rit: number; kg: number; total: number }
    >();
    for (const item of filteredEntries) {
      const existing = map.get(item.tanggal);
      if (!existing) {
        map.set(item.tanggal, {
          tanggal: item.tanggal,
          rit: 1,
          kg: item.kg,
          total: item.total,
        });
      } else {
        existing.rit += 1;
        existing.kg += item.kg;
        existing.total += item.total;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [filteredEntries]);

  const monthlyRows = useMemo(() => {
    const map = new Map<string, { bulan: string; rit: number; kg: number; total: number }>();
    for (const item of filteredEntries) {
      const monthKey = item.tanggal.slice(0, 7);
      const existing = map.get(monthKey);
      if (!existing) {
        map.set(monthKey, {
          bulan: monthKey,
          rit: 1,
          kg: item.kg,
          total: item.total,
        });
      } else {
        existing.rit += 1;
        existing.kg += item.kg;
        existing.total += item.total;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.bulan.localeCompare(a.bulan));
  }, [filteredEntries]);

  const driverPlateRows = useMemo(() => {
    const map = new Map<
      string,
      { namaSupir: string; nomorPolisi: string; rit: number; kg: number; total: number }
    >();
    for (const item of filteredEntries) {
      const plate = (item.nomorPolisi || '-').trim().toUpperCase() || '-';
      const key = `${item.namaSupir.trim().toLowerCase()}__${plate}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          namaSupir: item.namaSupir.trim(),
          nomorPolisi: plate,
          rit: 1,
          kg: item.kg,
          total: item.total,
        });
      } else {
        existing.rit += 1;
        existing.kg += item.kg;
        existing.total += item.total;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredEntries]);

  const hasFilters =
    period !== 'all' || selectedDriver !== 'all' || selectedPlate !== 'all';

  const handleResetFilters = () => {
    setPeriod('all');
    setSelectedDriver('all');
    setSelectedPlate('all');
  };

  const periodDescription = useMemo(() => {
    const base =
      period === 'today'
        ? `Hari Ini (${formatTanggalID(getTodayISO())})`
        : period === '7days'
          ? `7 Hari Terakhir (${formatTanggalID(offsetDateISO(6))} - ${formatTanggalID(getTodayISO())})`
          : period === 'month'
            ? `Bulan Ini (${formatBulanID(getMonthPrefix())})`
            : period === 'custom'
              ? `${formatTanggalID(startDate)} s/d ${formatTanggalID(endDate)}`
              : 'Semua Periode';
    const extra: string[] = [];
    if (selectedDriver !== 'all') extra.push(`Supir: ${selectedDriver}`);
    if (selectedPlate !== 'all') extra.push(`No. Polisi: ${selectedPlate}`);
    return extra.length > 0 ? `${base} · ${extra.join(' · ')}` : base;
  }, [period, startDate, endDate, selectedDriver, selectedPlate]);

  const handleExportPDF = async () => {
    const summaryLine = `Total Pengiriman: ${totals.totalRit} rit   |   Total Berat: ${formatNumberID(totals.totalKg)} kg (${formatTon(totals.totalKg)})   |   Total Penjualan: ${formatRupiah(totals.totalRp)}`;

    if (mode === 'daily') {
      await exportRecapToPDF({
        title: 'Rekapan Penjualan Harian',
        periodLabel: periodDescription,
        summaryLine,
        headers: ['No', 'Tanggal', 'Rit', 'Total Berat (Kg)', 'Setara Ton', 'Rata-rata/Kg', 'Total (Rp)'],
        rows: dailyRows.map((row, idx) => [
          String(idx + 1),
          formatTanggalID(row.tanggal),
          `${row.rit}x`,
          `${formatNumberID(row.kg)} kg`,
          formatTon(row.kg),
          row.kg > 0 ? formatRupiah(row.total / row.kg) : '-',
          formatRupiah(row.total),
        ]),
        footerRow: [
          '',
          `TOTAL (${dailyRows.length} hari)`,
          `${totals.totalRit}x`,
          `${formatNumberID(totals.totalKg)} kg`,
          formatTon(totals.totalKg),
          formatRupiah(totals.avgHarga),
          formatRupiah(totals.totalRp),
        ],
        rightAlignCols: [2, 3, 4, 5, 6],
        filenamePrefix: 'MD_WOODCHIP_Rekap_Harian',
      });
    } else if (mode === 'monthly') {
      await exportRecapToPDF({
        title: 'Rekapan Penjualan Bulanan',
        periodLabel: periodDescription,
        summaryLine,
        headers: ['No', 'Bulan', 'Rit', 'Total Berat (Kg)', 'Setara Ton', 'Rata-rata/Kg', 'Total (Rp)'],
        rows: monthlyRows.map((row, idx) => [
          String(idx + 1),
          formatBulanID(row.bulan),
          `${row.rit}x`,
          `${formatNumberID(row.kg)} kg`,
          formatTon(row.kg),
          row.kg > 0 ? formatRupiah(row.total / row.kg) : '-',
          formatRupiah(row.total),
        ]),
        footerRow: [
          '',
          `TOTAL (${monthlyRows.length} bulan)`,
          `${totals.totalRit}x`,
          `${formatNumberID(totals.totalKg)} kg`,
          formatTon(totals.totalKg),
          formatRupiah(totals.avgHarga),
          formatRupiah(totals.totalRp),
        ],
        rightAlignCols: [2, 3, 4, 5, 6],
        filenamePrefix: 'MD_WOODCHIP_Rekap_Bulanan',
      });
    } else if (mode === 'driverPlate') {
      await exportRecapToPDF({
        title: 'Rekapan Per Supir & Nomor Polisi',
        periodLabel: periodDescription,
        summaryLine,
        headers: ['No', 'Nama Supir', 'No. Polisi', 'Rit', 'Total Berat (Kg)', 'Rata-rata/Kg', 'Total (Rp)'],
        rows: driverPlateRows.map((row, idx) => [
          String(idx + 1),
          row.namaSupir,
          row.nomorPolisi,
          `${row.rit}x`,
          `${formatNumberID(row.kg)} kg`,
          row.kg > 0 ? formatRupiah(row.total / row.kg) : '-',
          formatRupiah(row.total),
        ]),
        footerRow: [
          '',
          `TOTAL (${driverPlateRows.length} armada)`,
          '',
          `${totals.totalRit}x`,
          `${formatNumberID(totals.totalKg)} kg`,
          formatRupiah(totals.avgHarga),
          formatRupiah(totals.totalRp),
        ],
        rightAlignCols: [3, 4, 5, 6],
        filenamePrefix: 'MD_WOODCHIP_Rekap_Supir',
      });
    } else {
      await exportRecapToPDF({
        title: 'Rincian Transaksi Penjualan',
        periodLabel: periodDescription,
        summaryLine,
        headers: ['No', 'Tanggal', 'No. Nota', 'Nama Supir', 'No. Polisi', 'Kg', 'Harga/Kg', 'Total (Rp)'],
        rows: filteredEntries.map((item, idx) => [
          String(idx + 1),
          formatTanggalID(item.tanggal),
          item.notaNo,
          item.namaSupir,
          item.nomorPolisi || '-',
          formatNumberID(item.kg),
          formatRupiah(item.harga),
          formatRupiah(item.total),
        ]),
        footerRow: [
          '',
          'TOTAL',
          `${totals.totalRit} rit`,
          '',
          '',
          `${formatNumberID(totals.totalKg)} kg`,
          formatRupiah(totals.avgHarga),
          formatRupiah(totals.totalRp),
        ],
        rightAlignCols: [5, 6, 7],
        filenamePrefix: 'MD_WOODCHIP_Rincian',
      });
    }

    onNotify('File PDF rekapan berhasil diunduh.');
  };

  return (
    <div className="space-y-6">
      {/* Filter & Action Toolbar (hidden on print) */}
      <section
        aria-label="Filter Rekapan"
        className="no-print bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F3566]">Rekapan Penjualan</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih periode, supir, atau nomor polisi lalu unduh PDF atau Excel secara langsung.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                exportSalesToCSV(filteredEntries, 'MD_WOODCHIP_Rekapan');
                onNotify('Data rekapan berhasil diekspor ke CSV.');
              }}
              disabled={filteredEntries.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-45 disabled:pointer-events-none rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              disabled={filteredEntries.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#3D7B2B] hover:bg-[#316322] disabled:opacity-45 disabled:pointer-events-none rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
              Ekspor PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={filteredEntries.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F3566] hover:bg-[#0B274D] disabled:opacity-45 disabled:pointer-events-none rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'today', label: 'Hari Ini' },
                { id: '7days', label: '7 Hari' },
                { id: 'month', label: 'Bulan Ini' },
                { id: 'custom', label: 'Pilih Tanggal' },
              ] as { id: RecapPeriod; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPeriod(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  period === item.id
                    ? 'bg-white text-[#0F3566] shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {period === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="Tanggal mulai rekapan"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-9 px-2.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#0F3566]"
              />
              <span className="text-xs text-slate-400">s/d</span>
              <input
                type="date"
                aria-label="Tanggal akhir rekapan"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 px-2.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#0F3566]"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <select
              aria-label="Filter berdasarkan supir"
              value={selectedDriver}
              onChange={(e) => setSelectedDriver(e.target.value)}
              className="h-9 px-3 text-xs bg-slate-50/70 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:border-[#0F3566]"
            >
              <option value="all">Semua Supir</option>
              {driverOptions.map((driver) => (
                <option key={driver} value={driver}>
                  {driver}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter berdasarkan nomor polisi"
              value={selectedPlate}
              onChange={(e) => setSelectedPlate(e.target.value)}
              className="h-9 px-3 text-xs font-mono bg-slate-50/70 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:border-[#0F3566]"
            >
              <option value="all">Semua No. Polisi</option>
              {plateOptions.map((plate) => (
                <option key={plate} value={plate}>
                  {plate}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Printable Rekapan Document Area */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)] print:border-0 print:rounded-none print:shadow-none">
        {/* Print-Only Corporate Letterhead */}
        <div className="hidden print:block px-6 pt-4 pb-4 border-b-2 border-[#0F3566]">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src={BRAND_LOGO_URL}
                alt="Logo MD WOODCHIP"
                className="h-14 w-auto object-contain"
              />
              <div>
                <h2 className="text-xl font-bold text-[#0F3566]">MD WOODCHIP</h2>
                <p className="text-xs text-[#3D7B2B] font-semibold mt-0.5">
                  Laporan Rekapan Penjualan Serbuk Kayu
                </p>
              </div>
            </div>
            <div className="text-right text-xs text-slate-600">
              <p className="font-medium text-slate-900">Periode: {periodDescription}</p>
              <p className="mt-0.5">Dicetak: {formatTanggalLengkapID(getTodayISO())}</p>
            </div>
          </div>
        </div>

        {/* Summary Strip inside Rekapan */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/50">
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500">Total Penjualan</p>
            <p className="mt-1 text-lg sm:text-xl font-mono font-bold tabular-nums text-[#3D7B2B]">
              {formatRupiah(totals.totalRp)}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500">Total Berat Serbuk</p>
            <p className="mt-1 text-lg sm:text-xl font-mono font-bold tabular-nums text-[#0F3566]">
              {formatNumberID(totals.totalKg)} kg
            </p>
            <p className="text-[11px] font-mono tabular-nums text-slate-500">
              {formatTon(totals.totalKg)}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500">Jumlah Pengiriman</p>
            <p className="mt-1 text-lg sm:text-xl font-mono font-bold tabular-nums text-[#0F3566]">
              {totals.totalRit} rit
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500">Rata-rata Harga / Kg</p>
            <p className="mt-1 text-lg sm:text-xl font-mono font-bold tabular-nums text-slate-900">
              {totals.avgHarga > 0 ? formatRupiah(totals.avgHarga) : 'Rp 0'}
            </p>
          </div>
        </div>

        {/* Sub-view Switcher */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F3566]">
              {mode === 'daily' && 'Rekapan Harian'}
              {mode === 'monthly' && 'Rekapan Bulanan'}
              {mode === 'driverPlate' && 'Rekapan Supir & Nomor Polisi'}
              {mode === 'detail' && 'Rincian Transaksi'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{periodDescription}</p>
          </div>

          <div className="no-print inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'daily', label: 'Harian' },
                { id: 'monthly', label: 'Bulanan' },
                { id: 'driverPlate', label: 'Supir & No. Polisi' },
                { id: 'detail', label: 'Rincian Nota' },
              ] as { id: RecapMode; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  mode === tab.id
                    ? 'bg-white text-[#0F3566] shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Recap Table Content */}
        {filteredEntries.length === 0 ? (
          <div className="py-14 px-6 text-center text-xs text-slate-500">
            Tidak ada data transaksi pada periode atau filter yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            {mode === 'daily' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 w-12 text-center">No</th>
                    <th className="py-2.5 px-4">Tanggal</th>
                    <th className="py-2.5 px-4 text-right">Jumlah Rit</th>
                    <th className="py-2.5 px-4 text-right">Total Berat (Kg)</th>
                    <th className="py-2.5 px-4 text-right">Setara Ton</th>
                    <th className="py-2.5 px-4 text-right">Rata-rata Harga</th>
                    <th className="py-2.5 px-4 text-right">Total Penjualan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {dailyRows.map((row, idx) => (
                    <tr key={row.tanggal} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 text-center text-xs font-mono tabular-nums text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs font-medium text-slate-900">
                        {formatTanggalID(row.tanggal)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {row.rit}x
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatNumberID(row.kg)} kg
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-500">
                        {formatTon(row.kg)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {row.kg > 0 ? formatRupiah(row.total / row.kg) : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#3D7B2B]">
                        {formatRupiah(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900 text-xs">
                    <td colSpan={2} className="py-3 px-4">
                      Total ({dailyRows.length} hari)
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{totals.totalRit}x</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatNumberID(totals.totalKg)} kg
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                      {formatTon(totals.totalKg)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                      {formatRupiah(totals.avgHarga)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-sm text-[#0F3566]">
                      {formatRupiah(totals.totalRp)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}

            {mode === 'monthly' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 w-12 text-center">No</th>
                    <th className="py-2.5 px-4">Bulan</th>
                    <th className="py-2.5 px-4 text-right">Jumlah Rit</th>
                    <th className="py-2.5 px-4 text-right">Total Berat (Kg)</th>
                    <th className="py-2.5 px-4 text-right">Setara Ton</th>
                    <th className="py-2.5 px-4 text-right">Rata-rata Harga</th>
                    <th className="py-2.5 px-4 text-right">Total Penjualan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {monthlyRows.map((row, idx) => (
                    <tr key={row.bulan} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 text-center text-xs font-mono tabular-nums text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {formatBulanID(row.bulan)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {row.rit}x
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatNumberID(row.kg)} kg
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-500">
                        {formatTon(row.kg)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {row.kg > 0 ? formatRupiah(row.total / row.kg) : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#3D7B2B]">
                        {formatRupiah(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900 text-xs">
                    <td colSpan={2} className="py-3 px-4">
                      Total ({monthlyRows.length} bulan)
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{totals.totalRit}x</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatNumberID(totals.totalKg)} kg
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                      {formatTon(totals.totalKg)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                      {formatRupiah(totals.avgHarga)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-sm text-[#0F3566]">
                      {formatRupiah(totals.totalRp)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}

            {mode === 'driverPlate' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 w-12 text-center">No</th>
                    <th className="py-2.5 px-4">Nama Supir</th>
                    <th className="py-2.5 px-4">Nomor Polisi</th>
                    <th className="py-2.5 px-4 text-right">Jumlah Rit</th>
                    <th className="py-2.5 px-4 text-right">Total Berat (Kg)</th>
                    <th className="py-2.5 px-4 text-right">Rata-rata Harga</th>
                    <th className="py-2.5 px-4 text-right">Total Penjualan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {driverPlateRows.map((row, idx) => (
                    <tr
                      key={`${row.namaSupir}-${row.nomorPolisi}`}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2.5 px-4 text-center text-xs font-mono tabular-nums text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900">{row.namaSupir}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs font-medium text-[#0F3566]">
                        {row.nomorPolisi}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {row.rit}x
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatNumberID(row.kg)} kg
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {row.kg > 0 ? formatRupiah(row.total / row.kg) : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#3D7B2B]">
                        {formatRupiah(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900 text-xs">
                    <td colSpan={3} className="py-3 px-4">
                      Total ({driverPlateRows.length} armada/supir)
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{totals.totalRit}x</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatNumberID(totals.totalKg)} kg
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                      {formatRupiah(totals.avgHarga)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-sm text-[#0F3566]">
                      {formatRupiah(totals.totalRp)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}

            {mode === 'detail' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 w-12 text-center">No</th>
                    <th className="py-2.5 px-4">Tanggal</th>
                    <th className="py-2.5 px-4">No. Nota</th>
                    <th className="py-2.5 px-4">Nama Supir</th>
                    <th className="py-2.5 px-4">No. Polisi</th>
                    <th className="py-2.5 px-4 text-right">Kg</th>
                    <th className="py-2.5 px-4 text-right">Harga</th>
                    <th className="py-2.5 px-4 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredEntries.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 text-center text-xs font-mono tabular-nums text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-900">
                        {formatTanggalID(item.tanggal)}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500">
                        {item.notaNo}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{item.namaSupir}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs font-medium text-[#0F3566]">
                        {item.nomorPolisi || '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatNumberID(item.kg)} kg
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatRupiah(item.harga)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#3D7B2B]">
                        {formatRupiah(item.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900 text-xs">
                    <td colSpan={5} className="py-3 px-4">
                      Total ({filteredEntries.length} transaksi)
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatNumberID(totals.totalKg)} kg
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                      {formatRupiah(totals.avgHarga)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-sm text-[#0F3566]">
                      {formatRupiah(totals.totalRp)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        )}

        {/* Print-only signature block */}
        <div className="hidden print:grid grid-cols-2 gap-12 px-6 py-10 text-center text-xs text-slate-600">
          <div>
            <p className="mb-14">Disusun Oleh,</p>
            <p className="border-t border-slate-400 pt-1.5 font-medium text-slate-900">
              Bagian Administrasi
            </p>
          </div>
          <div>
            <p className="mb-14">Mengetahui,</p>
            <p className="border-t border-slate-400 pt-1.5 font-medium text-slate-900">
              Pimpinan MD WOODCHIP
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
