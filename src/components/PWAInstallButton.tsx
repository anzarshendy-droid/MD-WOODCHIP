import React, { useState } from 'react';
import { Download, MonitorSmartphone, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonLabel = isInstallable
    ? 'Instal Aplikasi'
    : isIOS
      ? 'Pasang di iPad/iOS'
      : isAndroid
        ? 'Pasang di Android'
        : 'Instal Aplikasi';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-1.5 rounded-xl font-semibold transition-colors whitespace-nowrap shrink-0 ${
          isInstallable
            ? 'bg-[#3D7B2B] hover:bg-[#316322] text-white'
            : 'bg-emerald-50 hover:bg-emerald-100 text-[#2E5E20] border border-emerald-200'
        } ${compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'}`}
        title="Pasang aplikasi MD WOODCHIP di perangkat ini"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{compact ? 'Instal' : buttonLabel}</span>
      </button>

      {showGuide && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#0F3566]/10 text-[#0F3566] flex items-center justify-center">
                  <MonitorSmartphone className="w-4 h-4" />
                </div>
                <h3 id="pwa-guide-title" className="text-sm font-bold text-[#0F3566]">
                  {isIOS ? 'Pasang di iPad / iPhone' : 'Pasang Aplikasi MD WOODCHIP'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                aria-label="Tutup panduan instalasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-600 leading-relaxed">
              {isIOS ? (
                <div className="space-y-3">
                  <p className="font-medium text-slate-800">
                    Agar tampil seperti aplikasi penuh di layar utama iPad atau iPhone:
                  </p>
                  <ol className="space-y-2.5 list-decimal list-inside text-slate-700">
                    <li>
                      Buka aplikasi ini di browser <strong>Safari</strong>.
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span>2. Ketuk ikon</span>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-semibold text-slate-800">
                        <Share className="w-3 h-3" /> Bagikan
                      </span>
                      <span>di bilah Safari.</span>
                    </li>
                    <li>
                      Pilih menu <strong>Tambah ke Layar Utama</strong> (<em>Add to Home Screen</em>), lalu ketuk <strong>Tambah</strong>.
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                    <p className="font-semibold text-[#0F3566] flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-[#3D7B2B]" />
                      Di HP Android (Google Chrome):
                    </p>
                    <p className="text-slate-600">
                      Buka link aplikasi di Chrome Android, ketuk menu titik tiga (<strong>⋮</strong>) di pojok kanan atas, lalu pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                    <p className="font-semibold text-[#0F3566]">Di iPad (Safari) & Laptop (Chrome / Edge):</p>
                    <p className="text-slate-600">
                      Di iPad Safari pilih ikon <strong>Bagikan → Tambah ke Layar Utama</strong>. Di Laptop Chrome/Edge klik ikon <strong>Instal</strong> di sisi kanan kolom alamat browser.
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2.5 rounded-xl bg-[#0F3566] hover:bg-[#0B274D] text-white text-xs font-semibold transition-colors"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
