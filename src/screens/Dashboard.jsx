"use client"
import { useState, useEffect } from 'react'
import { supabase, formatJam } from '../supabase'

export default function Dashboard({ user, onMenu }) {
  const [totalMasuk, setTotalMasuk] = useState(0)
  const [totalKeluar, setTotalKeluar] = useState(0)
  const [memos, setMemos] = useState([])
  const [recent, setRecent] = useState([])

  async function load() {
    const { data: tr } = await supabase.from('transaksis').select('*')
    const masuk = (tr || []).filter(t => t.jenis === 'masuk').reduce((s, t) => s + Number(t.jumlah || 0), 0)
    const keluar = (tr || []).filter(t => t.jenis === 'keluar').reduce((s, t) => s + Number(t.jumlah || 0), 0)
    setTotalMasuk(masuk); setTotalKeluar(keluar)
    setRecent((tr || []).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5))

    const { data: mm } = await supabase.from('memos').select('*').order('id')
    const withTotal = []
    for (const m of (mm || [])) {
      const { data: its } = await supabase.from('memo_items').select('nilai,is_angka').eq('memo_id', m.id)
      const total = (its || []).filter(i => i.is_angka).reduce((s, i) => s + Number(i.nilai || 0), 0)
      const adaAngka = (its || []).some(i => i.is_angka)
      withTotal.push({ ...m, total, adaAngka })
    }
    setMemos(withTotal)
  }
  useEffect(() => { load() }, [])

  const menus = [
    { key: 'transaksi', label: 'Masuk / Keluar / Pindah Dana' },
    { key: 'akun', label: 'Akun' },
    { key: 'kategori', label: 'Kategori' },
    { key: 'memo', label: 'Memo' },
    { key: 'toko', label: 'Kelola Toko' },
    { key: 'user', label: 'Kelola User' },
  ]

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto', width: '100%' }}>
      <h2>Halo, {user?.nama || 'Admin'} 👋</h2>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 140, padding: 14, background: '#dcfce7', borderRadius: 12 }}>
          <div style={{ fontSize: 12 }}>Total Masuk</div><b>Rp {totalMasuk.toLocaleString('id-ID')}</b>
        </div>
        <div style={{ flex: 1, minWidth: 140, padding: 14, background: '#fee2e2', borderRadius: 12 }}>
          <div style={{ fontSize: 12 }}>Total Keluar</div><b>Rp {totalKeluar.toLocaleString('id-ID')}</b>
        </div>
        <div style={{ flex: 1, minWidth: 140, padding: 14, background: '#dbeafe', borderRadius: 12 }}>
          <div style={{ fontSize: 12 }}>Saldo</div><b>Rp {(totalMasuk - totalKeluar).toLocaleString('id-ID')}</b>
        </div>
      </div>

      <h3 style={{ marginTop: 20 }}>Menu</h3>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {menus.map(m => (
          <button key={m.key} onClick={() => onMenu(m.key)}
            style={{ padding: '12px 16px', borderRadius: 10, border: '1px solid #ddd', background: '#fff', flex: '1 1 40%' }}>{m.label}</button>
        ))}
      </div>

      <h3 style={{ marginTop: 20 }}>Memo</h3>
      {memos.length === 0 && <p style={{ color: '#888' }}>Belum ada memo</p>}
      {memos.map(m => (
        <div key={m.id} onClick={() => onMenu('memo')} style={{ padding: 12, border: '1px solid #eee', borderRadius: 10, marginBottom: 8, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <b>{m.judul}</b>
          {m.adaAngka && <b>Rp {Number(m.total).toLocaleString('id-ID')}</b>}
        </div>
      ))}

      <h3 style={{ marginTop: 20 }}>Transaksi Terbaru</h3>
      {recent.map(t => (
        <div key={t.id} style={{ padding: 12, border: '1px solid #eee', borderRadius: 10, marginBottom: 8 }}>
          <b>{t.jenis}</b> - Rp {Number(t.jumlah).toLocaleString('id-ID')}
          <div style={{ fontSize: 12, color: '#666' }}>{t.keterangan || '-'} | {formatJam(t.updated_at)}</div>
        </div>
      ))}
    </div>
  )
}
