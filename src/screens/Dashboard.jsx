"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Dashboard({ user, tokoId, toko, onMenu }) {
  const [akuns, setAkuns] = useState([])
  const [saldoPerAkun, setSaldoPerAkun] = useState({})
  const [loading, setLoading] = useState(true)
  const [selectedAkun, setSelectedAkun] = useState(null)
  const [histori, setHistori] = useState([])
  const [kategoris, setKategoris] = useState({})
  const [loadingHistori, setLoadingHistori] = useState(false)

  const tokoIdNum = tokoId ? Number(tokoId) : null

  useEffect(() => {
    if (!tokoIdNum) { setAkuns([]); setSaldoPerAkun({}); setSelectedAkun(null); setLoading(false); return }
    setSelectedAkun(null)
    load()
  }, [tokoId])

  async function load() {
    setLoading(true)
    const { data: listAkun } = await supabase.from('akuns').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true })
    const akunList = listAkun || []
    setAkuns(akunList)

    const { data: listKat } = await supabase.from('kategoris').select('id,nama').eq('toko_id', tokoIdNum)
    const katMap = {}
    ;(listKat || []).forEach(k => { katMap[k.id] = k.nama })
    setKategoris(katMap)

    const { data: trx } = await supabase.from('transaksis').select('*').eq('toko_id', tokoIdNum)
    const listTrx = trx || []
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

  // KLIK AKUN -> BUKA HISTORI TRANSAKSI AKUN ITU
  async function bukaHistori(akun) {
    setSelectedAkun(akun)
    setLoadingHistori(true)
    const { data } = await supabase.from('transaksis').select('*').eq('toko_id', tokoIdNum).eq('akun_id', akun.id).order('tanggal', { ascending: true }).order('created_at', { ascending: true })
    setHistori(data || [])
    setLoadingHistori(false)
  }

  function fmt(n) {
    const v = Number(n) || 0
    return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }
  function fmtTgl(s) {
    if (!s) return '-'
    return new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
  }
  function fmtTglJam(s) {
    if (!s) return '-'
    return new Date(s).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  }

  const totalSaldo = akuns.reduce((sum, a) => sum + (Number(saldoPerAkun[a.id]) || 0), 0)

  // HITUNG SALDO BERJALAN PER BARIS HISTORI
  let saldoJalan = 0
  const historiDenganSaldo = histori.map(t => {
    const nominal = Number(t.nominal ?? t.jumlah ?? t.amount ?? 0) || 0
    const jenis = String(t.jenis ?? t.tipe ?? t.type ?? '').toLowerCase()
    const masuk = (jenis === 'masuk' || jenis === 'in' || jenis === 'pemasukan') ? nominal : 0
    const keluar = (jenis === 'keluar' || jenis === 'out' || jenis === 'pengeluaran') ? nominal : 0
    saldoJalan += masuk - keluar
    return { ...t, masuk, keluar, saldoJalan }
  })

  // KALAU LAGI BUKA HISTORI, TAMPILIN HALAMAN HISTORI
  if (selectedAkun) {
    return (
      <div style={{ padding: 16, maxWidth: 960, margin: '0 auto' }}>
        <button onClick={() => setSelectedAkun(null)} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#e5e7eb', fontWeight: 'bold', cursor: 'pointer', marginBottom: 12 }}>← Kembali</button>
        <b style={{ display: 'block', color: '#2563eb', fontSize: 16, marginBottom: 4 }}>📒 Histori - {selectedAkun.nama}</b>
        <div style={{ fontSize: 13, color: '#888', marginBottom: 12 }}>Saldo Akhir: <b style={{ color: '#000' }}>Rp {fmt(saldoPerAkun[selectedAkun.id])}</b> &nbsp;|&nbsp; Toko: {toko ? (toko.nama || toko.nama_toko || toko.name) : '-'}</div>

        <div style={{ background: '#fff', borderRadius: 8, overflow: 'auto', border: '1px solid #000' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 820 }}>
            <thead>
              <tr style={{ background: '#ffff00' }}>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'left', whiteSpace: 'nowrap' }}>Tanggal</th>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'left' }}>Kategori</th>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'right', whiteSpace: 'nowrap' }}>Masuk</th>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'right', whiteSpace: 'nowrap' }}>Keluar</th>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'right', whiteSpace: 'nowrap' }}>Saldo</th>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'left' }}>Keterangan</th>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'left', whiteSpace: 'nowrap' }}>Tanggal Dibuat</th>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'left', whiteSpace: 'nowrap' }}>User Terakhir Update</th>
              </tr>
            </thead>
            <tbody>
              {loadingHistori && <tr><td colSpan={8} style={{ padding: 12, textAlign: 'center', color: '#888' }}>Loading...</td></tr>}
              {!loadingHistori && historiDenganSaldo.length === 0 && <tr><td colSpan={8} style={{ padding: 12, textAlign: 'center', color: '#888' }}>Belum ada transaksi untuk akun ini.</td></tr>}
              {historiDenganSaldo.map((t, i) => (
                <tr key={t.id} style={{ background: i % 2 === 0 ? '#fff' : '#d9eefb' }}>
                  <td style={{ padding: '6px 8px', border: '1px solid #ddd', whiteSpace: 'nowrap' }}>{fmtTgl(t.tanggal ?? t.tgl ?? t.created_at)}</td>
                  <td style={{ padding: '6px 8px', border: '1px solid #ddd' }}>{kategoris[t.kategori_id ?? t.kategori] || t.kategori_nama || t.kategori || '-'}</td>
                  <td style={{ padding: '6px 8px', border: '1px solid #ddd', textAlign: 'right' }}>{t.masuk ? fmt(t.masuk) : '-'}</td>
                  <td style={{ padding: '6px 8px', border: '1px solid #ddd', textAlign: 'right' }}>{t.keluar ? fmt(t.keluar) : '-'}</td>
                  <td style={{ padding: '6px 8px', border: '1px solid #ddd', textAlign: 'right', fontWeight: 'bold' }}>{fmt(t.saldoJalan)}</td>
                  <td style={{ padding: '6px 8px', border: '1px solid #ddd' }}>{t.keterangan ?? t.note ?? t.deskripsi ?? '-'}</td>
                  {/* TANGGAL DIBUAT = TANGGAL TERAKHIR DI-UPDATE, JADI KALAU DI-EDIT IKUT JADI TERBARU */}
                  <td style={{ padding: '6px 8px', border: '1px solid #ddd', whiteSpace: 'nowrap' }}>{fmtTglJam(t.updated_at || t.created_at)}</td>
                  <td style={{ padding: '6px 8px', border: '1px solid #ddd', whiteSpace: 'nowrap' }}>{t.updated_by || t.updated_user || t.created_by || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: 12, color: '#888', marginTop: 8 }}>Geser tabel ke kanan kalau di HP untuk lihat kolom Tanggal Dibuat & User Terakhir Update.</div>
      </div>
    )
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      {/* TABEL DAFTAR AKUN - KLIK BARIS UNTUK LIHAT HISTORI */}
      <div style={{ background: '#fff', borderRadius: 8, overflow: 'hidden', border: '1px solid #000', marginBottom: 16 }}>
        <div style={{ display: 'flex', background: '#ffff00', borderBottom: '1px solid #000', fontWeight: 'bold', fontSize: 14 }}>
          <div style={{ flex: 1, padding: '6px 10px', borderRight: '1px solid #000' }}>Daftar Akun</div>
          <div style={{ width: 130, padding: '6px 10px', textAlign: 'right' }}>Saldo</div>
        </div>
        {loading && <div style={{ padding: 12, textAlign: 'center', color: '#888', fontSize: 13 }}>Loading...</div>}
        {!loading && akuns.length === 0 && <div style={{ padding: 12, textAlign: 'center', color: '#888', fontSize: 13 }}>Belum ada akun untuk toko ini.</div>}
        {akuns.map((a, i) => (
          <div key={a.id} onClick={() => bukaHistori(a)} style={{ display: 'flex', background: i % 2 === 0 ? '#ffffff' : '#d9eefb', borderBottom: '1px solid #ddd', fontSize: 14, cursor: 'pointer' }}>
            <div style={{ flex: 1, padding: '6px 10px', borderRight: '1px solid #ddd', fontWeight: 'bold' }}>{a.nama} <span style={{ fontSize: 11, color: '#2563eb', fontWeight: 'normal' }}>›</span></div>
            <div style={{ width: 130, padding: '6px 10px', textAlign: 'right', fontWeight: 'bold', color: (Number(saldoPerAkun[a.id]) || 0) < 0 ? '#dc2626' : '#000' }}>{fmt(saldoPerAkun[a.id])}</div>
          </div>
        ))}
        <div style={{ display: 'flex', background: '#ffff00', borderTop: '1px solid #000', fontWeight: 'bold', fontSize: 14 }}>
          <div style={{ flex: 1, padding: '6px 10px', borderRight: '1px solid #000', textAlign: 'right' }}>Jumlah Saldo</div>
          <div style={{ width: 130, padding: '6px 10px', textAlign: 'right' }}>{fmt(totalSaldo)}</div>
        </div>
      </div>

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
