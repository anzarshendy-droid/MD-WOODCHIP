import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { SaleEntry } from '../types/sales';
import {
  formatNumberID,
  formatRupiah,
  formatTanggalID,
  formatTanggalLengkapID,
  formatTon,
  getTodayISO,
} from './format';
import { saveDataUrlFile } from './nativeFileDownload';

export const BRAND_LOGO_URL = `${import.meta.env.BASE_URL}assets/aistudio/783b6677-ed23-4b3f-8d8d-722f03eacf89_2a9e6e5d.jpeg`;

const NAVY_RGB: [number, number, number] = [15, 53, 102]; // #0F3566
const GREEN_RGB: [number, number, number] = [61, 123, 43]; // #3D7B2B

async function loadLogoDataUrl(): Promise<{ dataUrl: string; aspectRatio: number } | null> {
  try {
    const response = await fetch(BRAND_LOGO_URL);
    if (!response.ok) return null;
    const blob = await response.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    const aspectRatio = await new Promise<number>((resolve) => {
      const img = new Image();
      img.onload = () => {
        resolve(img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1.5);
      };
      img.onerror = () => resolve(1.5);
      img.src = dataUrl;
    });

    return { dataUrl, aspectRatio };
  } catch {
    return null;
  }
}

async function addCorporateHeader(
  doc: jsPDF,
  title: string,
  subtitle: string
): Promise<number> {
  const pageWidth = doc.internal.pageSize.getWidth();
  const logo = await loadLogoDataUrl();

  let textStartX = 14;
  if (logo) {
    const logoH = 18;
    const logoW = logoH * logo.aspectRatio;
    doc.addImage(logo.dataUrl, 'JPEG', 14, 11, logoW, logoH);
    textStartX = 14 + logoW + 6;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...NAVY_RGB);
  doc.text('MD WOODCHIP', textStartX, 17);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...GREEN_RGB);
  doc.text(title, textStartX, 23);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90, 102, 118);
  doc.text(subtitle, textStartX, 28);

  doc.setFontSize(8);
  doc.text(`Dicetak: ${formatTanggalLengkapID(getTodayISO())}`, pageWidth - 14, 17, {
    align: 'right',
  });

  doc.setDrawColor(...NAVY_RGB);
  doc.setLineWidth(0.6);
  doc.line(14, 33, pageWidth - 14, 33);

  return 39;
}

export async function exportSalesToPDF(
  entries: SaleEntry[],
  periodLabel = 'Semua Data Penjualan',
  filenamePrefix = 'MD_WOODCHIP_Penjualan'
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const startY = await addCorporateHeader(
    doc,
    'Laporan Penjualan Serbuk Kayu',
    `Periode / Filter: ${periodLabel}`
  );

  const totalKg = entries.reduce((sum, e) => sum + e.kg, 0);
  const totalRp = entries.reduce((sum, e) => sum + e.total, 0);
  const avgHarga = totalKg > 0 ? totalRp / totalKg : 0;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(
    `Total Pengiriman: ${entries.length} rit   |   Total Berat: ${formatNumberID(totalKg)} kg (${formatTon(totalKg)})   |   Total Nilai: ${formatRupiah(totalRp)}`,
    14,
    startY
  );

  autoTable(doc, {
    startY: startY + 5,
    head: [['No', 'Tanggal', 'No. Nota', 'Nama Supir', 'No. Polisi', 'Kg', 'Harga/Kg', 'Total (Rp)']],
    body: entries.map((e, idx) => [
      String(idx + 1),
      formatTanggalID(e.tanggal),
      e.notaNo,
      e.namaSupir,
      e.nomorPolisi || '-',
      formatNumberID(e.kg),
      formatRupiah(e.harga),
      formatRupiah(e.total),
    ]),
    foot: [
      [
        '',
        'TOTAL',
        `${entries.length} rit`,
        '',
        '',
        `${formatNumberID(totalKg)} kg`,
        avgHarga > 0 ? formatRupiah(avgHarga) : '-',
        formatRupiah(totalRp),
      ],
    ],
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: NAVY_RGB,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: NAVY_RGB,
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 23 },
      2: { cellWidth: 28 },
      4: { cellWidth: 22 },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
    },
  });

  doc.save(`${filenamePrefix}_${getTodayISO()}.pdf`);
}

