import { supabase } from './supabase.ts'
import type { Order } from '../types.ts'

export const KONFLIK = 'Data sudah berubah di HP lain. Tampilan sudah dimuat ulang, silakan cek lalu coba lagi.'

const PESAN_CONSTRAINT: Record<string, string> = {
  alamat_wajib: 'Alamat wajib diisi untuk pengiriman kurir.',
  minimal_dp: 'Pembayaran belum mencapai 50% dari total.',
  wajib_lunas: 'Pesanan harus lunas dulu.',
  antar_hanya_kurir: '"Dalam Pengantaran" hanya untuk pesanan kurir.',
  orders_no_hp_check: 'No HP tidak valid.',
  orders_total_check: 'Total harus lebih dari 0.',
  orders_dibayar_check: 'Dibayar tidak boleh negatif.',
}

/** Ubah error apa pun menjadi pesan berbahasa Indonesia. */
export function pesanError(e: unknown): string {
  const msg = (typeof e === 'object' && e && 'message' in e ? String(e.message) : String(e)) || ''
  if (msg === KONFLIK) return msg
  if ((typeof navigator !== 'undefined' && !navigator.onLine) || /failed to fetch|networkerror|load failed|network request failed/i.test(msg)) {
    return 'Tidak bisa terhubung ke server. Periksa internet lalu coba lagi.'
  }
  for (const [nama, pesan] of Object.entries(PESAN_CONSTRAINT)) {
    if (msg.includes(`"${nama}"`)) return pesan
  }
  return `Gagal: ${msg}`
}

export const MAKS_BUKTI = 2 * 1024 * 1024

export function validasiFile(f: File): string | null {
  if (!f.type.startsWith('image/')) return 'Bukti transfer harus berupa gambar'
  if (f.size > MAKS_BUKTI) return 'Ukuran gambar maksimal 2 MB'
  return null
}

/** Unggah ke bucket "bukti", kembalikan URL publik. */
export async function uploadBukti(f: File): Promise<string> {
  const err = validasiFile(f)
  if (err) throw new Error(err)
  const ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
  const path = `${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from('bukti').upload(path, f, { contentType: f.type })
  if (error) throw error
  return supabase.storage.from('bukti').getPublicUrl(path).data.publicUrl
}

export async function ambilSemua(): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .order('tanggal')
    .order('jam')
    .order('created_at')
  if (error) throw error
  return (data ?? []) as Order[]
}

export async function ambilSatu(id: string): Promise<Order | null> {
  const { data, error } = await supabase.from('orders').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data as Order | null
}

/**
 * Update satu pesanan. `jika` = syarat nilai lama (mis. status lama) agar
 * perubahan dari dua HP tidak saling menimpa. Gagal dengan KONFLIK jika tidak cocok.
 */
export async function ubahPesanan(
  id: string,
  perubahan: Partial<Order>,
  jika?: { kolom: 'status' | 'dibayar'; nilai: string | number },
): Promise<void> {
  let q = supabase.from('orders').update(perubahan).eq('id', id)
  if (jika) q = q.eq(jika.kolom, jika.nilai)
  const { data, error } = await q.select('id')
  if (error) throw error
  if (!data || data.length === 0) throw new Error(KONFLIK)
}
