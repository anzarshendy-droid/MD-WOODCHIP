export type ActiveView = 'ledger' | 'nota' | 'rekapan' | 'reports';

export type DateFilterPreset = 'all' | 'today' | 'month' | 'custom';

export type SortField = 'tanggal' | 'namaSupir' | 'nomorPolisi' | 'kg' | 'harga' | 'total';
export type SortDirection = 'asc' | 'desc';

export interface SaleEntry {
  id: string;
  notaNo: string;
  tanggal: string; // YYYY-MM-DD
  namaSupir: string;
  nomorPolisi: string;
  kg: number;
  harga: number;
  total: number;
  createdAt: string;
  updatedAt: string;
}

export interface SaleFormInput {
  tanggal: string;
  namaSupir: string;
  nomorPolisi: string;
  kg: string;
  harga: string;
  total: string;
  manualTotal: boolean;
}

export interface DriverSummary {
  namaSupir: string;
  nomorPolisiList: string[];
  jumlahRit: number;
  totalKg: number;
  totalPenjualan: number;
  rataHargaPerKg: number;
  terakhirKirim: string;
}

export interface NotaLineItem {
  id: string;
  keterangan: string;
  kg: number;
  harga: number;
  subtotal: number;
}

export interface CustomNotaPayload {
  notaNo: string;
  tanggal: string;
  kepada: string;
  namaSupir: string;
  nomorPolisi: string;
  pembayaran: 'Lunas' | 'Tempo' | 'DP';
  catatan: string;
  items: NotaLineItem[];
  grandTotal: number;
}
