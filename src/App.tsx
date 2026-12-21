import { Link, Route, Routes } from 'react-router'
import Layout from './components/Layout.tsx'
import Daftar from './pages/Daftar.tsx'
import Detail from './pages/Detail.tsx'
import FormPesanan from './pages/FormPesanan.tsx'
import Penjualan from './pages/Penjualan.tsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Daftar />} />
        <Route path="baru" element={<FormPesanan />} />
        <Route path="pesanan/:id" element={<Detail />} />
        <Route path="pesanan/:id/edit" element={<FormPesanan />} />
        <Route path="penjualan" element={<Penjualan />} />
        <Route
          path="*"
          element={
            <p className="py-8 text-center text-stone-500">
              Halaman tidak ditemukan.{' '}
              <Link to="/" className="text-rose-700 underline">
                Kembali ke daftar
              </Link>
            </p>
          }
        />
      </Route>
    </Routes>
  )
}
