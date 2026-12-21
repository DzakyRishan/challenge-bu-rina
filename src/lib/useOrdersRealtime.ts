import { useEffect, useRef } from 'react'
import { supabase } from './supabase.ts'

/** Panggil `onChange` setiap ada perubahan di tabel orders (dari HP mana pun). */
export function useOrdersRealtime(onChange: () => void) {
  const ref = useRef(onChange)
  useEffect(() => {
    ref.current = onChange
  })

  useEffect(() => {
    let pernahTerhubung = false
    const channel = supabase
      .channel(`orders-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => ref.current())
      .subscribe((status) => {
        // Setelah koneksi putus lalu tersambung lagi, muat ulang agar tidak ada perubahan yang terlewat.
        if (status === 'SUBSCRIBED') {
          if (pernahTerhubung) ref.current()
          pernahTerhubung = true
        }
      })
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [])
}
