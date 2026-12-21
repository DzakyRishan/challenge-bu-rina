import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ambilSatu, pesanError, uploadBukti, validasiFile } from '../lib/api.ts'
import { envError, supabase } from '../lib/supabase.ts'
import { dariOrder, kePayload, normalisasiHp, validasiIsian, type Galat, type Isian } from '../lib/rules.ts'
import { JENIS, PENGAMBILAN, type Order } from '../types.ts'
import { BTN_KEDUA, BTN_UTAMA, Gagal, INPUT, Memuat } from '../components/ui.tsx'

const KOSONG: Isian = {
  nama: '',
  no_hp: '',
  jenis: '',
  rincian: '',
  tulisan: '',
  rasa: '',
  ukuran: '',
  tema: '',
  tanggal: '',
  jam: '',
  pengambilan: '',
  alamat: '',
  total: '',
  dibayar: '',
}

type Muat = { kind: 'memuat' } | { kind: 'gagal'; pesan: string } | { kind: 'tidak-ada' } | { kind: 'siap' }

export default function FormPesanan() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [muat, setMuat] = useState<Muat>(id ? { kind: 'memuat' } : { kind: 'siap' })
  const [asli, setAsli] = useState<Order | null>(null)
  const [isian, setIsian] = useState<Isian>(KOSONG)
  const [file, setFile] = useState<File | null>(null)
  const [galat, setGalat] = useState<Galat>({})
  const [pesan, setPesan] = useState<string | null>(null)
  const [menyimpan, setMenyimpan] = useState(false)
  const kunci = useRef(false) // cegah klik ganda
  const sudahUnggah = useRef<{ file: File; url: string } | null>(null) // agar coba lagi tidak unggah ulang

  const muatData = useCallback(async () => {
    if (!id) return
    if (envError) return setMuat({ kind: 'gagal', pesan: envError })
    setMuat({ kind: 'memuat' })
    try {
      const o = await ambilSatu(id)
      if (!o) return setMuat({ kind: 'tidak-ada' })
      setAsli(o)
      setIsian(dariOrder(o))
      setMuat({ kind: 'siap' })
    } catch (e) {
      setMuat({ kind: 'gagal', pesan: pesanError(e) })
    }
  }, [id])

  useEffect(() => {
    void muatData()
  }, [muatData])

  function ubah<K extends keyof Isian>(k: K, v: Isian[K]) {
    setIsian((s) => ({ ...s, [k]: v }))
    setGalat((g) => {
      if (!g[k]) return g
      const n = { ...g }
      delete n[k]
      return n
    })
  }

  async function simpan(ev: FormEvent) {
    ev.preventDefault()
    if (kunci.current) return
    // R5: cek H-3 saat membuat, atau saat tanggal/jenis diubah.
    const cekH3 = !asli || asli.tanggal !== isian.tanggal || (asli.jenis !== 'Custom' && isian.jenis === 'Custom')
    const g = validasiIsian(isian, cekH3)
    const gf = file ? validasiFile(file) : null
    if (gf) g.bukti = gf
    setGalat(g)
    if (Object.keys(g).length > 0) {
      setPesan('Periksa kembali isian yang ditandai merah.')
      return
    }
    if (envError) return setPesan(envError)

    kunci.current = true
    setMenyimpan(true)
    setPesan(null)
    try {
      let bukti_url = asli?.bukti_url ?? null
      if (file) {
        if (sudahUnggah.current?.file === file) bukti_url = sudahUnggah.current.url
        else {
          bukti_url = await uploadBukti(file)
          sudahUnggah.current = { file, url: bukti_url }
        }
      }
      const baris = { ...kePayload(isian), bukti_url }
      if (asli) {
        const { data, error } = await supabase.from('orders').update(baris).eq('id', asli.id).select('id')
        if (error) throw error
        if (!data?.length) throw new Error('Pesanan tidak ditemukan, mungkin sudah dihapus lewat reset demo.')
        navigate(`/pesanan/${asli.id}`, { replace: true })
      } else {
        const { data, error } = await supabase.from('orders').insert(baris).select('id').single()
        if (error) throw error
        navigate(`/pesanan/${data.id}`, { replace: true })
      }
    } catch (e) {
      // Isian tetap di state, tidak hilang.
      setPesan(pesanError(e))
    } finally {
      kunci.current = false
      setMenyimpan(false)
    }
  }

  if (muat.kind === 'memuat') return <Memuat />
  if (muat.kind === 'gagal') return <Gagal pesan={muat.pesan} onUlang={() => void muatData()} />
  if (muat.kind === 'tidak-ada')
    return (
      <p className="py-8 text-center text-stone-500">
        Pesanan tidak ditemukan. <Link to="/" className="text-rose-700 underline">Kembali ke daftar</Link>
      </p>
    )

  const inputCls = (k: keyof Galat) => `${INPUT} ${galat[k] ? 'border-red-500' : 'border-stone-300'}`
  const teks = (k: keyof Isian) => ({
    value: isian[k],
    onChange: (e: { target: { value: string } }) => ubah(k, e.target.value as never),
    className: inputCls(k),
    'aria-invalid': !!galat[k],
  })

  return (
    <form onSubmit={(e) => void simpan(e)} noValidate className="space-y-4">
      <h2 className="text-base font-semibold">{asli ? `Ubah pesanan ${asli.nama}` : 'Pesanan baru'}</h2>
      {asli && (
        <p className="rounded-lg bg-stone-100 p-2 text-xs text-stone-600">
          Status diubah lewat tombol di halaman detail. Mengubah detail akan mengembalikan rekap ke "Belum dikonfirmasi".
        </p>
      )}

      <Field label="Nama" wajib galat={galat.nama}>
        <input {...teks('nama')} autoComplete="off" />
      </Field>

      <Field label="No HP" wajib galat={galat.no_hp} info="08… otomatis menjadi 628…">
        <input
          {...teks('no_hp')}
          type="tel"
          inputMode="tel"
          onBlur={() => isian.no_hp && ubah('no_hp', normalisasiHp(isian.no_hp))}
        />
      </Field>

      <Field label="Jenis" wajib grup galat={galat.jenis} info={isian.jenis === 'Custom' ? 'Custom minimal H-3' : undefined}>
        <Pilihan nama="jenis" opsi={JENIS} nilai={isian.jenis} onPilih={(v) => ubah('jenis', v)} />
      </Field>

      <Field label="Rincian item dan jumlah" wajib galat={galat.rincian}>
        <textarea {...teks('rincian')} rows={2} placeholder="mis. Nastar x2, Bolu pandan x1" />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Tulisan">
          <input {...teks('tulisan')} />
        </Field>
        <Field label="Rasa">
          <input {...teks('rasa')} />
        </Field>
        <Field label="Ukuran">
          <input {...teks('ukuran')} />
        </Field>
        <Field label="Tema">
          <input {...teks('tema')} />
        </Field>
        <Field label="Tanggal" wajib galat={galat.tanggal}>
          <input {...teks('tanggal')} type="date" />
        </Field>
        <Field label="Jam" wajib galat={galat.jam}>
          <input {...teks('jam')} type="time" />
        </Field>
      </div>

      <Field label="Pengambilan" wajib grup galat={galat.pengambilan}>
        <Pilihan nama="pengambilan" opsi={PENGAMBILAN} nilai={isian.pengambilan} onPilih={(v) => ubah('pengambilan', v)} />
      </Field>

      <Field label="Alamat" wajib={isian.pengambilan !== '' && isian.pengambilan !== 'Ambil Sendiri'} galat={galat.alamat} info="Wajib bila kurir">
        <textarea {...teks('alamat')} rows={2} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Total (termasuk ongkir)" wajib galat={galat.total}>
          <input {...teks('total')} type="number" inputMode="numeric" min={1} step={1} placeholder="Rp" />
        </Field>
        <Field label="Dibayar" galat={galat.dibayar}>
          <input {...teks('dibayar')} type="number" inputMode="numeric" min={0} step={1} placeholder="0" />
        </Field>
      </div>

      <Field label="Bukti transfer" galat={galat.bukti} info="Opsional, gambar maks 2 MB">
        {asli?.bukti_url && !file && (
          <a href={asli.bukti_url} target="_blank" rel="noreferrer" className="mb-1 block text-sm text-rose-700 underline">
            Lihat bukti saat ini
          </a>
        )}
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null)
            setGalat((g) => ({ ...g, bukti: undefined }))
          }}
          className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-stone-200 file:px-4"
        />
      </Field>

      {pesan && <Gagal pesan={pesan} />}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => navigate(-1)} disabled={menyimpan} className={BTN_KEDUA}>
          Batal ubah
        </button>
        <button type="submit" disabled={menyimpan} className={BTN_UTAMA}>
          {menyimpan ? 'Menyimpan…' : 'Simpan'}
        </button>
      </div>
    </form>
  )
}

