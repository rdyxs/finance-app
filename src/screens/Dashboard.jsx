"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Dashboard({ user, onMenu }) {
  const [stats, setStats] = useState({ masuk: 0, keluar: 0, saldo: 0 })
  const isAdmin = user?.role === 'admin'

  useEffect(() => {
    async function load() {
      const { data } = await supabase.from('transaksis').select('*')
      if (!data) return
      let masuk = 0, keluar = 0
      data.forEach(t => {
        if (t.jenis === 'masuk') masuk += Number(t.jumlah || 0)
        if (t.jenis === 'keluar') keluar += Number(t.jumlah || 0)
      })
      setStats({ masuk, keluar, saldo: masuk - keluar })
    }
    load()
  }, [])

  const card = { background: '#fff', padding: 16, borderRadius: 12, flex: 1, minWidth: 140 }
  const btn = { padding: 14, borderRadius: 10, border: 'none', background: '#111', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto' }}>
      <h3>Halo, {user?.nama} ({user?.role}) 👋</h3>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <div style={card}><div>Total Masuk</div><b style={{ color: 'green' }}>Rp {stats.masuk.toLocaleString('id-ID')}</b></div>
        <div style={card}><div>Total Keluar</div><b style={{ color: 'red' }}>Rp {stats.keluar.toLocaleString('id-ID')}</b></div>
        <div style={card}><div>Saldo</div><b>Rp {stats.saldo.toLocaleString('id-ID')}</b></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button style={btn} onClick={() => onMenu('transaksi')}>📝 Transaksi</button>
        <button style={btn} onClick={() => onMenu('memo')}>🧾 Memo</button>
        {isAdmin && <button style={btn} onClick={() => onMenu('akun')}>🏦 Akun</button>}
        {isAdmin && <button style={btn} onClick={() => onMenu('kategori')}>📂 Kategori</button>}
        {isAdmin && <button style={btn} onClick={() => onMenu('toko')}>🏪 Kelola Toko</button>}
        {isAdmin && <button style={btn} onClick={() => onMenu('user')}>👥 Kelola User</button>}
      </div>
      {!isAdmin && <div style={{ fontSize: 12, color: '#888', textAlign: 'center', marginTop: 12 }}>Kasir hanya bisa Transaksi & Memo</div>}
    </div>
  )
}
