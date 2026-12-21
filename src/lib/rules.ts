// Aturan bisnis PRD bagian 4 & teks WhatsApp bagian 6. Fungsi murni (mudah dites).
import type { Jenis, Order, Pengambilan, Status } from '../types.ts'
import { formatJam, formatTanggal, hariIniJakarta, rupiah, tambahHari } from './format.ts'

// ---------- R6: label bayar ----------
export type LabelBayar = 'Belum Bayar' | 'DP Kurang' | 'DP' | 'Lunas'

export function labelBayar(total: number, dibayar: number): LabelBayar {
  if (dibayar <= 0) return 'Belum Bayar'
  if (dibayar * 2 < total) return 'DP Kurang'
  if (dibayar < total) return 'DP'
  return 'Lunas'
}

export const sisaTagihan = (o: Pick<Order, 'total' | 'dibayar'>) => Math.max(0, o.total - o.dibayar)
export const sudahLunas = (o: Pick<Order, 'total' | 'dibayar'>) => o.dibayar >= o.total
/** R2: minimal dibayar agar boleh "Diproses" (dibayar * 2 >= total). */
export const minimalDp = (total: number) => Math.ceil(total / 2)

// ---------- R1–R4: tombol status berikutnya ----------
export interface Aksi {
  label: string
  ke: Status
  /** Jika terisi, tombol nonaktif dan alasan ini ditampilkan. */
  alasan: string | null
  /** Tombol "Antar" membuka WhatsApp setelah update berhasil. */
  waAntar: boolean
}

export function aksiBerikut(o: Pick<Order, 'status' | 'pengambilan' | 'total' | 'dibayar'>): Aksi | null {
  const belumLunas = sudahLunas(o) ? null : `Belum lunas, sisa ${rupiah(sisaTagihan(o))}`
  switch (o.status) {
    case 'Menunggu DP': {
      const kurang = minimalDp(o.total) - o.dibayar
      return {
        label: 'Proses Pesanan',
        ke: 'Diproses',
        alasan: kurang > 0 ? `DP belum 50%, kurang ${rupiah(kurang)}` : null,
        waAntar: false,
      }
    }
    case 'Diproses':
      return { label: 'Tandai Siap', ke: 'Siap', alasan: null, waAntar: false }
    case 'Siap':
      return o.pengambilan === 'Ambil Sendiri'
        ? { label: 'Tandai Selesai', ke: 'Selesai', alasan: belumLunas, waAntar: false }
        : { label: 'Antar', ke: 'Dalam Pengantaran', alasan: belumLunas, waAntar: true }
    case 'Dalam Pengantaran':
      return { label: 'Tandai Selesai', ke: 'Selesai', alasan: belumLunas, waAntar: false }
    default:
      return null
  }
}

export const bisaBatal = (status: Status) => status !== 'Selesai' && status !== 'Batal'

// ---------- Form ----------
export function normalisasiHp(input: string): string {
  let s = input.replace(/[\s\-().]/g, '')
  if (s.startsWith('+')) s = s.slice(1)
  if (s.startsWith('08')) s = '62' + s.slice(1)
  return s
}

export const hpValid = (hp: string) => /^62[0-9]{8,13}$/.test(hp)

/** R5: Custom minimal H-3 (Asia/Jakarta). Mengembalikan pesan galat atau null. */
export function cekTanggalCustom(tanggal: string, hariIni: string = hariIniJakarta()): string | null {
  const min = tambahHari(hariIni, 3)
  return tanggal < min ? `Pesanan Custom minimal H-3, paling cepat ${formatTanggal(min)}` : null
}

export interface Isian {
  nama: string
  no_hp: string
  jenis: Jenis | ''
  rincian: string
  tulisan: string
  rasa: string
  ukuran: string
  tema: string
  tanggal: string
  jam: string
  pengambilan: Pengambilan | ''
  alamat: string
  total: string
  dibayar: string
}

export type Galat = Partial<Record<keyof Isian | 'bukti', string>>

const bilBulat = (s: string) => /^\d+$/.test(s.trim())

