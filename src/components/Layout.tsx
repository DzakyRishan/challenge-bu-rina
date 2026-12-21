import { NavLink, Outlet } from 'react-router'

const navCls = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 items-center justify-center rounded-lg text-sm font-medium ${
    isActive ? 'bg-rose-700 text-white' : 'bg-white text-stone-700 border border-stone-200'
  }`

export default function Layout() {
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <div role="note" className="bg-amber-100 px-4 py-2 text-xs text-amber-900">
        <strong>Mode demo</strong> — tanpa login, siapa pun yang punya link bisa melihat dan mengubah data.
        Pakai data karangan saja, jangan unggah bukti transfer asli.
      </div>
      <header className="sticky top-0 z-10 bg-stone-50/95 px-4 pt-3 pb-3 backdrop-blur">
        <h1 className="mb-2 text-lg font-bold">Dapur Bu Rina</h1>
        <nav className="grid grid-cols-3 gap-2">
          <NavLink to="/" end className={navCls}>
            Daftar
          </NavLink>
          <NavLink to="/baru" className={navCls}>
            + Baru
          </NavLink>
          <NavLink to="/penjualan" className={navCls}>
            Penjualan
          </NavLink>
        </nav>
      </header>
      <main className="px-4 pb-10">
        <Outlet />
      </main>
    </div>
  )
}
