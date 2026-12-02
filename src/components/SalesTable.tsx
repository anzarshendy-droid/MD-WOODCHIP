import React from 'react';
import {
  ArrowDownUp,
  ArrowUpDown,
  Download,
  FilePlus2,
  FileText,
  Pencil,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { DateFilterPreset, SaleEntry, SortDirection, SortField } from '../types/sales';
import { formatNumberID, formatRupiah, formatTanggalID } from '../utils/format';

interface SalesTableProps {
  entries: SaleEntry[];
  totalEntriesCount: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  datePreset: DateFilterPreset;
  onDatePresetChange: (preset: DateFilterPreset) => void;
  customStartDate: string;
  customEndDate: string;
  onCustomStartDateChange: (val: string) => void;
  onCustomEndDateChange: (val: string) => void;
  sortField: SortField;
  sortDirection: SortDirection;
  onSortChange: (field: SortField) => void;
  onEdit: (entry: SaleEntry) => void;
  onDelete: (entry: SaleEntry) => void;
  onPrintReceipt: (entry: SaleEntry) => void;
  onExportCSV: () => void;
  onExportPDF: () => void;
  onFocusForm: () => void;
  onLoadSamples: () => void;
  onClearFilters: () => void;
}

export const SalesTable: React.FC<SalesTableProps> = ({
  entries,
  totalEntriesCount,
  searchQuery,
  onSearchChange,
  datePreset,
  onDatePresetChange,
  customStartDate,
  customEndDate,
  onCustomStartDateChange,
  onCustomEndDateChange,
  sortField,
  sortDirection,
  onSortChange,
  onEdit,
  onDelete,
  onPrintReceipt,
  onExportCSV,
  onExportPDF,
  onFocusForm,
  onLoadSamples,
  onClearFilters,
}) => {
  const sumKg = entries.reduce((sum, item) => sum + item.kg, 0);
  const sumTotal = entries.reduce((sum, item) => sum + item.total, 0);
  const avgHarga = sumKg > 0 ? sumTotal / sumKg : 0;

  const hasActiveFilters = searchQuery.trim() !== '' || datePreset !== 'all';

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />;
    }
    return (
      <ArrowDownUp
        className={`w-3.5 h-3.5 text-[#3D7B2B] ${sortDirection === 'asc' ? 'rotate-180' : ''}`}
      />
    );
  };

  return (
    <section
      aria-label="Daftar Transaksi Penjualan Serbuk"
      className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      {/* Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F3566]">Riwayat Penjualan</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Menampilkan {entries.length} dari {totalEntriesCount} transaksi tercatat
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportCSV}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-45 disabled:pointer-events-none rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={onExportPDF}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#3D7B2B] hover:bg-[#316322] disabled:opacity-45 disabled:pointer-events-none rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
              Ekspor PDF
            </button>
          </div>
        </div>

        {/* Filter & Search Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'today', label: 'Hari Ini' },
                  { id: 'month', label: 'Bulan Ini' },
                  { id: 'custom', label: 'Pilih Tanggal' },
                ] as { id: DateFilterPreset; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onDatePresetChange(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    datePreset === tab.id
                      ? 'bg-white text-[#0F3566] shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {datePreset === 'custom' && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  aria-label="Dari tanggal"
                  value={customStartDate}
                  onChange={(e) => onCustomStartDateChange(e.target.value)}
                  className="h-9 px-2.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#0F3566]"
                />
                <span className="text-xs text-slate-400">s/d</span>
                <input
                  type="date"
                  aria-label="Sampai tanggal"
                  value={customEndDate}
                  onChange={(e) => onCustomEndDateChange(e.target.value)}
                  className="h-9 px-2.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#0F3566]"
                />
              </div>
            )}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Cari supir, no. polisi, atau nota..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full h-9 pl-8 pr-8 text-xs bg-slate-50/70 focus:bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3566]/15 focus:border-[#0F3566]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table or Empty State */}
      {entries.length === 0 ? (
        <div className="py-14 px-6 text-center">
          <div className="mx-auto w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-[#0F3566] mb-3">
            <FilePlus2 className="w-5 h-5" />
          </div>
          {totalEntriesCount === 0 ? (
            <>
              <h3 className="text-sm font-semibold text-slate-900">
                Belum ada catatan penjualan serbuk
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                Mulai catat pengiriman pertama menggunakan form di atas, atau muat contoh data terlebih dahulu.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onFocusForm}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F3566] hover:bg-[#0B274D] rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  Catat Penjualan Pertama
                </button>
                <button
                  type="button"
                  onClick={onLoadSamples}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  Muat Contoh Data
                </button>
              </div>
            </>
          ) : (
            <>
              <h3 className="text-sm font-semibold text-slate-900">
                Tidak ada transaksi yang cocok dengan filter
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                Ubah kata kunci pencarian atau pilih rentang tanggal lainnya.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="mt-4 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  Reset Semua Filter
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 w-12 text-center">No</th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSortChange('tanggal')}
                    className="inline-flex items-center gap-1.5 hover:text-[#0F3566] transition-colors"
                  >
                    Tanggal
                    {renderSortIcon('tanggal')}
                  </button>
                </th>
                <th className="py-3 px-4 min-w-[150px] whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSortChange('namaSupir')}
                    className="inline-flex items-center gap-1.5 hover:text-[#0F3566] transition-colors"
                  >
                    Nama Supir
                    {renderSortIcon('namaSupir')}
                  </button>
                </th>
                <th className="py-3 px-4 min-w-[115px] whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSortChange('nomorPolisi')}
                    className="inline-flex items-center gap-1.5 hover:text-[#0F3566] transition-colors"
                  >
                    No. Polisi
                    {renderSortIcon('nomorPolisi')}
                  </button>
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSortChange('kg')}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-[#0F3566] transition-colors ml-auto"
                  >
                    Kg
                    {renderSortIcon('kg')}
                  </button>
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSortChange('harga')}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-[#0F3566] transition-colors ml-auto"
                  >
                    Harga
                    {renderSortIcon('harga')}
                  </button>
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSortChange('total')}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-[#0F3566] transition-colors ml-auto"
                  >
                    Total
                    {renderSortIcon('total')}
                  </button>
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap w-32">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {entries.map((entry, idx) => (
                <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-4 text-center text-xs font-mono tabular-nums text-slate-400">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <div className="text-xs font-mono tabular-nums font-medium text-slate-900">
                      {formatTanggalID(entry.tanggal)}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-400">
                      {entry.notaNo}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                    {entry.namaSupir}
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs font-medium text-[#0F3566] whitespace-nowrap">
                    {entry.nomorPolisi || '-'}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatNumberID(entry.kg)} kg
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatRupiah(entry.harga)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#3D7B2B] whitespace-nowrap">
                    {formatRupiah(entry.total)}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onPrintReceipt(entry)}
                        title="Nota & Ekspor PDF"
                        aria-label={`Nota ${entry.notaNo}`}
                        className="p-1.5 text-slate-500 hover:text-[#3D7B2B] hover:bg-emerald-50 rounded-lg transition-colors"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(entry)}
                        title="Edit Transaksi"
                        aria-label={`Edit transaksi ${entry.notaNo}`}
                        className="p-1.5 text-slate-500 hover:text-[#0F3566] hover:bg-slate-100 rounded-lg transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(entry)}
                        title="Hapus Transaksi"
                        aria-label={`Hapus transaksi ${entry.notaNo}`}
                        className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                <td colSpan={4} className="py-3 px-4 text-xs">
                  Total ({entries.length} pengiriman)
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                  {formatNumberID(sumKg)} kg
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                  Rata-rata {formatRupiah(avgHarga)}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-sm text-[#0F3566] whitespace-nowrap">
                  {formatRupiah(sumTotal)}
                </td>
                <td className="py-3 px-4" />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
};
