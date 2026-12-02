import React, { useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Laptop,
  MessageCircle,
  QrCode,
  Share2,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { SaleEntry } from '../types/sales';
import { encodeSalesSharePayload, getShareableAppUrl } from '../utils/shareLink';

interface ShareAppModalProps {
  open: boolean;
  entries: SaleEntry[];
  cloudUserEmail?: string | null;
  onClose: () => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export const ShareAppModal: React.FC<ShareAppModalProps> = ({
  open,
  entries,
  cloudUserEmail,
  onClose,
  onNotify,
}) => {
  const [includeData, setIncludeData] = useState(false);
  const [copied, setCopied] = useState(false);

  const baseUrl = useMemo(() => getShareableAppUrl(), [open]);

  const shareUrl = useMemo(() => {
    if (!baseUrl) return '';
    if (!includeData || entries.length === 0) {
      return baseUrl;
    }
    const payload = encodeSalesSharePayload(entries);
    return `${baseUrl}/#sync=${payload}`;
  }, [baseUrl, includeData, entries]);

  if (!open) return null;

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `Buka aplikasi penjualan serbuk MD WOODCHIP di Android, Laptop, atau iPad:\n${shareUrl}`
  )}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify(
        includeData
          ? 'Link aplikasi beserta data penjualan berhasil disalin.'
          : 'Link aplikasi berhasil disalin.'
      );
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onNotify('Gagal menyalin otomatis. Silakan salin link dari kotak teks.', 'error');
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) {
      await handleCopy();
      return;
    }
    try {
      await navigator.share({
        title: 'MD WOODCHIP — Aplikasi Penjualan Serbuk',
        text: includeData
          ? `Buka aplikasi MD WOODCHIP beserta ${entries.length} data transaksi penjualan:`
          : 'Buka aplikasi pencatatan penjualan serbuk MD WOODCHIP di laptop, iPad, atau Android:',
        url: shareUrl,
      });
    } catch (err) {
      // Ignore user cancellation
      if (err instanceof Error && err.name !== 'AbortError') {
        await handleCopy();
      }
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#0F3566]/10 text-[#0F3566] flex items-center justify-center">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 id="share-modal-title" className="text-sm font-bold text-[#0F3566]">
                Bagikan Link Aplikasi
              </h3>
              <p className="text-[11px] text-slate-500">
                Buka langsung di Android, Laptop, dan iPad
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            aria-label="Tutup dialog bagikan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Device Compatibility Strip */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-2">
              <Smartphone className="w-4 h-4 text-[#3D7B2B] mx-auto" />
              <p className="mt-1 text-[11px] font-semibold text-slate-800">Android</p>
              <p className="text-[10px] text-slate-500">Pasang jadi APK/PWA</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-2">
              <Laptop className="w-4 h-4 text-[#0F3566] mx-auto" />
              <p className="mt-1 text-[11px] font-semibold text-slate-800">Laptop</p>
              <p className="text-[10px] text-slate-500">Chrome / Edge</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-2">
              <Tablet className="w-4 h-4 text-[#0F3566] mx-auto" />
              <p className="mt-1 text-[11px] font-semibold text-slate-800">iPad</p>
              <p className="text-[10px] text-slate-500">Safari Layar Utama</p>
            </div>
          </div>

          {/* Google Drive Info */}
          {cloudUserEmail && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 flex items-start gap-2.5">
              <Cloud className="w-4 h-4 text-[#3D7B2B] shrink-0 mt-0.5" />
              <div className="text-[11px] text-emerald-950 leading-relaxed">
                <p className="font-semibold">Penyimpanan Google Drive Aktif</p>
                <p className="mt-0.5 text-emerald-800">
                  Buka link ini di Laptop atau iPad lalu hubungkan akun Google{' '}
                  <strong>{cloudUserEmail}</strong> di menu <strong>Google Drive</strong> untuk
                  membuka dan menyimpan seluruh data penjualan Anda.
                </p>
              </div>
            </div>
          )}

          {/* Toggle Include Sales Data */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-800">
                Sertakan data transaksi dalam link
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Aktifkan agar {entries.length} catatan penjualan ikut terbawa saat link dibuka di laptop atau iPad.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={includeData}
              disabled={entries.length === 0}
              onClick={() => setIncludeData((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed ${
                includeData ? 'bg-[#3D7B2B]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                  includeData ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* QR Code for instant iPad / Laptop scan */}
          {!includeData || shareUrl.length <= 1800 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-4">
              <div className="p-2.5 bg-white rounded-xl border border-slate-100 shadow-sm">
                <QRCodeSVG
                  value={shareUrl || 'https://mdwoodchip.app'}
                  size={156}
                  bgColor="#FFFFFF"
                  fgColor="#0F3566"
                  level="M"
                />
              </div>
              <p className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <QrCode className="w-3.5 h-3.5 text-[#3D7B2B]" />
                Scan QR ini langsung dari kamera iPad atau HP Android
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Data transaksi cukup panjang untuk QR Code. Gunakan tombol <strong>Salin Link</strong> atau <strong>Kirim WhatsApp</strong> di bawah untuk membuka di laptop/iPad.
            </div>
          )}

          {/* Link Input + Copy */}
          <div>
            <label htmlFor="share-url-input" className="block text-[11px] font-semibold text-slate-600 mb-1.5">
              Link Akses MD WOODCHIP
            </label>
            <div className="flex items-center gap-2">
              <input
                id="share-url-input"
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-700 focus:outline-none focus:border-[#0F3566]"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F3566] hover:bg-[#0B274D] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#7BD158]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Tersalin' : 'Salin Link'}</span>
              </button>
            </div>
          </div>

          {/* Quick Share Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F3566] transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Bagikan via Aplikasi HP</span>
              </button>
            )}

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#3D7B2B] hover:bg-[#316322] text-white text-xs font-semibold transition-colors ${
                canNativeShare ? '' : 'sm:col-span-2'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Kirim Link ke WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
