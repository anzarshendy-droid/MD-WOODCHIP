import React from 'react';
import { DownloadCloud, Layers, RefreshCw, X } from 'lucide-react';
import { SaleEntry } from '../types/sales';
import { formatNumberID, formatRupiah } from '../utils/format';

interface ImportSyncModalProps {
  incomingEntries: SaleEntry[] | null;
  currentCount: number;
  onMerge: (entries: SaleEntry[]) => void;
  onReplace: (entries: SaleEntry[]) => void;
  onDismiss: () => void;
}

export const ImportSyncModal: React.FC<ImportSyncModalProps> = ({
  incomingEntries,
  currentCount,
  onMerge,
  onReplace,
  onDismiss,
}) => {
  if (!incomingEntries || incomingEntries.length === 0) return null;

  const totalKg = incomingEntries.reduce((acc, item) => acc + item.kg, 0);
  const totalSales = incomingEntries.reduce((acc, item) => acc + item.total, 0);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-sync-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#3D7B2B] flex items-center justify-center">
              <DownloadCloud className="w-4 h-4" />
            </div>
            <div>
              <h3 id="import-sync-title" className="text-sm font-bold text-[#0F3566]">
                Data Penjualan dari Link Ditemukan
              </h3>
              <p className="text-[11px] text-slate-500">
                Dikirim dari perangkat lain
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            aria-label="Tutup dialog impor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-[11px] text-slate-500">Transaksi</p>
              <p className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#0F3566]">
                {incomingEntries.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Total Berat</p>
              <p className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#0F3566]">
                {formatNumberID(totalKg)} kg
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Total Nilai</p>
              <p className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#3D7B2B]">
                {formatRupiah(totalSales)}
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Saat ini perangkat ini memiliki <strong>{currentCount} transaksi</strong>. Pilih cara memuat data dari link:
          </p>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onMerge(incomingEntries)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#3D7B2B] hover:bg-[#316322] text-white text-xs font-semibold transition-colors"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Gabungkan dengan Data Perangkat Ini</span>
            </button>

            <button
              type="button"
              onClick={() => onReplace(incomingEntries)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F3566] transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Ganti Semua Data dengan Data Link</span>
            </button>

            <button
              type="button"
              onClick={onDismiss}
              className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-700 transition-colors"
            >
              Abaikan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
