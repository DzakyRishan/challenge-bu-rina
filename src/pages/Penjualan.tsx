import { useCallback, useEffect, useState } from 'react'
import { pesanError } from '../lib/api.ts'
import { envError, supabase } from '../lib/supabase.ts'
import { formatBulan, hariIniJakarta, rupiah } from '../lib/format.ts'
import { useOrdersRealtime } from '../lib/useOrdersRealtime.ts'
import { Gagal, Kosong, Memuat } from '../components/ui.tsx'

type State = { kind: 'memuat' } | { kind: 'gagal'; pesan: string } | { kind: 'ok'; jumlah: number; total: number }

/** Awal bulan ini dan bulan depan (Asia/Jakarta) dalam format timestamptz. */
function rentangBulan(hariIni: string) {
  const [y, m] = hariIni.split('-').map(Number)
  const pad = (n: number) => String(n).padStart(2, '0')
  const ny = m === 12 ? y + 1 : y
  const nm = m === 12 ? 1 : m + 1
  return { dari: `${y}-${pad(m)}-01T00:00:00+07:00`, sampai: `${ny}-${pad(nm)}-01T00:00:00+07:00` }
}

export default function Penjualan() {
  const [state, setState] = useState<State>({ kind: 'memuat' })
  const hariIni = hariIniJakarta()

  const muat = useCallback(async (diamDiam = false) => {
    if (envError) return setState({ kind: 'gagal', pesan: envError })
    if (!diamDiam) setState({ kind: 'memuat' })
    const { dari, sampai } = rentangBulan(hariIniJakarta())
    const { data, error } = await supabase
      .from('orders')
      .select('total')
      .eq('status', 'Selesai')
      .gte('selesai_at', dari)
      .lt('selesai_at', sampai)
    if (error) {
      if (!diamDiam) setState({ kind: 'gagal', pesan: pesanError(error) })
      return
    }
    const rows = (data ?? []) as { total: number }[]
    setState({ kind: 'ok', jumlah: rows.length, total: rows.reduce((s, r) => s + r.total, 0) })
  }, [])

  useEffect(() => {
    void muat()
  }, [muat])
  useOrdersRealtime(() => void muat(true))

  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold">Penjualan {formatBulan(hariIni)}</h2>
      {state.kind === 'memuat' && <Memuat />}
      {state.kind === 'gagal' && <Gagal pesan={state.pesan} onUlang={() => void muat()} />}
      {state.kind === 'ok' &&
        (state.jumlah === 0 ? (
          <Kosong>Belum ada pesanan Selesai bulan ini.</Kosong>
        ) : (
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white p-4 shadow-sm">
              <dt className="text-sm text-stone-500">Pesanan selesai</dt>
              <dd className="text-2xl font-bold">{state.jumlah}</dd>
            </div>
            <div className="rounded-xl bg-white p-4 shadow-sm">
              <dt className="text-sm text-stone-500">Total</dt>
              <dd className="text-2xl font-bold">{rupiah(state.total)}</dd>
            </div>
          </dl>
        ))}
    </section>
  )
}
