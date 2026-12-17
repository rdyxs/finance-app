"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Dashboard({ user, tokoId, toko, onMenu }) {
  const [akuns, setAkuns] = useState([])
  const [saldoPerAkun, setSaldoPerAkun] = useState({})
  const [loading, setLoading] = useState(true)
  const [selectedAkun, setSelectedAkun] = useState(null) // null = Daftar Akun, 'semua' = Semua Akun, atau objek akun
  const [histori, setHistori] = useState([])
  const [kategoris, setKategoris] = useState({})
  const [loadingHistori, setLoadingHistori] = useState(false)
  const [filterHistori, setFilterHistori] = useState('semua') // semua | masuk | keluar | pindah

  const hariIni = new Date().toISOString().slice(0, 10)
  const sebulanLalu = (() => { const d = new Date(); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 10) })()
  const [tglMulai, setTglMulai] = useState(sebulanLalu)
  const [tglAkhir, setTglAkhir] = useState(hariIni)

  const tokoIdNum = tokoId ? Number(tokoId) : null
  function nilai(t) { return Number(t.jumlah ?? t.nominal ?? t.amount ?? 0) || 0 }
  function isPindah(t) { return String(t.keterangan || '').startsWith('[Pindah Dana]') }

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
    const akunIds = akunList.map(a => a.id)
    let listTrx = []
    if (akunIds.length > 0) {
      const { data: trx } = await supabase.from('transaksis').select('*').in('akun_id', akunIds)
      listTrx = trx || []
    }
    const saldoMap = {}
    akunList.forEach(a => { saldoMap[a.id] = 0 })
    listTrx.forEach(t => {
      const akunId = t.akun_id ?? t.akun ?? t.id_akun
      if (akunId == null || !(akunId in saldoMap)) return
      const jumlah = nilai(t)
      const jenis = String(t.jenis ?? t.tipe ?? t.type ?? '').toLowerCase()
      if (jenis === 'masuk' || jenis === 'in' || jenis === 'pemasukan') saldoMap[akunId] += jumlah
      else if (jenis === 'keluar' || jenis === 'out' || jenis === 'pengeluaran') saldoMap[akunId] -= jumlah
    })
    setSaldoPerAkun(saldoMap)
    setLoading(false)
  }

  async function bukaHistori(akun) {
    setSelectedAkun(akun)
    setFilterHistori('semua')
    setLoadingHistori(true)
    const { data } = await supabase.from('transaksis').select('*').eq('akun_id', akun.id).order('tanggal', { ascending: true }).order('created_at', { ascending: true })
    setHistori(data || [])
    setLoadingHistori(false)
  }
  async function bukaHistoriSemua() {
    setSelectedAkun('semua')
    setFilterHistori('semua')
    setLoadingHistori(true)
    const akunIds = akuns.map(a => a.id)
    if (akunIds.length === 0) { setHistori([]); setLoadingHistori(false); return }
    const { data } = await supabase.from('transaksis').select('*').in('akun_id', akunIds).order('tanggal', { ascending: true }).order('created_at', { ascending: true })
    setHistori(data || [])
    setLoadingHistori(false)
  }
  // GANTI AKUN DARI DROPDOWN HISTORI
  async function gantiHistoriAkun(val) {
    if (val === 'semua') { bukaHistoriSemua(); return }
    const akun = akuns.find(a => String(a.id) === String(val))
    if (akun) bukaHistori(akun)
  }

  function fmt(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
  function fmtTgl(s) { if (!s) return '-'; return new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) }
  function fmtTglJam(s) { if (!s) return '-'; return new Date(s).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) }
  function namaAkun(id) { const a = akuns.find(x => String(x.id) === String(id)); return a ? a.nama : '-' }

  const totalSaldo = akuns.reduce((sum, a) => sum + (Number(saldoPerAkun[a.id]) || 0), 0)

  // ===== HITUNGAN HISTORI =====
  const isSemua = selectedAkun === 'semua'
  // Saldo awal sebelum Tanggal Mulai (biar Saldo berjalan tetap bener)
  const saldoAwalHistori = histori.filter(t => String(t.tanggal || '').slice(0, 10) < tglMulai).reduce((s, t) => {
    const j = nilai(t)
    return s + (String(t.jenis).toLowerCase() === 'masuk' ? j : -j)
  }, 0)
  // Filter tanggal + menu MASUK / KELUAR / PINDAH DANA
  const historiFilter = histori.filter(t => {
    const tgl = String(t.tanggal || '').slice(0, 10)
    if (tglMulai && tgl < tglMulai) return false
    if (tglAkhir && tgl > tglAkhir) return false
    if (filterHistori === 'masuk') return String(t.jenis).toLowerCase() === 'masuk' && !isPindah(t)
    if (filterHistori === 'keluar') return String(t.jenis).toLowerCase() === 'keluar' && !isPindah(t)
    if (filterHistori === 'pindah') return isPindah(t)
    return true
  })
  const jumlahMasukHistori = historiFilter.filter(t => String(t.jenis).toLowerCase() === 'masuk').reduce((s, t) => s + nilai(t), 0)
  const jumlahKeluarHistori = historiFilter.filter(t => String(t.jenis).toLowerCase() === 'keluar').reduce((s, t) => s + nilai(t), 0)
  // Saldo Akhir = total saldo akun yang dipilih (atau total semua kalau Semua Akun)
  const saldoAkhirHistori = isSemua ? totalSaldo : (selectedAkun ? (Number(saldoPerAkun[selectedAkun.id]) || 0) : 0)

  // Saldo berjalan per baris (mulai dari saldo awal sebelum filter tanggal)
  let saldoJalan = saldoAwalHistori
  // Kalau filter menu MASUK / KELUAR / PINDAH, saldo berjalan tetap dari saldo awal + akumulasi yang tampil
  const historiDenganSaldo = historiFilter.map(t => {
    const jumlah = nilai(t)
    const jenis = String(t.jenis ?? t.tipe ?? t.type ?? '').toLowerCase()
    const masuk = (jenis === 'masuk' || jenis === 'in' || jenis === 'pemasukan') ? jumlah : 0
    const keluar = (jenis === 'keluar' || jenis === 'out' || jenis === 'pengeluaran') ? jumlah : 0
    saldoJalan += masuk - keluar
    return { ...t, masuk, keluar, saldoJalan }
  })

  // ===== HALAMAN HISTORI =====
  if (selectedAkun) {
    return (
      <div style={{ padding: 16, maxWidth: 960, margin: '0 auto' }}>
        {/* DROPDOWN HISTORI AKUN + SEMUA AKUN - GANTI "Histori - BCA", TANPA TOMBOL KEMBALI */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
          <b style={{ color: '#2563eb', fontSize: 16 }}>Histori Akun</b>
          <select value={isSemua ? 'semua' : String(selectedAkun.id)} onChange={e => gantiHistoriAkun(e.target.value)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>
            <option value="semua">Semua Akun</option>
            {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
          </select>
          <span style={{ fontSize: 13, color: '#888' }}>Toko: {toko ? (toko.nama || toko.nama_toko || toko.name) : '-'}</span>
        </div>

        {/* TOMBOL MENU MASUK / KELUAR / PINDAH DANA */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
          <button onClick={() => setFilterHistori('semua')} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: filterHistori === 'semua' ? '#2563eb' : '#e5e7eb', color: filterHistori === 'semua' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>Semua</button>
          <button onClick={() => setFilterHistori('masuk')} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: filterHistori === 'masuk' ? '#16a34a' : '#e5e7eb', color: filterHistori === 'masuk' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>Masuk</button>
          <button onClick={() => setFilterHistori('keluar')} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: filterHistori === 'keluar' ? '#dc2626' : '#e5e7eb', color: filterHistori === 'keluar' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>Keluar</button>
          <button onClick={() => setFilterHistori('pindah')} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: filterHistori === 'pindah' ? '#2563eb' : '#e5e7eb', color: filterHistori === 'pindah' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>Pindah Dana</button>
        </div>

        {/* FILTER TANGGAL MULAI S/D AKHIR */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginBottom: 10, flexWrap: 'wrap' }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Tanggal Mulai</label>
            <input type="date" value={tglMulai} onChange={e => setTglMulai(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }} />
          </div>
          <div style={{ paddingBottom: 8, fontWeight: 'bold' }}>s/d</div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Tanggal Akhir</label>
            <input type="date" value={tglAkhir} onChange={e => setTglAkhir(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }} />
          </div>
        </div>

        {/* JUMLAH MASUK | JUMLAH KELUAR | SALDO AKHIR */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 140, background: '#dcfce7', padding: 10, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11, color: '#166534' }}>Jumlah Masuk</div><b style={{ color: '#166534' }}>Rp {fmt(jumlahMasukHistori)}</b></div>
          <div style={{ flex: 1, minWidth: 140, background: '#fee2e2', padding: 10, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11, color: '#991b1b' }}>Jumlah Keluar</div><b style={{ color: '#991b1b' }}>Rp {fmt(jumlahKeluarHistori)}</b></div>
          <div style={{ flex: 1, minWidth: 140, background: '#fef9c3', padding: 10, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11, color: '#854d0e' }}>Saldo Akhir</div><b style={{ color: '#854d0e' }}>Rp {fmt(saldoAkhirHistori)}</b></div>
        </div>

        <div style={{ background: '#fff', borderRadius: 8, overflow: 'auto', border: '1px solid #000' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 860 }}>
            <thead>
              <tr style={{ background: '#ffff00' }}>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'left', whiteSpace: 'nowrap' }}>Tanggal</th>
                {isSemua && <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'left' }}>Akun</th>}
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'right', whiteSpace: 'nowrap' }}>Masuk</th>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'right', whiteSpace: 'nowrap' }}>Keluar</th>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'right', whiteSpace: 'nowrap' }}>Saldo</th>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'left' }}>Keterangan</th>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'left' }}>Kategori</th>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'left', whiteSpace: 'nowrap' }}>Tanggal Dibuat</th>
                <th style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'left', whiteSpace: 'nowrap' }}>User Update</th>
              </tr>
            </thead>
            <tbody>
              {loadingHistori && <tr><td colSpan={9} style={{ padding: 12, textAlign: 'center', color: '#888' }}>Loading...</td></tr>}
              {!loadingHistori && historiDenganSaldo.length === 0 && <tr><td colSpan={9} style={{ padding: 12, textAlign: 'center', color: '#888' }}>Belum ada transaksi di rentang tanggal ini.</td></tr>}
              {historiDenganSaldo.map((t, i) => {
                const kat = isPindah(t) ? '---' : (kategoris[t.kategori_id ?? t.kategori] || t.kategori_nama || t.kategori || '-')
                return (
                  <tr key={t.id} style={{ background: i % 2 === 0 ? '#fff' : '#d9eefb' }}>
                    <td style={{ padding: '6px 8px', border: '1px solid #ddd', whiteSpace: 'nowrap' }}>{fmtTgl(t.tanggal ?? t.tgl ?? t.created_at)}</td>
                    {isSemua && <td style={{ padding: '6px 8px', border: '1px solid #ddd', fontWeight: 'bold' }}>{namaAkun(t.akun_id)}</td>}
                    <td style={{ padding: '6px 8px', border: '1px solid #ddd', textAlign: 'right' }}>{t.masuk ? fmt(t.masuk) : '-'}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #ddd', textAlign: 'right' }}>{t.keluar ? fmt(t.keluar) : '-'}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #ddd', textAlign: 'right', fontWeight: 'bold' }}>{fmt(t.saldoJalan)}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #ddd' }}>{String(t.keterangan || '-').replace('[Pindah Dana] ', '')}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #ddd' }}>{kat}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #ddd', whiteSpace: 'nowrap' }}>{fmtTglJam(t.updated_at || t.created_at)}</td>
                    <td style={{ padding: '6px 8px', border: '1px solid #ddd', whiteSpace: 'nowrap' }}>{t.updated_by || t.updated_user || t.created_by || '-'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: 12, color: '#888', marginTop: 8 }}>Geser tabel ke kanan kalau di HP untuk lihat kolom Tanggal Dibuat & User Update.</div>
      </div>
    )
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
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
        <button onClick={() => onMenu && onMenu('transaksi')} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Transaksi</button>
        <button onClick={() => onMenu && onMenu('memo')} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Memo</button>
        <button onClick={() => onMenu && onMenu('akun')} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Akun</button>
        <button onClick={() => onMenu && onMenu('kategori')} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Kategori</button>
        <button onClick={() => onMenu && onMenu('toko')} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Kelola Toko</button>
        <button onClick={() => onMenu && onMenu('user')} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Kelola User</button>
      </div>
    </div>
  )
}
