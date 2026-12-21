// Format angka & tanggal. Tanggal pesanan disimpan sebagai 'YYYY-MM-DD' (zona Asia/Jakarta).

export function rupiah(n: number): string {
  const s = String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return (n < 0 ? '-Rp' : 'Rp') + s
}

function keDate(tanggal: string): Date {
  return new Date(tanggal + 'T00:00:00Z')
}

const fmtPanjang = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const fmtPendek = new Intl.DateTimeFormat('id-ID', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})
const fmtBulan = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const fmtHariIni = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export const formatTanggal = (tanggal: string) => fmtPanjang.format(keDate(tanggal))
export const formatTanggalPendek = (tanggal: string) => fmtPendek.format(keDate(tanggal))
export const formatBulan = (tanggal: string) => fmtBulan.format(keDate(tanggal))
export const formatJam = (jam: string) => jam.slice(0, 5)

/** Tanggal hari ini di Asia/Jakarta, format YYYY-MM-DD. */
export function hariIniJakarta(now: Date = new Date()): string {
  return fmtHariIni.format(now)
}

export function tambahHari(tanggal: string, n: number): string {
  const d = keDate(tanggal)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
