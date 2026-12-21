# PRD: Catatan Pesanan Dapur Bu Rina (Prototype)

## 1. Tujuan
Pesanan dan pembayaran tidak lagi tercecer antara chat, buku, dan grup WhatsApp.
Pengguna: Bu Rina dan Dina, lewat HP. Pembeli tidak membuka aplikasi.

## 2. Di luar cakupan (JANGAN dibuat)
Login, chatbot, form pembeli, payment gateway, baca bukti transfer otomatis, stok, grafik.

## 3. Stack
React + Vite + TypeScript, Tailwind CSS, React Router, Supabase (Postgres, Realtime, Storage), deploy Vercel.
Tanpa backend sendiri. UI berbahasa Indonesia, mobile-first (lebar 360px), tombol minimal 44px.

```
HP Bu Rina / Dina -> React SPA (Vercel) -> Supabase (orders, bucket "bukti")
                                        <- Realtime: muat ulang daftar saat data berubah
```

## 4. Aturan bisnis
| # | Aturan |
|---|---|
| R1 | Status: Menunggu DP -> Diproses -> Siap -> (Dalam Pengantaran) -> Selesai. Batal bisa dari semua status sebelum Selesai. |
| R2 | "Diproses" butuh dibayar >= 50% total. |
| R3 | Antar DAN ambil sendiri wajib lunas. Tombol nonaktif dan menampilkan sisa tagihan. |
| R4 | "Dalam Pengantaran" hanya untuk kurir. Ambil Sendiri: Siap -> Selesai. |
| R5 | Pesanan Custom: tanggal minimal H-3 (zona Asia/Jakarta). Validasi saat dibuat atau saat tanggal diubah. |
| R6 | Label bayar dihitung: 0 = Belum Bayar; < 50% = DP Kurang; < total = DP; >= total = Lunas. |
| R7 | Mengubah detail pesanan mengembalikan rekap ke "Belum dikonfirmasi". |
| R8 | Status hanya berubah lewat tombol, bukan lewat form. |

## 5. Layar
1. **Daftar** (`/`): cari nama/no HP; tab Hari Ini, Besok, Semua; urut tanggal dan jam. Kartu: nama, jam, rincian, label status, bayar, dan konfirmasi.
2. **Form** (`/baru`, `/pesanan/:id/edit`): nama*, no HP* (ubah 08 menjadi 628), jenis* (Custom/Ready), rincian item dan jumlah*, tulisan, rasa, ukuran, tema, tanggal*, jam*, pengambilan* (Ambil Sendiri/Kurir Toko/Kurir Instan), alamat (wajib bila kurir), total termasuk ongkir*, dibayar, bukti transfer (opsional, gambar maks 2 MB).
3. **Detail** (`/pesanan/:id`): semua data, sisa tagihan, input "uang masuk" (menambah `dibayar`), unggah bukti, tombol status berikutnya, Kirim Rekap, Tandai Dikonfirmasi, Batal.
4. **Penjualan** (`/penjualan`): jumlah dan total pesanan Selesai bulan ini.

Tampilkan status memuat, data kosong, dan pesan gagal. Cegah klik ganda saat menyimpan.

## 6. WhatsApp (`https://wa.me/{no_hp}?text={encodeURIComponent(teks)}`)
- Rekap: "Halo kak {nama}, mohon dicek ya: {rincian}. Tulisan: {tulisan}. Rasa: {rasa}. Ukuran: {ukuran}. Tema: {tema}. {tanggal} jam {jam}, {pengambilan}. Alamat: {alamat}. Total Rp{total}, sudah dibayar Rp{dibayar}, sisa Rp{sisa}. Balas BENAR jika sesuai." (lewati bagian yang kosong)
- Tombol "Antar": "Halo kak {nama}, pesanan dalam perjalanan ya."

Buka tab kosong langsung saat diklik, lalu arahkan ke URL setelah update berhasil (mencegah popup diblokir). Jika gagal, tutup tab dan tampilkan error. Pesan tetap dikirim manual oleh pengguna.

