export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

type Row = Record<string, string | number | boolean | null | undefined>;

export function toCSV(rows: Row[], sep = ';'): string {
  if (!rows.length) return '';
  const cols = Array.from(rows.reduce((s, r) => { Object.keys(r).forEach((k) => s.add(k)); return s; }, new Set<string>()));
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return '';
    let s = typeof v === 'number' ? String(v) : String(v);
    // neutraliza fórmulas em planilhas (CSV injection)
    if (/^[=+\-@]/.test(s) && typeof v !== 'number') s = "'" + s;
    return /[";\n\r]/.test(s) || s.includes(sep) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(sep), ...rows.map((r) => cols.map((c) => esc(r[c])).join(sep))].join('\r\n');
}

export function downloadCSV(rows: Row[], filename: string) {
  downloadBlob(new Blob(['\ufeff' + toCSV(rows)], { type: 'text/csv;charset=utf-8' }), filename);
}

export function downloadJSON(data: unknown, filename: string) {
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), filename);
}

export async function downloadXLSX(rows: Row[], filename: string) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const cols = Array.from(rows.reduce((s, r) => { Object.keys(r).forEach((k) => s.add(k)); return s; }, new Set<string>()));
  const data: any[] = [
    cols.map((c) => ({ value: c, fontWeight: 'bold' })),
    ...rows.map((r) => cols.map((c) => {
      const v = r[c];
      if (v === null || v === undefined || v === '') return null;
      return { value: typeof v === 'number' ? v : String(v), type: typeof v === 'number' ? Number : String };
    })),
  ];
  const blob = await writeXlsxFile(data).toBlob();
  downloadBlob(blob, filename);
}

export function readFileAsDataURL(file: File | Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}
