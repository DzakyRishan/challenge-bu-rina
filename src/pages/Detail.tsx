import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { ambilSatu, pesanError, ubahPesanan, uploadBukti, validasiFile } from '../lib/api.ts'
import { envError } from '../lib/supabase.ts'
import { formatJam, formatTanggal, rupiah } from '../lib/format.ts'
import { aksiBerikut, bisaBatal, labelBayar, sisaTagihan, teksAntar, teksRekap, waUrl, type Aksi } from '../lib/rules.ts'
import { useOrdersRealtime } from '../lib/useOrdersRealtime.ts'
import type { Order } from '../types.ts'
import {
  BTN_BAHAYA,
  BTN_KEDUA,
  BTN_UTAMA,
  BadgeBayar,
  BadgeKonfirmasi,
  BadgeStatus,
  Gagal,
  INPUT,
  Memuat,
} from '../components/ui.tsx'

type State = { kind: 'memuat' } | { kind: 'gagal'; pesan: string } | { kind: 'ok'; order: Order | null }
type Pesan = { jenis: 'ok' | 'gagal'; teks: string } | null

export default function Detail() {
  const { id = '' } = useParams()
  const [state, setState] = useState<State>({ kind: 'memuat' })
  const [sibuk, setSibuk] = useState<string | null>(null)
  const kunci = useRef(false) // cegah klik ganda
  const [pesan, setPesan] = useState<Pesan>(null)
  const [uang, setUang] = useState('')
  const [fileBukti, setFileBukti] = useState<File | null>(null)
  const [kunciFile, setKunciFile] = useState(0)
  const [tanyaBatal, setTanyaBatal] = useState(false)

  const muat = useCallback(
    async (diamDiam = false) => {
      if (envError) return setState({ kind: 'gagal', pesan: envError })
      if (!diamDiam) setState({ kind: 'memuat' })
      try {
        setState({ kind: 'ok', order: await ambilSatu(id) })
      } catch (e) {
        if (!diamDiam) setState({ kind: 'gagal', pesan: pesanError(e) })
      }
    },
    [id],
  )

  useEffect(() => {
    void muat()
  }, [muat])
  useOrdersRealtime(() => void muat(true))

  /** Jalankan aksi simpan dengan pengaman klik ganda + pesan berhasil/gagal. */
  async function jalankan(nama: string, fn: () => Promise<string>, onGagal?: () => void) {
    kunci.current = true
    setSibuk(nama)
    setPesan(null)
    try {
      const teks = await fn()
      setPesan({ jenis: 'ok', teks })
      await muat(true)
    } catch (e) {
      onGagal?.()
      setPesan({ jenis: 'gagal', teks: pesanError(e) })
      void muat(true)
    } finally {
      kunci.current = false
      setSibuk(null)
    }
  }

  if (state.kind === 'memuat') return <Memuat />
  if (state.kind === 'gagal') return <Gagal pesan={state.pesan} onUlang={() => void muat()} />
  const o = state.order
  if (!o)
    return (
      <p className="py-8 text-center text-stone-500">
        Pesanan tidak ditemukan.{' '}
        <Link to="/" className="text-rose-700 underline">
          Kembali ke daftar
        </Link>
      </p>
    )

  const order = o
  const aksi = aksiBerikut(order)
  const sisa = sisaTagihan(order)

  function klikAksi(a: Aksi) {
    if (kunci.current || a.alasan) return
    // Bagian 6: buka tab kosong LANGSUNG saat diklik agar tidak diblokir popup.
    let tab: Window | null = null
    if (a.waAntar) {
      tab = window.open('', '_blank')
      if (tab) tab.opener = null
    }
    void jalankan(
      'aksi',
      async () => {
        await ubahPesanan(order.id, { status: a.ke }, { kolom: 'status', nilai: order.status })
        if (a.waAntar) {
          const url = waUrl(order.no_hp, teksAntar(order))
          if (tab) tab.location.href = url
          else window.open(url, '_blank', 'noopener')
        }
        return `Status diubah menjadi ${a.ke}.`
      },
      () => tab?.close(),
    )
  }

  function catatUang() {
    if (kunci.current) return
    const n = uang.trim()
    if (!/^\d+$/.test(n) || Number(n) <= 0) {
      setPesan({ jenis: 'gagal', teks: 'Uang masuk harus angka bulat lebih dari 0.' })
      return
    }
    void jalankan('uang', async () => {
      await ubahPesanan(order.id, { dibayar: order.dibayar + Number(n) }, { kolom: 'dibayar', nilai: order.dibayar })
      setUang('')
      return `Uang masuk ${rupiah(Number(n))} dicatat.`
    })
  }

  function unggahBukti() {
    if (kunci.current || !fileBukti) return
    const g = validasiFile(fileBukti)
    if (g) return setPesan({ jenis: 'gagal', teks: g })
    const f = fileBukti
    void jalankan('bukti', async () => {
      const url = await uploadBukti(f)
      await ubahPesanan(order.id, { bukti_url: url })
      setFileBukti(null)
      setKunciFile((k) => k + 1)
      return 'Bukti transfer diunggah.'
    })
  }

  function kirimRekap() {
    window.open(waUrl(order.no_hp, teksRekap(order)), '_blank', 'noopener')
  }

  function tandaiDikonfirmasi() {
    if (kunci.current) return
    void jalankan('konfirmasi', async () => {
      await ubahPesanan(order.id, { rekap_dikonfirmasi: true })
      return 'Rekap ditandai sudah dikonfirmasi.'
    })
  }

  function batalkan() {
    if (kunci.current) return
    void jalankan('batal', async () => {
      await ubahPesanan(order.id, { status: 'Batal' }, { kolom: 'status', nilai: order.status })
      setTanyaBatal(false)
      return 'Pesanan dibatalkan.'
    })
  }

  const adaSibuk = sibuk !== null

  return (
    <section className="space-y-4">
      <div>
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-xl font-bold">{order.nama}</h2>
          <Link to={`/pesanan/${order.id}/edit`} className={`${BTN_KEDUA} shrink-0 text-sm`}>
            Ubah
          </Link>
        </div>
        <div className="mt-1 flex flex-wrap gap-1">
          <BadgeStatus status={order.status} />
          <BadgeBayar label={labelBayar(order.total, order.dibayar)} />
          <BadgeKonfirmasi ok={order.rekap_dikonfirmasi} />
        </div>
      </div>

      {pesan && (
        <p
          role={pesan.jenis === 'gagal' ? 'alert' : 'status'}
          className={`rounded-lg p-3 text-sm ${pesan.jenis === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}
        >
          {pesan.teks}
        </p>
      )}

      {/* Tombol status berikutnya */}
      {aksi && (
        <div>
          <button
            type="button"
            onClick={() => klikAksi(aksi)}
            disabled={!!aksi.alasan || adaSibuk}
            className={`${BTN_UTAMA} w-full`}
          >
            {sibuk === 'aksi' ? 'Menyimpan…' : aksi.label}
          </button>
          {aksi.alasan && <p className="mt-1 text-sm font-medium text-red-700">{aksi.alasan}</p>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={kirimRekap} className={BTN_KEDUA}>
          Kirim Rekap
        </button>
        <button
          type="button"
          onClick={tandaiDikonfirmasi}
          disabled={order.rekap_dikonfirmasi || adaSibuk}
          className={BTN_KEDUA}
        >
          {sibuk === 'konfirmasi' ? 'Menyimpan…' : order.rekap_dikonfirmasi ? 'Sudah dikonfirmasi' : 'Tandai Dikonfirmasi'}
        </button>
      </div>

      {/* Pembayaran */}
      <div className="space-y-2 rounded-xl bg-white p-3 shadow-sm">
        <dl className="grid grid-cols-3 gap-2 text-center text-sm">
          <Angka label="Total" nilai={rupiah(order.total)} />
          <Angka label="Dibayar" nilai={rupiah(order.dibayar)} />
          <Angka label="Sisa" nilai={rupiah(sisa)} tebal={sisa > 0} />
        </dl>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            catatUang()
          }}
          className="flex gap-2"
        >
          <input
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={uang}
            onChange={(e) => setUang(e.target.value)}
            placeholder="Uang masuk (Rp)"
            aria-label="Uang masuk"
            className={`${INPUT} border-stone-300`}
          />
          <button type="submit" disabled={adaSibuk || !uang} className={`${BTN_UTAMA} shrink-0`}>
            {sibuk === 'uang' ? 'Menyimpan…' : 'Catat'}
          </button>
        </form>
        <div className="space-y-2 border-t border-stone-100 pt-2">
          <p className="text-sm font-medium">Bukti transfer</p>
          {order.bukti_url ? (
            <a href={order.bukti_url} target="_blank" rel="noreferrer">
              <img src={order.bukti_url} alt="Bukti transfer" className="max-h-48 rounded-lg border border-stone-200" />
            </a>
          ) : (
            <p className="text-sm text-stone-500">Belum ada bukti.</p>
          )}
          <div className="flex gap-2">
            <input
              key={kunciFile}
              type="file"
              accept="image/*"
              aria-label="Pilih gambar bukti transfer"
              onChange={(e) => setFileBukti(e.target.files?.[0] ?? null)}
              className="block min-w-0 flex-1 text-sm file:mr-2 file:min-h-11 file:rounded-lg file:border-0 file:bg-stone-200 file:px-3"
            />
            <button type="button" onClick={unggahBukti} disabled={!fileBukti || adaSibuk} className={`${BTN_KEDUA} shrink-0`}>
              {sibuk === 'bukti' ? 'Mengunggah…' : 'Unggah'}
            </button>
          </div>
          <p className="text-xs text-stone-500">Gambar maks 2 MB. Mode demo: jangan unggah bukti asli.</p>
        </div>
      </div>

      {/* Semua data */}
      <dl className="divide-y divide-stone-100 rounded-xl bg-white px-3 text-sm shadow-sm">
        <Baris label="No HP" nilai={order.no_hp} />
        <Baris label="Jenis" nilai={order.jenis} />
        <Baris label="Rincian" nilai={order.rincian} />
        <Baris label="Tulisan" nilai={order.tulisan} />
        <Baris label="Rasa" nilai={order.rasa} />
        <Baris label="Ukuran" nilai={order.ukuran} />
        <Baris label="Tema" nilai={order.tema} />
        <Baris label="Tanggal" nilai={formatTanggal(order.tanggal)} />
        <Baris label="Jam" nilai={formatJam(order.jam)} />
        <Baris label="Pengambilan" nilai={order.pengambilan} />
        <Baris label="Alamat" nilai={order.alamat} />
      </dl>

      {bisaBatal(order.status) &&
        (!tanyaBatal ? (
          <button type="button" onClick={() => setTanyaBatal(true)} disabled={adaSibuk} className={`${BTN_BAHAYA} w-full`}>
            Batal
          </button>
        ) : (
          <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
            <p>Batalkan pesanan {order.nama}? Status menjadi "Batal".</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setTanyaBatal(false)} disabled={adaSibuk} className={BTN_KEDUA}>
                Tidak
              </button>
              <button type="button" onClick={batalkan} disabled={adaSibuk} className={BTN_BAHAYA}>
                {sibuk === 'batal' ? 'Menyimpan…' : 'Ya, batalkan'}
              </button>
            </div>
          </div>
        ))}
    </section>
  )
}

function Angka({ label, nilai, tebal }: { label: string; nilai: string; tebal?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-stone-500">{label}</dt>
      <dd className={tebal ? 'font-bold text-red-700' : 'font-semibold'}>{nilai}</dd>
    </div>
  )
}

function Baris({ label, nilai }: { label: string; nilai: ReactNode }) {
  return (
    <div className="flex gap-3 py-2">
      <dt className="w-24 shrink-0 text-stone-500">{label}</dt>
      <dd className="min-w-0 flex-1 break-words whitespace-pre-line">{nilai || '–'}</dd>
    </div>
  )
}
