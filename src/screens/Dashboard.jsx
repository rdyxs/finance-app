"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Dashboard({ user, onMenu }) {
  const [masuk, setMasuk] = useState(0)
  const [keluar, setKeluar] = useState(0)

  const can = (m) => {
    const a = user.allowed_menus
    if (!a) return false
    if (Array.isArray(a)) return a.includes(m)
    return !!(a[m] && a[m].includes('read'))
  }

  async function load() {
    const { data } = await supabase.from('transaksis').select('tipe, jumlah')
    if (data) {
      let m = 0, k = 0
      data.forEach(t => {
        if (t.tipe === 'masuk') m += Number(t.jumlah || 0)
        if (t.tipe === 'keluar') k += Number(t.jumlah || 0)
      })
      setMasuk(m); setKeluar(k)
    }
  }
  useEffect(() => { load() }, [])

  const btn = { padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }

  return (
    <div style={{ padding: 16, maxWidth: 700, margin: '0 auto' }}>
      <h3 style={{ margin: '0 0 12px' }}>Halo, {user.nama} 👋</h3>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 140, background: '#fff', padding: 12, borderRadius: 10 }}>
          <div style={{ fontSize: 13 }}>Total Masuk</div>
          <b style={{ color: 'green' }}>Rp {masuk.toLocaleString('id-ID')}</b>
        </div>
        <div style={{ flex: 1, minWidth: 140, background: '#fff', padding: 12, borderRadius: 10 }}>
          <div style={{ fontSize: 13 }}>Total Keluar</div>
          <b style={{ color: 'red' }}>Rp {keluar.toLocaleString('id-ID')}</b>
        </div>
        <div style={{ flex: 1, minWidth: 140, background: '#fff', padding: 12, borderRadius: 10 }}>
          <div style={{ fontSize: 13 }}>Saldo</div>
          <b>Rp {(masuk - keluar).toLocaleString('id-ID')}</b>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
        {can('transaksi') && <button onClick={() => onMenu('transaksi')} style={btn}>🧾 Transaksi</button>}
        {can('memo') && <button onClick={() => onMenu('memo')} style={btn}>📝 Memo</button>}
        {can('akun') && <button onClick={() => onMenu('akun')} style={btn}>💳 Akun</button>}
        {can('kategori') && <button onClick={() => onMenu('kategori')} style={btn}>📂 Kategori</button>}
        {can('toko') && <button onClick={() => onMenu('toko')} style={btn}>🏪 Kelola Toko</button>}
        {can('user') && <button onClick={() => onMenu('user')} style={btn}>👥 Kelola User</button>}
      </div>
    </div>
  )
}
