import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ambilSemua, pesanError } from '../lib/api.ts'
import { envError, supabase } from '../lib/supabase.ts'
import { formatJam, formatTanggalPendek, hariIniJakarta, tambahHari } from '../lib/format.ts'
import { labelBayar, normalisasiHp } from '../lib/rules.ts'
import { useOrdersRealtime } from '../lib/useOrdersRealtime.ts'
import type { Order } from '../types.ts'
import { BTN_BAHAYA, BTN_KEDUA, BadgeBayar, BadgeKonfirmasi, BadgeStatus, Gagal, INPUT, Kosong, Memuat } from '../components/ui.tsx'

type Tab = 'hari' | 'besok' | 'semua'
const TABS: { id: Tab; label: string }[] = [
  { id: 'hari', label: 'Hari Ini' },
  { id: 'besok', label: 'Besok' },
  { id: 'semua', label: 'Semua' },
]

type State = { kind: 'memuat' } | { kind: 'gagal'; pesan: string } | { kind: 'ok'; orders: Order[] }

export default function Daftar() {
  const [params, setParams] = useSearchParams()
  const tab = (TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'hari') as Tab
  const q = params.get('q') ?? ''
  const [state, setState] = useState<State>({ kind: 'memuat' })
  const [gagalMuatUlang, setGagalMuatUlang] = useState<string | null>(null)

  const setParam = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: true })
  }

  const muat = useCallback(async (diamDiam = false) => {
    if (envError) return setState({ kind: 'gagal', pesan: envError })
    if (!diamDiam) setState({ kind: 'memuat' })
    try {
      const orders = await ambilSemua()
      setState({ kind: 'ok', orders })
      setGagalMuatUlang(null)
    } catch (e) {
      // Saat muat ulang otomatis gagal, data lama tetap ditampilkan.
      if (diamDiam) setGagalMuatUlang(pesanError(e))
      else setState({ kind: 'gagal', pesan: pesanError(e) })
    }
  }, [])

  useEffect(() => {
    void muat()
  }, [muat])
  useOrdersRealtime(() => void muat(true))

  const tampil = useMemo(() => {
    if (state.kind !== 'ok') return []
    const hariIni = hariIniJakarta()
    const besok = tambahHari(hariIni, 1)
    const kata = q.trim().toLowerCase()
    const digit = kata.replace(/\D/g, '')
    return state.orders.filter((o) => {
      if (tab === 'hari' && o.tanggal !== hariIni) return false
      if (tab === 'besok' && o.tanggal !== besok) return false
      if (!kata) return true
      if (o.nama.toLowerCase().includes(kata)) return true
      return digit.length > 0 && (o.no_hp.includes(digit) || o.no_hp.includes(normalisasiHp(digit)))
    })
  }, [state, tab, q])

  return (
    <section className="space-y-3">
      <input
        type="search"
        value={q}
        onChange={(e) => setParam('q', e.target.value)}
        placeholder="Cari nama atau no HP"
        aria-label="Cari nama atau no HP"
        className={`${INPUT} border-stone-300`}
      />

      <div role="tablist" className="grid grid-cols-3 gap-1 rounded-lg bg-stone-200 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setParam('tab', t.id === 'hari' ? '' : t.id)}
            className={`min-h-11 rounded-md text-sm font-medium ${tab === t.id ? 'bg-white shadow-sm' : 'text-stone-600'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {gagalMuatUlang && <Gagal pesan={`Gagal memuat ulang: ${gagalMuatUlang}`} onUlang={() => void muat(true)} />}

      {state.kind === 'memuat' && <Memuat />}
      {state.kind === 'gagal' && <Gagal pesan={state.pesan} onUlang={() => void muat()} />}
      {state.kind === 'ok' &&
        (tampil.length === 0 ? (
          <Kosong>
            {q
              ? 'Tidak ada pesanan yang cocok.'
              : tab === 'semua'
                ? 'Belum ada pesanan.'
                : tab === 'besok'
                  ? 'Tidak ada pesanan untuk besok.'
                  : 'Tidak ada pesanan untuk hari ini.'}
          </Kosong>
        ) : (
          <ul className="space-y-2">
            {tampil.map((o) => (
              <li key={o.id}>
                <Kartu o={o} tampilTanggal={tab === 'semua'} />
              </li>
            ))}
          </ul>
        ))}

      <ResetDemo onSelesai={() => void muat()} />
    </section>
  )
}

function Kartu({ o, tampilTanggal }: { o: Order; tampilTanggal: boolean }) {
  return (
    <Link to={`/pesanan/${o.id}`} className="block rounded-xl bg-white p-3 shadow-sm active:bg-stone-50">
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate font-semibold">{o.nama}</span>
        <span className="shrink-0 text-sm text-stone-600">
          {tampilTanggal && `${formatTanggalPendek(o.tanggal)} · `}
          {formatJam(o.jam)}
        </span>
      </div>
      <p className="mt-0.5 line-clamp-2 text-sm text-stone-700">{o.rincian}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        <BadgeStatus status={o.status} />
        <BadgeBayar label={labelBayar(o.total, o.dibayar)} />
        <BadgeKonfirmasi ok={o.rekap_dikonfirmasi} />
      </div>
    </Link>
  )
}

function ResetDemo({ onSelesai }: { onSelesai: () => void }) {
  const [tanya, setTanya] = useState(false)
  const [sibuk, setSibuk] = useState(false)
  const [pesan, setPesan] = useState<string | null>(null)

  async function reset() {
    if (sibuk) return
    setSibuk(true)
    setPesan(null)
    const { error } = await supabase.rpc('reset_demo')
    setSibuk(false)
    if (error) return setPesan(pesanError(error))
    setTanya(false)
    onSelesai()
  }

  return (
    <div className="mt-8 border-t border-stone-200 pt-4">
      {!tanya ? (
        <button type="button" onClick={() => setTanya(true)} className={`${BTN_KEDUA} w-full`}>
          Reset data demo
        </button>
      ) : (
        <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
          <p>
            Semua pesanan akan dihapus dan diganti 4 data contoh. File bukti di Storage tidak ikut terhapus. Lanjutkan?
          </p>
          {pesan && <Gagal pesan={pesan} />}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setTanya(false)} disabled={sibuk} className={BTN_KEDUA}>
              Tidak
            </button>
            <button type="button" onClick={() => void reset()} disabled={sibuk} className={BTN_BAHAYA}>
              {sibuk ? 'Mereset…' : 'Ya, reset'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