/** cekH3: true saat membuat pesanan, atau saat tanggal / jenis diubah. */
export function validasiIsian(i: Isian, cekH3: boolean, hariIni?: string): Galat {
  const g: Galat = {}
  if (!i.nama.trim()) g.nama = 'Nama wajib diisi'
  const hp = normalisasiHp(i.no_hp)
  if (!hp) g.no_hp = 'No HP wajib diisi'
  else if (!hpValid(hp)) g.no_hp = 'No HP tidak valid (contoh: 081234567890)'
  if (!i.jenis) g.jenis = 'Pilih jenis pesanan'
  if (!i.rincian.trim()) g.rincian = 'Rincian item dan jumlah wajib diisi'
  if (!i.tanggal) g.tanggal = 'Tanggal wajib diisi'
  else if (i.jenis === 'Custom' && cekH3) {
    const e = cekTanggalCustom(i.tanggal, hariIni)
    if (e) g.tanggal = e
  }
  if (!i.jam) g.jam = 'Jam wajib diisi'
  if (!i.pengambilan) g.pengambilan = 'Pilih cara pengambilan'
  else if (i.pengambilan !== 'Ambil Sendiri' && !i.alamat.trim()) g.alamat = 'Alamat wajib diisi untuk kurir'
  if (!i.total.trim()) g.total = 'Total wajib diisi'
  else if (!bilBulat(i.total) || Number(i.total) <= 0) g.total = 'Total harus angka bulat lebih dari 0'
  if (i.dibayar.trim() && !bilBulat(i.dibayar)) g.dibayar = 'Dibayar harus angka bulat 0 atau lebih'
  return g
}

const kosongJadiNull = (s: string) => (s.trim() ? s.trim() : null)

/** Ubah isian form menjadi baris tabel. Status TIDAK ikut (R8). */
export function kePayload(i: Isian) {
  return {
    nama: i.nama.trim(),
    no_hp: normalisasiHp(i.no_hp),
    jenis: i.jenis as Jenis,
    rincian: i.rincian.trim(),
    tulisan: kosongJadiNull(i.tulisan),
    rasa: kosongJadiNull(i.rasa),
    ukuran: kosongJadiNull(i.ukuran),
    tema: kosongJadiNull(i.tema),
    tanggal: i.tanggal,
    jam: i.jam,
    pengambilan: i.pengambilan as Pengambilan,
    alamat: kosongJadiNull(i.alamat),
    total: Number(i.total),
    dibayar: i.dibayar.trim() ? Number(i.dibayar) : 0,
  }
}

export function dariOrder(o: Order): Isian {
  return {
    nama: o.nama,
    no_hp: o.no_hp,
    jenis: o.jenis,
    rincian: o.rincian,
    tulisan: o.tulisan ?? '',
    rasa: o.rasa ?? '',
    ukuran: o.ukuran ?? '',
    tema: o.tema ?? '',
    tanggal: o.tanggal,
    jam: formatJam(o.jam),
    pengambilan: o.pengambilan,
    alamat: o.alamat ?? '',
    total: String(o.total),
    dibayar: String(o.dibayar),
  }
}

// ---------- Bagian 6: WhatsApp ----------
export function teksRekap(o: Order): string {
  const isi = (label: string, v: string | null) => (v && v.trim() ? `${label}: ${v.trim()}.` : null)
  return [
    `Halo kak ${o.nama}, mohon dicek ya: ${o.rincian}.`,
    isi('Tulisan', o.tulisan),
    isi('Rasa', o.rasa),
    isi('Ukuran', o.ukuran),
    isi('Tema', o.tema),
    `${formatTanggal(o.tanggal)} jam ${formatJam(o.jam)}, ${o.pengambilan}.`,
    isi('Alamat', o.alamat),
    `Total ${rupiah(o.total)}, sudah dibayar ${rupiah(o.dibayar)}, sisa ${rupiah(sisaTagihan(o))}.`,
    'Balas BENAR jika sesuai.',
  ]
    .filter(Boolean)
    .join(' ')
}

export const teksAntar = (o: Pick<Order, 'nama'>) => `Halo kak ${o.nama}, pesanan dalam perjalanan ya.`

export const waUrl = (noHp: string, teks: string) => `https://wa.me/${noHp}?text=${encodeURIComponent(teks)}`