export interface RecapPDFOptions {
  title: string;
  periodLabel: string;
  headers: string[];
  rows: string[][];
  footerRow: string[];
  rightAlignCols: number[];
  summaryLine: string;
  filenamePrefix?: string;
}

export async function exportRecapToPDF(options: RecapPDFOptions): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const startY = await addCorporateHeader(doc, options.title, `Periode: ${options.periodLabel}`);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(options.summaryLine, 14, startY);

  const columnStyles: Record<number, { halign?: 'left' | 'center' | 'right'; cellWidth?: number }> = {
    0: { halign: 'center', cellWidth: 10 },
  };
  options.rightAlignCols.forEach((colIdx) => {
    columnStyles[colIdx] = { halign: 'right' };
  });

  autoTable(doc, {
    startY: startY + 5,
    head: [options.headers],
    body: options.rows,
    foot: [options.footerRow],
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.6,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: NAVY_RGB,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: NAVY_RGB,
      fontStyle: 'bold',
    },
    columnStyles,
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 180;
  const pageHeight = doc.internal.pageSize.getHeight();
  const sigY = finalY + 14;
  if (sigY + 26 < pageHeight) {
    const pageWidth = doc.internal.pageSize.getWidth();
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Disusun Oleh,', 45, sigY, { align: 'center' });
    doc.text('Mengetahui,', pageWidth - 45, sigY, { align: 'center' });
    doc.line(23, sigY + 18, 67, sigY + 18);
    doc.line(pageWidth - 67, sigY + 18, pageWidth - 23, sigY + 18);
    doc.setTextColor(15, 23, 42);
    doc.text('Bagian Administrasi', 45, sigY + 23, { align: 'center' });
    doc.text('Pimpinan MD WOODCHIP', pageWidth - 45, sigY + 23, { align: 'center' });
  }

  doc.save(`${options.filenamePrefix || 'MD_WOODCHIP_Rekapan'}_${getTodayISO()}.pdf`);
}

export async function exportReceiptToPDF(entry: SaleEntry): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const logo = await loadLogoDataUrl();

  let cursorY = 12;
  if (logo) {
    const logoH = 20;
    const logoW = logoH * logo.aspectRatio;
    doc.addImage(logo.dataUrl, 'JPEG', (pageWidth - logoW) / 2, cursorY, logoW, logoH);
    cursorY += logoH + 5;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...NAVY_RGB);
  doc.text('MD WOODCHIP', pageWidth / 2, cursorY, { align: 'center' });
  cursorY += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Nota Penjualan & Timbangan Serbuk Kayu', pageWidth / 2, cursorY, { align: 'center' });
  cursorY += 5;

  doc.setDrawColor(203, 213, 225);
  doc.line(14, cursorY, pageWidth - 14, cursorY);
  cursorY += 8;

  const drawRow = (label: string, value: string, bold = false) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text(label, 14, cursorY);

    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(value, pageWidth - 14, cursorY, { align: 'right' });
    cursorY += 7;
  };

  drawRow('No. Nota', entry.notaNo, true);
  drawRow('Tanggal', formatTanggalLengkapID(entry.tanggal));
  drawRow('Nama Supir', entry.namaSupir, true);
  drawRow('Nomor Polisi', entry.nomorPolisi || '-', true);

  cursorY += 2;
  doc.line(14, cursorY, pageWidth - 14, cursorY);
  cursorY += 8;

  drawRow('Berat Serbuk (Kg)', `${formatNumberID(entry.kg)} kg`);
  drawRow('Harga Satuan / Kg', formatRupiah(entry.harga));

  cursorY += 2;
  doc.setDrawColor(...NAVY_RGB);
  doc.setLineWidth(0.5);
  doc.line(14, cursorY, pageWidth - 14, cursorY);
  cursorY += 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...NAVY_RGB);
  doc.text('TOTAL BAYAR', 14, cursorY);
  doc.setTextColor(...GREEN_RGB);
  doc.setFontSize(13);
  doc.text(formatRupiah(entry.total), pageWidth - 14, cursorY, { align: 'right' });

  cursorY += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Bagian Timbangan,', pageWidth - 36, cursorY, { align: 'center' });

  cursorY += 18;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(pageWidth - 56, cursorY, pageWidth - 16, cursorY);

  cursorY += 5;
  doc.setTextColor(15, 23, 42);
  doc.text('MD WOODCHIP', pageWidth - 36, cursorY, { align: 'center' });

  doc.save(`Nota_${entry.notaNo}.pdf`);
}