## 7. Database (jalankan di Supabase SQL Editor)
```sql
create table orders (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (trim(nama) <> ''),
  no_hp text not null check (no_hp ~ '^62[0-9]{8,13}$'),
  jenis text not null check (jenis in ('Custom','Ready')),
  rincian text not null check (trim(rincian) <> ''),
  tulisan text, rasa text, ukuran text, tema text,
  tanggal date not null,
  jam time not null,
  pengambilan text not null check (pengambilan in ('Ambil Sendiri','Kurir Toko','Kurir Instan')),
  alamat text,
  total int not null check (total > 0),
  dibayar int not null default 0 check (dibayar >= 0),
  bukti_url text,
  status text not null default 'Menunggu DP'
    check (status in ('Menunggu DP','Diproses','Siap','Dalam Pengantaran','Selesai','Batal')),
  rekap_dikonfirmasi boolean not null default false,
  selesai_at timestamptz,
  created_at timestamptz not null default now(),
  constraint alamat_wajib check (pengambilan = 'Ambil Sendiri' or coalesce(trim(alamat),'') <> ''),
  constraint minimal_dp check (status not in ('Diproses','Siap') or dibayar * 2 >= total),
  constraint wajib_lunas check (status not in ('Dalam Pengantaran','Selesai') or dibayar >= total),
  constraint antar_hanya_kurir check (status <> 'Dalam Pengantaran' or pengambilan <> 'Ambil Sendiri')
);

create function before_update_order() returns trigger language plpgsql as $$
begin
  if (new.nama, new.no_hp, new.jenis, new.rincian, new.tulisan, new.rasa, new.ukuran, new.tema,
      new.tanggal, new.jam, new.pengambilan, new.alamat, new.total)
     is distinct from
     (old.nama, old.no_hp, old.jenis, old.rincian, old.tulisan, old.rasa, old.ukuran, old.tema,
      old.tanggal, old.jam, old.pengambilan, old.alamat, old.total) then
    new.rekap_dikonfirmasi := false;
  end if;
  if new.status = 'Selesai' and old.status <> 'Selesai' then
    new.selesai_at := now();
  end if;
  return new;
end $$;

create trigger trg_orders before update on orders
  for each row execute function before_update_order();

create function reset_demo() returns void language plpgsql as $$
declare d date := (now() at time zone 'Asia/Jakarta')::date;
begin
  delete from orders where true;
  insert into orders (nama,no_hp,jenis,rincian,tulisan,rasa,ukuran,tanggal,jam,pengambilan,alamat,total,dibayar,status) values
  ('Maya','6281200000001','Custom','Kue ultah unicorn x1','Happy Birthday Kiara ke-5','Vanilla','20 cm',d+1,'10:00','Ambil Sendiri',null,300000,150000,'Diproses'),
  ('Yanti','6281200000002','Ready','Bolu pandan x1, Nastar x1',null,null,null,d,'10:00','Kurir Toko','Jl. Contoh No. 2',185000,95000,'Siap'),
  ('Rudi','6281200000003','Ready','Hampers x1',null,null,null,d,'13:00','Kurir Instan','Jl. Contoh No. 3',150000,150000,'Siap'),
  ('Joko','6281200000004','Ready','Nastar x3, Kastengel x1',null,null,null,d+1,'09:00','Kurir Toko','Kantor Contoh',315000,0,'Menunggu DP');
end $$;

alter table orders enable row level security;
create policy demo_all on orders for all to anon using (true) with check (true);
grant select, insert, update, delete on orders to anon;
alter publication supabase_realtime add table orders;

insert into storage.buckets (id, name, public) values ('bukti','bukti',true);
create policy demo_upload on storage.objects for insert to anon with check (bucket_id = 'bukti');

select reset_demo();
```

## 8. Keamanan (khusus demo)
Tanpa login, siapa pun yang punya link bisa membaca, mengubah, dan menghapus data. Pakai data karangan saja, jangan unggah bukti transfer asli, dan tampilkan banner "Mode demo". Env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Jangan pernah memakai service role key di frontend. Versi asli wajib pakai login.

Tombol **Reset data demo** memanggil `supabase.rpc('reset_demo')` setelah konfirmasi di halaman. File di Storage tidak ikut terhapus.

Tambahkan `vercel.json` berisi rewrite semua path ke `/index.html` agar refresh halaman tidak 404.

## 9. Kriteria uji
| Uji | Hasil yang diharapkan |
|---|---|
| Ubah "Kiara" menjadi "Kirana" | Rekap kembali "Belum dikonfirmasi" |
| Yanti (belum lunas) diantar | Tombol nonaktif, sisa Rp90.000 |
| Catat uang masuk Rp90.000 | Label Lunas, tombol Antar aktif |
| Pesanan Custom untuk besok | Ditolak |
| Ambil Sendiri belum lunas, tandai Selesai | Ditolak |
| Kurir tanpa alamat | Ditolak |
| Simpan dari HP A | Muncul di HP B tanpa refresh |
| Internet mati saat menyimpan | Pesan error, isian tidak hilang |

## 10. Urutan pengerjaan
1. Setup proyek dan Supabase. 2. Daftar dan Form. 3. Detail, pembayaran, status. 4. WhatsApp dan Realtime. 5. Penjualan, reset demo, deploy. 6. Jalankan semua kriteria uji.

Kerjakan per tahap, tunjukkan hasil tiap tahap, dan jangan menambah fitur di luar dokumen ini.