function Field({
  label,
  wajib,
  galat,
  info,
  grup,
  children,
}: {
  label: string
  wajib?: boolean
  galat?: string
  info?: string
  /** true untuk grup pilihan (radio), agar tidak ada <label> bersarang. */
  grup?: boolean
  children: ReactNode
}) {
  const Tag = grup ? 'div' : 'label'
  return (
    <Tag className="block">
      <span className="mb-1 block text-sm font-medium">
        {label}
        {wajib && <span className="text-red-600"> *</span>}
        {info && <span className="font-normal text-stone-500"> · {info}</span>}
      </span>
      {children}
      {galat && <span className="mt-1 block text-sm text-red-600">{galat}</span>}
    </Tag>
  )
}

function Pilihan<T extends string>({
  nama,
  opsi,
  nilai,
  onPilih,
}: {
  nama: string
  opsi: readonly T[]
  nilai: T | ''
  onPilih: (v: T) => void
}) {
  return (
    <div role="radiogroup" className="flex flex-wrap gap-2">
      {opsi.map((o) => (
        <label
          key={o}
          className={`flex min-h-11 cursor-pointer items-center rounded-lg border px-3 text-sm ${
            nilai === o ? 'border-rose-700 bg-rose-50 font-medium text-rose-800' : 'border-stone-300 bg-white'
          }`}
        >
          <input type="radio" name={nama} value={o} checked={nilai === o} onChange={() => onPilih(o)} className="sr-only" />
          {o}
        </label>
      ))}
    </div>
  )
}
