import type { ReactNode } from 'react'
import type { Status } from '../types.ts'
import type { LabelBayar } from '../lib/rules.ts'

export const BTN =
  'inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-base font-medium disabled:cursor-not-allowed disabled:opacity-50'
export const BTN_UTAMA = `${BTN} bg-rose-700 text-white active:bg-rose-800`
export const BTN_KEDUA = `${BTN} border border-stone-300 bg-white text-stone-800 active:bg-stone-100`
export const BTN_BAHAYA = `${BTN} border border-red-300 bg-white text-red-700 active:bg-red-50`
export const INPUT =
  'block w-full min-h-11 rounded-lg border bg-white px-3 py-2 text-base outline-none focus:ring-2 focus:ring-rose-300'

export function Memuat() {
  return (
    <p className="py-8 text-center text-stone-500" role="status">
      Memuat…
    </p>
  )
}

export function Gagal({ pesan, onUlang }: { pesan: string; onUlang?: () => void }) {
  return (
    <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
      <p>{pesan}</p>
      {onUlang && (
        <button type="button" onClick={onUlang} className={`${BTN} mt-2 bg-red-700 text-white`}>
          Coba lagi
        </button>
      )}
    </div>
  )
}

export function Kosong({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-stone-300 p-6 text-center text-stone-500">{children}</p>
}

const WARNA_STATUS: Record<Status, string> = {
  'Menunggu DP': 'bg-amber-100 text-amber-900',
  Diproses: 'bg-sky-100 text-sky-900',
  Siap: 'bg-indigo-100 text-indigo-900',
  'Dalam Pengantaran': 'bg-violet-100 text-violet-900',
  Selesai: 'bg-green-100 text-green-900',
  Batal: 'bg-stone-200 text-stone-600 line-through',
}

const WARNA_BAYAR: Record<LabelBayar, string> = {
  'Belum Bayar': 'bg-red-100 text-red-900',
  'DP Kurang': 'bg-orange-100 text-orange-900',
  DP: 'bg-yellow-100 text-yellow-900',
  Lunas: 'bg-green-100 text-green-900',
}

const PIL = 'inline-block rounded-full px-2 py-0.5 text-xs font-medium'

export const BadgeStatus = ({ status }: { status: Status }) => (
  <span className={`${PIL} ${WARNA_STATUS[status]}`}>{status}</span>
)

export const BadgeBayar = ({ label }: { label: LabelBayar }) => (
  <span className={`${PIL} ${WARNA_BAYAR[label]}`}>{label}</span>
)

export const BadgeKonfirmasi = ({ ok }: { ok: boolean }) => (
  <span className={`${PIL} ${ok ? 'bg-green-100 text-green-900' : 'bg-stone-100 text-stone-600'}`}>
    {ok ? 'Dikonfirmasi' : 'Belum dikonfirmasi'}
  </span>
)
