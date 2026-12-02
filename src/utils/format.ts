import { DriverSummary, SaleEntry } from '../types/sales';

export const STORAGE_KEY = 'md_wood_chiper_sales_v1';
export const LAST_PRICE_KEY = 'md_wood_chiper_last_price_v1';
export const SEED_FLAG_KEY = 'md_wood_chiper_seeded_v1';

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMonthPrefix(dateISO: string = getTodayISO()): string {
  return dateISO.slice(0, 7);
}

export function offsetDateISO(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatRupiah(amount: number): string {
  if (!Number.isFinite(amount)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatNumberID(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

export function formatKg(kg: number): string {
  return `${formatNumberID(kg, 2)} kg`;
}

export function formatTon(kg: number): string {
  const ton = kg / 1000;
  return `${formatNumberID(ton, 2)} ton`;
}

export function formatTanggalID(dateISO: string): string {
  if (!dateISO) return '-';
  const parts = dateISO.split('-');
  if (parts.length !== 3) return dateISO;
  const [year, month, day] = parts.map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return dateISO;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatTanggalLengkapID(dateISO: string): string {
  if (!dateISO) return '-';
  const parts = dateISO.split('-');
  if (parts.length !== 3) return dateISO;
  const [year, month, day] = parts.map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return dateISO;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatBulanID(monthPrefix: string): string {
  if (!monthPrefix || !monthPrefix.includes('-')) return monthPrefix || '-';
  const [year, month] = monthPrefix.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  if (Number.isNaN(date.getTime())) return monthPrefix;
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function generateNotaNumber(existingCount: number, dateISO: string): string {
  const compactDate = dateISO.replace(/-/g, '').slice(2); // YYMMDD
  const seq = String(existingCount + 1).padStart(3, '0');
  const suffix = Math.floor(10 + Math.random() * 90);
  return `MDW-${compactDate}-${seq}${suffix}`;
}

export function createSampleEntries(): SaleEntry[] {
  const nowISO = new Date().toISOString();
  const samples = [
    {
      tanggal: getTodayISO(),
      namaSupir: 'Pak Hendra',
      nomorPolisi: 'D 8421 XY',
      kg: 2850,
      harga: 450,
    },
    {
      tanggal: getTodayISO(),
      namaSupir: 'Kang Dedi',
      nomorPolisi: 'D 9104 AB',
      kg: 3420,
      harga: 450,
    },
    {
      tanggal: offsetDateISO(1),
      namaSupir: 'Pak Agus',
      nomorPolisi: 'Z 8732 KP',
      kg: 2600,
      harga: 475,
    },
    {
      tanggal: offsetDateISO(2),
      namaSupir: 'Mas Wahyu',
      nomorPolisi: 'D 8119 UT',
      kg: 3150,
      harga: 450,
    },
    {
      tanggal: offsetDateISO(3),
      namaSupir: 'Pak Hendra',
      nomorPolisi: 'D 8421 XY',
      kg: 2980,
      harga: 450,
    },
  ];

  return samples.map((item, idx) => ({
    id: `seed-${Date.now()}-${idx}`,
    notaNo: `MDW-${item.tanggal.replace(/-/g, '').slice(2)}-00${idx + 1}`,
    tanggal: item.tanggal,
    namaSupir: item.namaSupir,
    nomorPolisi: item.nomorPolisi,
    kg: item.kg,
    harga: item.harga,
    total: Math.round(item.kg * item.harga),
    createdAt: nowISO,
    updatedAt: nowISO,
  }));
}

export function loadSalesFromStorage(): SaleEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => ({
          ...item,
          nomorPolisi: typeof item.nomorPolisi === 'string' ? item.nomorPolisi : '',
        }));
      }
    }
    const alreadySeeded = localStorage.getItem(SEED_FLAG_KEY);
    if (!alreadySeeded) {
      const seeded = createSampleEntries();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      localStorage.setItem(SEED_FLAG_KEY, '1');
      localStorage.setItem(LAST_PRICE_KEY, '450');
      return seeded;
    }
    return [];
  } catch {
    return [];
  }
}

export function saveSalesToStorage(entries: SaleEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    localStorage.setItem(SEED_FLAG_KEY, '1');
  } catch {
    // Ignore quota errors gracefully
  }
}

export function computeDriverSummaries(entries: SaleEntry[]): DriverSummary[] {
  const map = new Map<string, DriverSummary>();

  for (const item of entries) {
    const key = item.namaSupir.trim().toLowerCase();
    const plate = (item.nomorPolisi || '').trim().toUpperCase();
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        namaSupir: item.namaSupir.trim(),
        nomorPolisiList: plate ? [plate] : [],
        jumlahRit: 1,
        totalKg: item.kg,
        totalPenjualan: item.total,
        rataHargaPerKg: item.kg > 0 ? item.total / item.kg : item.harga,
        terakhirKirim: item.tanggal,
      });
    } else {
      existing.jumlahRit += 1;
      existing.totalKg += item.kg;
      existing.totalPenjualan += item.total;
      if (plate && !existing.nomorPolisiList.includes(plate)) {
        existing.nomorPolisiList.push(plate);
      }
      existing.rataHargaPerKg =
        existing.totalKg > 0 ? existing.totalPenjualan / existing.totalKg : existing.rataHargaPerKg;
      if (item.tanggal > existing.terakhirKirim) {
        existing.terakhirKirim = item.tanggal;
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.totalPenjualan - a.totalPenjualan);
}

export function exportSalesToCSV(entries: SaleEntry[], filenamePrefix = 'MD_WOODCHIP_Penjualan'): void {
  const headers = [
    'No',
    'No. Nota',
    'Tanggal',
    'Nama Supir',
    'Nomor Polisi',
    'Berat (Kg)',
    'Harga / Kg (Rp)',
    'Total (Rp)',
  ];

  const escapeCell = (val: string | number): string => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = entries.map((entry, idx) => [
    idx + 1,
    entry.notaNo,
    entry.tanggal,
    entry.namaSupir,
    entry.nomorPolisi || '-',
    entry.kg,
    entry.harga,
    entry.total,
  ]);

  const totalKg = entries.reduce((sum, e) => sum + e.kg, 0);
  const grandTotal = entries.reduce((sum, e) => sum + e.total, 0);
  rows.push(['', '', '', 'TOTAL KESELURUHAN', '', totalKg, '', grandTotal]);

  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}_${getTodayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
