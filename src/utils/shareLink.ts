import { SaleEntry } from '../types/sales';

interface CompactSaleItem {
  id: string;
  n: string;
  t: string;
  s: string;
  p: string;
  k: number;
  h: number;
  tot: number;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(base64Url: string): string {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4;
  const padded = pad ? base64 + '='.repeat(4 - pad) : base64;
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function getShareableAppUrl(): string {
  if (typeof window === 'undefined') return '';
  const origin = window.location.origin;
  if (origin.includes('ais-dev-')) {
    return origin.replace('ais-dev-', 'ais-pre-');
  }
  return origin;
}

export function encodeSalesSharePayload(entries: SaleEntry[]): string {
  const compact: CompactSaleItem[] = entries.slice(0, 120).map((item) => ({
    id: item.id,
    n: item.notaNo,
    t: item.tanggal,
    s: item.namaSupir,
    p: item.nomorPolisi || '',
    k: item.kg,
    h: item.harga,
    tot: item.total,
  }));
  return toBase64Url(JSON.stringify(compact));
}

export function decodeSalesSharePayload(hash: string): SaleEntry[] | null {
  try {
    if (!hash || !hash.includes('sync=')) return null;
    const rawParam = hash.replace(/^#/, '');
    const params = new URLSearchParams(rawParam);
    const encoded = params.get('sync');
    if (!encoded) return null;

    const json = fromBase64Url(encoded);
    const parsed = JSON.parse(json) as unknown;
    if (!Array.isArray(parsed)) return null;

    const nowISO = new Date().toISOString();
    const entries: SaleEntry[] = parsed
      .filter(
        (item): item is CompactSaleItem =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as CompactSaleItem).n === 'string' &&
          typeof (item as CompactSaleItem).t === 'string' &&
          typeof (item as CompactSaleItem).s === 'string' &&
          typeof (item as CompactSaleItem).k === 'number' &&
          typeof (item as CompactSaleItem).h === 'number' &&
          typeof (item as CompactSaleItem).tot === 'number'
      )
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id ? item.id : `sync-${Date.now()}-${idx}`,
        notaNo: item.n,
        tanggal: item.t,
        namaSupir: item.s,
        nomorPolisi: typeof item.p === 'string' ? item.p : '',
        kg: item.k,
        harga: item.h,
        total: item.tot,
        createdAt: nowISO,
        updatedAt: nowISO,
      }));

    return entries.length > 0 ? entries : null;
  } catch {
    return null;
  }
}
