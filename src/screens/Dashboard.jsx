"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Dashboard({ user, tokoId, toko, onMenu }) {
  const [akuns, setAkuns] = useState([])
  const [saldoPerAkun, setSaldoPerAkun] = useState({})
  const [loading, setLoading] = useState(true)

  const tokoIdNum = tokoId ? Number(tokoId) : null

  useEffect(() => {
    if (!tokoIdNum) { setAkuns([]); setSaldoPerAkun({}); setLoading(false); return }
    load()
  }, [tokoId])

  async function load() {
    setLoading(true)
    // 1. AMBIL DAFTAR AKUN TOKO INI
    const { data: listAkun } = await supabase.from('akuns').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true })
    const akunList = listAkun || []
    setAkuns(akunList)

    // 2. AMBIL SEMUA TRANSAKSI TOKO INI BUAT HITUNG SALDO
    const { data: trx } = await supabase.from('transaksis').select('*').eq('toko_id', tokoIdNum)
    const listTrx = trx || []

    // 3. HITUNG SALDO PER AKUN: MASUK - KELUAR
    const saldoMap = {}
    akunList.forEach(a => { saldoMap[a.id] = 0 })
    listTrx.forEach(t => {
      const akunId = t.akun_id ?? t.akun ?? t.id_akun
      if (akunId == null || !(akunId in saldoMap)) return
      const nominal = Number(t.nominal ?? t.jumlah ?? t.amount ?? 0) || 0
      const jenis = String(t.jenis ?? t.tipe ?? t.type ?? '').toLowerCase()
      if (jenis === 'masuk' || jenis === 'in' || jenis === 'pemasukan') saldoMap[akunId] += nominal
      else if (jenis === 'keluar' || jenis === 'out' || jenis === 'pengeluaran') saldoMap[akunId] -= nominal
    })
    setSaldoPerAkun(saldoMap)
    setLoading(false)
  }

  // FORMAT ANGKA KAYAK DI GAMBAR: 5,000.00 / -1,000.00
  function fmt(n) {
    const v = Number(n) || 0
    return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  const totalSaldo = akuns.reduce((sum, a) => sum + (Number(saldoPerAkun[a.id]) || 0), 0)

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      {/* TABEL SALDO PER AKUN - GANTI TOTAL MASUK / KELUAR / SALDO */}
      <div style={{ background: '#fff', borderRadius: 8, overflow: 'hidden', border: '1px solid #000', marginBottom: 16 }}>
        {/* HEADER KUNING */}
        <div style={{ display: 'flex', background: '#ffff00', borderBottom: '1px solid #000', fontWeight: 'bold', fontSize: 14 }}>
          <div style={{ flex: 1, padding: '6px 10px', borderRight: '1px solid #000' }}>Nama Akun</div>
          <div style={{ width: 130, padding: '6px 10px', textAlign: 'right' }}>Saldo</div>
        </div>

        {loading && <div style={{ padding: 12, textAlign: 'center', color: '#888', fontSize: 13 }}>Loading...</div>}
        {!loading && akuns.length === 0 && <div style={{ padding: 12, textAlign: 'center', color: '#888', fontSize: 13 }}>Belum ada akun untuk toko ini.</div>}

        {/* ISI - SELANG-SELING PUTIH / BIRU MUDA */}
        {akuns.map((a, i) => (
          <div key={a.id} style={{ display: 'flex', background: i % 2 === 0 ? '#ffffff' : '#d9eefb', borderBottom: '1px solid #ddd', fontSize: 14 }}>
            <div style={{ flex: 1, padding: '6px 10px', borderRight: '1px solid #ddd', fontWeight: 'bold' }}>{a.nama}</div>
            <div style={{ width: 130, padding: '6px 10px', textAlign: 'right', fontWeight: 'bold', color: (Number(saldoPerAkun[a.id]) || 0) < 0 ? '#dc2626' : '#000' }}>{fmt(saldoPerAkun[a.id])}</div>
          </div>
        ))}

        {/* TOTAL - KUNING */}
        <div style={{ display: 'flex', background: '#ffff00', borderTop: '1px solid #000', fontWeight: 'bold', fontSize: 14 }}>
          <div style={{ flex: 1, padding: '6px 10px', borderRight: '1px solid #000', textAlign: 'right' }}>Jumlah Saldo</div>
          <div style={{ width: 130, padding: '6px 10px', textAlign: 'right' }}>{fmt(totalSaldo)}</div>
        </div>
      </div>

      {/* MENU BAWAH - TETAP SAMA */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button onClick={() => onMenu && onMenu('transaksi')} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>🧾 Transaksi</button>
        <button onClick={() => onMenu && onMenu('memo')} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>📝 Memo</button>
        <button onClick={() => onMenu && onMenu('akun')} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>💳 Akun</button>
        <button onClick={() => onMenu && onMenu('kategori')} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>📂 Kategori</button>
        <button onClick={() => onMenu && onMenu('toko')} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>🏪 Kelola Toko</button>
        <button onClick={() => onMenu && onMenu('user')} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>👥 Kelola User</button>
      </div>
    </div>
  )
}
