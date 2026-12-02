import { formatNumberID, formatRupiah, formatTanggalLengkapID } from './format';
import { saveDataUrlFile } from './nativeFileDownload';
import { BRAND_LOGO_URL } from './pdfExport';

export interface CustomNotaExportData {
  notaNo: string;
  tanggal: string;
  kepada: string;
  namaSupir: string;
  nomorPolisi: string;
  pembayaran: string;
  potongan: number;
  keterangan: string;
  items: { keterangan: string; kg: number; harga: number; subtotal: number }[];
  subtotal: number;
  grandTotal: number;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || !words[0]) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export async function exportCustomNotaToJPG(nota: CustomNotaExportData): Promise<void> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts if font loading throws
    }
  }

  const width = 1200;
  const padX = 56;
  const padTop = 48;
  const contentW = width - padX * 2;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) return;

  // Measure wrapped item descriptions and optional keterangan
  mCtx.font = '500 22px "DM Sans", system-ui, sans-serif';
  const descColW = 400;
  const itemLayouts = nota.items.map((item) => {
    const descLines = wrapTextLines(mCtx, item.keterangan || 'Serbuk Kayu', descColW);
    const rowH = Math.max(54, descLines.length * 30 + 24);
    return { item, descLines, rowH };
  });

  mCtx.font = '400 21px "DM Sans", system-ui, sans-serif';
  const ketLines = nota.keterangan.trim()
    ? wrapTextLines(mCtx, `Keterangan: ${nota.keterangan.trim()}`, contentW)
    : [];

  // Calculate exact nota height (compact receipt proportions, no wasted blank space)
  const headerH = 122;
  const infoH = 104;
  const tableHeadH = 54;
  const rowsH = itemLayouts.reduce((sum, r) => sum + r.rowH, 0);
  const footerRowsH = nota.potongan > 0 ? 54 + 48 + 64 : 64;
  const ketH = ketLines.length > 0 ? ketLines.length * 30 + 28 : 0;
  const sigH = 178;
  const padBottom = 46;

  const height =
    padTop + headerH + infoH + 24 + tableHeadH + rowsH + footerRowsH + ketH + sigH + padBottom;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Crisp white nota paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Subtle outer border frame like a physical nota sheet
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, width - 24, height - 24);

  let y = padTop;

  // 1. Header: Logo + MD WOODCHIP + Address + Nota Meta
  const logoImg = await loadImage(BRAND_LOGO_URL);
  let brandTextX = padX;
  if (logoImg && logoImg.naturalHeight > 0) {
    const logoH = 82;
    const logoW = logoH * (logoImg.naturalWidth / logoImg.naturalHeight);
    ctx.drawImage(logoImg, padX, y, logoW, logoH);
    brandTextX = padX + logoW + 20;
  }

  ctx.textBaseline = 'alphabetic';
  ctx.font = 'italic 800 34px "Exo 2", system-ui, sans-serif';
  ctx.fillStyle = '#0F3566';
  ctx.fillText('MD ', brandTextX, y + 34);
  const mdW = ctx.measureText('MD ').width;
  ctx.fillStyle = '#3D7B2B';
  ctx.fillText('WOODCHIP', brandTextX + mdW, y + 34);

  ctx.font = '400 20px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#475569';
  const addressLines = wrapTextLines(
    ctx,
    'Jl. Sindangsari, Kec.Cimerak, Kab.Pangandaran, Jawa Barat 46935',
    width - brandTextX - padX - 280
  );
  addressLines.forEach((line, i) => {
    ctx.fillText(line, brandTextX, y + 66 + i * 26);
  });

  // Right side Nota metadata
  ctx.textAlign = 'right';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillStyle = '#0F3566';
  ctx.fillText(nota.notaNo || '-', width - padX, y + 28);

  ctx.font = '400 20px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText(formatTanggalLengkapID(nota.tanggal), width - padX, y + 58);

  ctx.font = '700 20px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText(`Status: ${nota.pembayaran}`, width - padX, y + 86);
  ctx.textAlign = 'left';

  // Header divider
  y += headerH - 12;
  ctx.strokeStyle = '#0F3566';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(width - padX, y);
  ctx.stroke();

  // 2. Recipient & Driver Info
  y += 32;
  ctx.font = '400 19px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#64748B';
  ctx.fillText('Kepada', padX, y);

  ctx.textAlign = 'right';
  ctx.fillText('Supir & Nomor Polisi', width - padX, y);

  y += 32;
  ctx.textAlign = 'left';
  ctx.font = '700 22px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0F172A';
  ctx.fillText(nota.kepada.trim() || 'Pelanggan Umum', padX, y);

  ctx.textAlign = 'right';
  const plateText = nota.nomorPolisi.trim().toUpperCase() || '-';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = '#0F3566';
  const plateW = ctx.measureText(plateText).width;
  ctx.fillText(plateText, width - padX, y);

  ctx.font = '700 22px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0F172A';
  ctx.fillText(`${nota.namaSupir.trim() || '-'} · `, width - padX - plateW, y);
  ctx.textAlign = 'left';

  y += 28;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(width - padX, y);
  ctx.stroke();

  // 3. Items Table
  y += 28;
  const colNoX = padX + 32;
  const colKetX = padX + 80;
  const colKgRightX = padX + 670;
  const colHargaRightX = padX + 865;
  const colJumlahRightX = width - padX - 18;

  // Table header bar
  ctx.fillStyle = '#0F3566';
  ctx.beginPath();
  ctx.roundRect(padX, y, contentW, tableHeadH, [10, 10, 0, 0]);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px "DM Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('No', colNoX, y + 34);
  ctx.textAlign = 'left';
  ctx.fillText('Keterangan', colKetX, y + 34);
  ctx.textAlign = 'right';
  ctx.fillText('Kg', colKgRightX, y + 34);
  ctx.fillText('Harga/Kg', colHargaRightX, y + 34);
  ctx.fillText('Jumlah', colJumlahRightX, y + 34);
  ctx.textAlign = 'left';

  y += tableHeadH;

  // Table rows
  itemLayouts.forEach(({ item, descLines, rowH }, idx) => {
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, y + rowH);
    ctx.lineTo(width - padX, y + rowH);
    ctx.stroke();

    const textY = y + 34;
    ctx.textAlign = 'center';
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.fillStyle = '#64748B';
    ctx.fillText(String(idx + 1), colNoX, textY);

    ctx.textAlign = 'left';
    ctx.font = '500 22px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#0F172A';
    descLines.forEach((line, lIdx) => {
      ctx.fillText(line, colKetX, textY + lIdx * 30);
    });

    ctx.textAlign = 'right';
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.fillStyle = '#334155';
    ctx.fillText(`${formatNumberID(item.kg)} kg`, colKgRightX, textY);
    ctx.fillText(formatRupiah(item.harga), colHargaRightX, textY);

    ctx.font = '700 21px "JetBrains Mono", monospace';
    ctx.fillStyle = '#0F172A';
    ctx.fillText(formatRupiah(item.subtotal), colJumlahRightX, textY);
    ctx.textAlign = 'left';

    y += rowH;
  });

  // Table footer
  const totalKg = nota.items.reduce((sum, i) => sum + i.kg, 0);

  if (nota.potongan > 0) {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(padX, y, contentW, 54);
    ctx.font = '700 20px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText('SUBTOTAL', padX + 18, y + 34);
    ctx.textAlign = 'right';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(`${formatNumberID(totalKg)} kg`, colKgRightX, y + 34);
    ctx.fillStyle = '#0F172A';
    ctx.fillText(formatRupiah(nota.subtotal), colJumlahRightX, y + 34);
    ctx.textAlign = 'left';
    y += 54;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(padX, y, contentW, 48);
    ctx.font = '600 20px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#B91C1C';
    ctx.fillText('POTONGAN', padX + 18, y + 31);
    ctx.textAlign = 'right';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(`- ${formatRupiah(nota.potongan)}`, colJumlahRightX, y + 31);
    ctx.textAlign = 'left';
    y += 48;

    ctx.fillStyle = '#F0F7ED';
    ctx.fillRect(padX, y, contentW, 64);
    ctx.strokeStyle = '#0F3566';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(width - padX, y);
    ctx.stroke();

    ctx.font = '700 22px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#0F3566';
    ctx.fillText('TOTAL AKHIR', padX + 18, y + 40);
    ctx.textAlign = 'right';
    ctx.font = '700 25px "JetBrains Mono", monospace';
    ctx.fillStyle = '#3D7B2B';
    ctx.fillText(formatRupiah(nota.grandTotal), colJumlahRightX, y + 40);
    ctx.textAlign = 'left';
    y += 64;
  } else {
    ctx.fillStyle = '#F0F7ED';
    ctx.fillRect(padX, y, contentW, 64);
    ctx.strokeStyle = '#0F3566';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(width - padX, y);
    ctx.stroke();

    ctx.font = '700 22px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#0F3566';
    ctx.fillText('TOTAL KESELURUHAN', padX + 18, y + 40);
    ctx.textAlign = 'right';
    ctx.font = '700 21px "JetBrains Mono", monospace';
    ctx.fillText(`${formatNumberID(totalKg)} kg`, colKgRightX, y + 40);
    ctx.font = '700 25px "JetBrains Mono", monospace';
    ctx.fillStyle = '#3D7B2B';
    ctx.fillText(formatRupiah(nota.grandTotal), colJumlahRightX, y + 40);
    ctx.textAlign = 'left';
    y += 64;
  }

  // 4. Optional Keterangan
  if (ketLines.length > 0) {
    y += 32;
    ctx.font = '400 20px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#475569';
    ketLines.forEach((line, idx) => {
      ctx.fillText(line, padX, y + idx * 30);
    });
    y += ketLines.length * 30;
  }

  // 5. Signature block
  y += 58;
  const sigCenterX = width - padX - 130;
  ctx.textAlign = 'center';
  ctx.font = '400 20px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('Hormat Kami,', sigCenterX, y);

  y += 86;
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sigCenterX - 120, y);
  ctx.lineTo(sigCenterX + 120, y);
  ctx.stroke();

  y += 28;
  ctx.font = '700 21px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0F3566';
  ctx.fillText('MD WOODCHIP', sigCenterX, y);

  // Download crisp JPEG file (browser download or native Android APK share/save)
  const safeNotaNo = (nota.notaNo || 'Nota').replace(/[^a-zA-Z0-9_-]/g, '_');
  const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
  await saveDataUrlFile(dataUrl, `Nota_${safeNotaNo}.jpg`, `Nota ${nota.notaNo}`);
}
