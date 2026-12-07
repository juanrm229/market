/** Serial tanggal Google Sheets → ISO (aman dipakai di klien; tanpa mesin rumus). */
export function serialToIsoLite(n: number | null | undefined): string | null {
  if (n === null || n === undefined || n < 20000 || n > 80000) return null;
  return new Date((n - 25569) * 86400_000).toISOString().slice(0, 10);
}