export async function exportCustomNotaToPDF(nota: {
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
}): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const logo = await loadLogoDataUrl();

  let headerTextX = 14;
  if (logo) {
    const logoH = 20;
    const logoW = logoH * logo.aspectRatio;
    doc.addImage(logo.dataUrl, 'JPEG', 14, 12, logoW, logoH);
    headerTextX = 14 + logoW + 6;
  }

  doc.setFont('helvetica', 'boldoblique');
  doc.setFontSize(17);
  doc.setTextColor(...NAVY_RGB);
  doc.text('MD ', headerTextX, 20);
  const mdWidth = doc.getTextWidth('MD ');
  doc.setTextColor(...GREEN_RGB);
  doc.text('WOODCHIP', headerTextX + mdWidth, 20);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Jl. Sindangsari, Kec.Cimerak, Kab.Pangandaran, Jawa Barat 46935',
    headerTextX,
    26,
    { maxWidth: pageWidth - headerTextX - 58 }
  );

  // Right side Nota metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...NAVY_RGB);
  doc.text(`No: ${nota.notaNo}`, pageWidth - 14, 18, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(formatTanggalLengkapID(nota.tanggal), pageWidth - 14, 24, { align: 'right' });
  doc.text(`Status: ${nota.pembayaran}`, pageWidth - 14, 29, { align: 'right' });

  doc.setDrawColor(...NAVY_RGB);
  doc.setLineWidth(0.7);
  doc.line(14, 36, pageWidth - 14, 36);

  // Recipient & Driver block
  let infoY = 43;
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('Kepada:', 14, infoY);
  doc.text('Supir / Pengangkut:', pageWidth / 2 + 4, infoY);

  infoY += 5;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(nota.kepada.trim() || 'Pelanggan Umum', 14, infoY);
  doc.text(
    `${nota.namaSupir || '-'} (${nota.nomorPolisi || '-'})`,
    pageWidth / 2 + 4,
    infoY
  );

  const totalKg = nota.items.reduce((sum, item) => sum + item.kg, 0);
  const footerRows: string[][] =
    nota.potongan > 0
      ? [
          ['', 'SUBTOTAL', `${formatNumberID(totalKg)} kg`, '', formatRupiah(nota.subtotal)],
          ['', 'POTONGAN', '', '', `- ${formatRupiah(nota.potongan)}`],
          ['', 'TOTAL AKHIR', '', '', formatRupiah(nota.grandTotal)],
        ]
      : [['', 'TOTAL KESELURUHAN', `${formatNumberID(totalKg)} kg`, '', formatRupiah(nota.grandTotal)]];

  autoTable(doc, {
    startY: infoY + 8,
    head: [['No', 'Keterangan Barang', 'Berat (Kg)', 'Harga / Kg', 'Jumlah (Rp)']],
    body: nota.items.map((item, idx) => [
      String(idx + 1),
      item.keterangan || 'Serbuk Kayu',
      `${formatNumberID(item.kg)} kg`,
      formatRupiah(item.harga),
      formatRupiah(item.subtotal),
    ]),
    foot: footerRows,
    theme: 'grid',
    styles: {
      fontSize: 9.5,
      cellPadding: 3,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: NAVY_RGB,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [240, 247, 237],
      textColor: NAVY_RGB,
      fontStyle: 'bold',
      fontSize: 10,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      2: { halign: 'right', cellWidth: 32 },
      3: { halign: 'right', cellWidth: 34 },
      4: { halign: 'right', cellWidth: 40 },
    },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  let nextY = finalY + 8;

  if (nota.keterangan.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Keterangan: ${nota.keterangan.trim()}`, 14, nextY);
    nextY += 10;
  } else {
    nextY += 6;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Hormat Kami,', pageWidth - 45, nextY, { align: 'center' });

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(pageWidth - 68, nextY + 20, pageWidth - 22, nextY + 20);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('MD WOODCHIP', pageWidth - 45, nextY + 25, { align: 'center' });

  const safeNotaNo = (nota.notaNo || 'Nota').replace(/[^a-zA-Z0-9_-]/g, '_');
  const dataUri = doc.output('datauristring');
  await saveDataUrlFile(dataUri, `Nota_${safeNotaNo}.pdf`, `Nota ${nota.notaNo}`);
}

