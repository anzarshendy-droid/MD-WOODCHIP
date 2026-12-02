import React, { useEffect } from 'react';
import { FileText, Printer, X } from 'lucide-react';
import { SaleEntry } from '../types/sales';
import { formatNumberID, formatRupiah, formatTanggalLengkapID } from '../utils/format';
import { BRAND_LOGO_URL, exportReceiptToPDF } from '../utils/pdfExport';

interface ReceiptModalProps {
  entry: SaleEntry | null;
  onClose: () => void;
  onNotify?: (message: string) => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ entry, onClose, onNotify }) => {
  useEffect(() => {
    if (!entry) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [entry, onClose]);

  if (!entry) return null;

  const handleDownloadPDF = async () => {
    await exportReceiptToPDF(entry);
    onNotify?.(`Nota ${entry.notaNo} berhasil diunduh sebagai PDF.`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Nota Penjualan ${entry.notaNo}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px] print:static print:block print:bg-transparent print:p-0"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden print:border-0 print:shadow-none print:max-w-none print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header (hidden on print) */}
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <h3 className="text-sm font-semibold text-[#0F3566]">Nota Penjualan Serbuk</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau nota"
            className="p-1 text-slate-500 hover:text-slate-900 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Receipt Content */}
        <div className="p-6 text-slate-900">
          <div className="text-center pb-4 border-b border-dashed border-slate-300">
            <img
              src={BRAND_LOGO_URL}
              alt="Logo MD WOODCHIP"
              className="h-14 w-auto mx-auto mb-2 object-contain"
            />
            <h4 className="text-base font-bold tracking-tight text-[#0F3566]">MD WOODCHIP</h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Nota Penjualan &amp; Timbangan Serbuk Kayu
            </p>
          </div>

          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">No. Nota</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900">
                {entry.notaNo}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Tanggal</dt>
              <dd className="font-medium text-slate-900">
                {formatTanggalLengkapID(entry.tanggal)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Nama Supir</dt>
              <dd className="font-semibold text-slate-900">{entry.namaSupir}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Nomor Polisi</dt>
              <dd className="font-mono tabular-nums font-semibold text-[#0F3566]">
                {entry.nomorPolisi || '-'}
              </dd>
            </div>
          </dl>

          <div className="mt-4 pt-4 border-t border-dashed border-slate-300 space-y-2 text-xs">
            <div className="flex justify-between gap-4">
              <span className="text-slate-600">Berat Serbuk (Kg)</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {formatNumberID(entry.kg)} kg
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-600">Harga Satuan / Kg</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {formatRupiah(entry.harga)}
              </span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t-2 border-[#0F3566] flex items-center justify-between">
            <span className="text-xs font-bold text-[#0F3566]">TOTAL BAYAR</span>
            <span className="text-lg font-mono tabular-nums font-bold text-[#3D7B2B]">
              {formatRupiah(entry.total)}
            </span>
          </div>

          <div className="mt-8 flex justify-end text-center text-[11px] text-slate-500">
            <div className="w-40">
              <p className="mb-10">Bagian Timbangan,</p>
              <p className="border-t border-slate-300 pt-1 font-medium text-slate-800">
                MD WOODCHIP
              </p>
            </div>
          </div>
        </div>

        {/* Footer Buttons (hidden on print) */}
        <div className="no-print px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F3566] bg-white border border-[#0F3566]/30 hover:bg-slate-50 rounded-xl transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </button>
          <button
            type="button"
            onClick={handleDownloadPDF}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#3D7B2B] hover:bg-[#316322] rounded-xl transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            Unduh PDF
          </button>
        </div>
      </div>
    </div>
  );
};
