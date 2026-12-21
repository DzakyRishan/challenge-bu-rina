// Sesuai tabel `orders` di PRD bagian 7.
export const STATUS = ['Menunggu DP', 'Diproses', 'Siap', 'Dalam Pengantaran', 'Selesai', 'Batal'] as const
export type Status = (typeof STATUS)[number]

export const JENIS = ['Custom', 'Ready'] as const
export type Jenis = (typeof JENIS)[number]

export const PENGAMBILAN = ['Ambil Sendiri', 'Kurir Toko', 'Kurir Instan'] as const
export type Pengambilan = (typeof PENGAMBILAN)[number]

export interface Order {
  id: string
  nama: string
  no_hp: string
  jenis: Jenis
  rincian: string
  tulisan: string | null
  rasa: string | null
  ukuran: string | null
  tema: string | null
  tanggal: string // YYYY-MM-DD
  jam: string // HH:MM:SS
  pengambilan: Pengambilan
  alamat: string | null
  total: number
  dibayar: number
  bukti_url: string | null
  status: Status
  rekap_dikonfirmasi: boolean
  selesai_at: string | null
  created_at: string
}
