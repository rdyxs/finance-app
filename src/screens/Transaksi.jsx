"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Transaksi({ user, tokoId, toko, onMenu, autoOpen, onAutoOpened }) {
  const [list, setList] = useState([])
  const [akuns, setAkuns] = useState([])
  const [kategoris, setKategoris] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [mode, setMode] = useState('biasa')
  const [filterMenu, setFilterMenu] = useState('masuk')
  const [dariDashboard, setDariDashboard] = useState(false)

  const [akunId, setAkunId] = useState('')
  const [akunTujuanId, setAkunTujuanId] = useState('')
  const [tanggal, setTanggal] = useState(new Date().toISOString().slice(0, 10))
  const [kategoriId, setKategoriId] = useState('')
  const [jenis, setJenis] = useState('masuk')
  const [nominalStr, setNominalStr] = useState('')
  const [keterangan, setKeterangan] = useState('')
  const [editId, setEditId] = useState(null)

  const tokoIdNum = tokoId ? Number(tokoId) : null
  function nilai(t) { return Number(t.jumlah ?? t.nominal ?? t.amount ?? 0) || 0 }
  function parseNominal(str) {
    if (!str) return 0
    let s = String(str).trim()
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/[^0-9.]/g, '')
    return Number(s) || 0
  }
  function formatKetik(str) {
    if (!str) return ''
    const parts = String(str).split(',')
    const intPart = parts[0].replace(/[^0-9]/g, '')
    if (!intPart) return parts.length > 1 ? ',' + (parts[1] || '') : ''
    const grouped = Number(intPart).toLocaleString('id-ID')
    if (parts.length > 1) return grouped + ',' + parts[1].replace(/[^0-9]/g, '').slice(0, 2)
    return grouped
  }
  function onNominalChange(e) {
    const v = e.target.value
    if (!/^[0-9.,]*$/.test(v)) return
    setNominalStr(formatKetik(v))
  }

  // SISA SALDO PER AKUN DARI SEMUA TRANSAKSI
  function saldoAkun(id) {
    let s = 0
    list.forEach(t => {
      if (String(t.akun_id) !== String(id)) return
      const j = nilai(t)
      if (String(t.jenis).toLowerCase() === 'masuk') s += j
      else if (String(t.jenis).toLowerCase() === 'keluar') s -= j
    })
    return s
  }
  function namaAkun(id) { const a = akuns.find(x => String(x.id) === String(id)); return a ? a.nama : '-' }
  function namaKategori(id) { const k = kategoris.find(x => String(x.id) === String(id)); return k ? k.nama : '-' }

  async function load() {
    if (!tokoIdNum) { setList([]); setAkuns([]); setKategoris([]); setLoading(false); return }
    setLoading(true)
    const [rAkun, rKat] = await Promise.all([
      supabase.from('akuns').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true }),
      supabase.from('kategoris').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true }),
    ])
    const akunList = rAkun.data || []
    setAkuns(akunList)
    setKategoris(rKat.data || [])
    const akunIds = akunList.map(a => a.id)
    if (akunIds.length === 0) { setList([]); setLoading(false); return }
    const rTrx = await supabase.from('transaksis').select('*').in('akun_id', akunIds).order('tanggal', { ascending: false }).order('created_at', { ascending: false })
    setList(rTrx.data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [tokoId])

  useEffect(() => {
    if (autoOpen && akuns.length > 0) {
      setDariDashboard(true)
      resetForm('masuk', 'biasa', 'masuk')
      if (onAutoOpened) onAutoOpened()
    }
  }, [autoOpen, akuns])

  // KETERANGAN OTOMATIS PINDAH DANA: DARI AKUN -> KE AKUN
  useEffect(() => {
    if (mode === 'pindah' && !editId && akunId && akunTujuanId) {
      setKeterangan(`${namaAkun(akunId)} → ${namaAkun(akunTujuanId)}`)
    }
  }, [akunId, akunTujuanId, mode])

  function resetForm(jenisBaru, modeBaru, filterBaru) {
    setEditId(null); setMode(modeBaru || 'biasa')
    if (filterBaru) setFilterMenu(filterBaru)
    setAkunId(akuns[0] ? String(akuns[0].id) : '')
    setAkunTujuanId(akuns[1] ? String(akuns[1].id) : '')
    setTanggal(new Date().toISOString().slice(0, 10))
    setKategoriId('') // KATEGORI DEFAULT KOSONG
    setJenis(jenisBaru || 'masuk'); setNominalStr('')
    // KALAU PINDAH, KETERANGAN LANGSUNG AUTO
    if ((modeBaru || 'biasa') === 'pindah' && akuns[0] && akuns[1]) setKeterangan(`${akuns[0].nama} → ${akuns[1].nama}`)
    else setKeterangan('')
    setShowForm(true)
  }
  function bukaEdit(x) {
    setEditId(x.id); setMode(x.keterangan && String(x.keterangan).startsWith('[Pindah Dana]') ? 'pindah' : 'biasa')
    setAkunId(x.akun_id ? String(x.akun_id) : '')
    setTanggal(x.tanggal ? String(x.tanggal).slice(0, 10) : new Date().toISOString().slice(0, 10))
    setKategoriId(x.kategori_id ? String(x.kategori_id) : '')
    setJenis(String(x.jenis || 'masuk').toLowerCase())
    setNominalStr(nilai(x) ? new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(nilai(x)) : '')
    setKeterangan(String(x.keterangan || '').replace('[Pindah Dana] ', '').replace('[Pindah Dana]', ''))
    setShowForm(true)
  }
  function tutupForm() { setShowForm(false); setEditId(null); setNominalStr(''); setKeterangan('') }

  async function simpan() {
    if (!tokoIdNum) return alert('Pilih toko dulu')
    const jumlah = parseNominal(nominalStr)
    if (!jumlah || jumlah <= 0) return alert('Nominal harus diisi & lebih dari 0')
    if (!tanggal) return alert('Tanggal harus diisi')
    const now = new Date().toISOString()
    const namaUser = user?.nama || user?.username || '-'
    const kembaliKeDashboard = dariDashboard

    if (mode === 'pindah' && !editId) {
      if (!akunId || !akunTujuanId) return alert('Pilih akun asal & akun tujuan')
      if (akunId === akunTujuanId) return alert('Akun asal & tujuan tidak boleh sama')
      // TIDAK BOLEH MELEBIHI SISA SALDO
      const sisa = saldoAkun(akunId)
      if (jumlah > sisa) return alert(`Saldo ${namaAkun(akunId)} tidak cukup.\nSisa saldo: Rp ${new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2 }).format(sisa)}\nYang mau dipindah: Rp ${new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2 }).format(jumlah)}`)
      const ketUser = keterangan.trim() || `${namaAkun(akunId)} → ${namaAkun(akunTujuanId)}`
      const ket = `[Pindah Dana] ${ketUser}`
      const { error } = await supabase.from('transaksis').insert([
        { tanggal, akun_id: Number(akunId), kategori_id: kategoriId ? Number(kategoriId) : null, jenis: 'keluar', jumlah, keterangan: ket, created_by: namaUser, updated_by: namaUser, updated_at: now },
        { tanggal, akun_id: Number(akunTujuanId), kategori_id: kategoriId ? Number(kategoriId) : null, jenis: 'masuk', jumlah, keterangan: ket, created_by: namaUser, updated_by: namaUser, updated_at: now },
      ])
      if (error) return alert(error.message)
      setFilterMenu('pindah'); setDariDashboard(false); tutupForm(); await load()
      if (kembaliKeDashboard && onMenu) onMenu()
      return
    }

    if (!akunId) return alert('Pilih akun dulu')
    // KATEGORI BOLEH KOSONG, TIDAK WAJIB LAGI
    if (editId) {
      const { error } = await supabase.from('transaksis').update({ tanggal, akun_id: Number(akunId), kategori_id: kategoriId ? Number(kategoriId) : null, jenis, jumlah, keterangan: keterangan.trim(), updated_at: now, updated_by: namaUser }).eq('id', editId)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('transaksis').insert([{ tanggal, akun_id: Number(akunId), kategori_id: kategoriId ? Number(kategoriId) : null, jenis, jumlah, keterangan: keterangan.trim(), created_by: namaUser, updated_by: namaUser, updated_at: now }])
      if (error) return alert(error.message)
    }
    setFilterMenu(jenis === 'masuk' ? 'masuk' : 'keluar')
    setDariDashboard(false); tutupForm(); await load()
    if (kembaliKeDashboard && onMenu) onMenu()
  }

  async function hapus(id) {
    if (!confirm('Yakin hapus transaksi ini?')) return
    const { error } = await supabase.from('transaksis').delete().eq('id', id)
    if (error) return alert(error.message)
    load()
  }

  function fmt(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
  function fmtRp(n) { return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0) }
  function fmtTgl(s) { if (!s) return '-'; return new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) }
  function isPindah(t) { return String(t.keterangan || '').startsWith('[Pindah Dana]') }

  const listFilter = list.filter(t => {
    if (filterMenu === 'pindah') return isPindah(t)
    if (filterMenu === 'masuk') return String(t.jenis).toLowerCase() === 'masuk' && !isPindah(t)
    if (filterMenu === 'keluar') return String(t.jenis).toLowerCase() === 'keluar' && !isPindah(t)
    return true
  })
  const judulFilter = filterMenu === 'masuk' ? 'MASUK DANA' : filterMenu === 'keluar' ? 'KELUAR DANA' : 'PINDAH DANA'

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      {/* TULISAN TRANSAKSI BIRU KANAN ATAS DIHAPUS */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', justifyContent: 'flex-start' }}>
        <button onClick={() => resetForm('masuk', 'biasa', 'masuk')} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>MASUK DANA</button>
        <button onClick={() => resetForm('keluar', 'biasa', 'keluar')} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>KELUAR DANA</button>
        <button onClick={() => resetForm('keluar', 'pindah', 'pindah')} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>PINDAH DANA</button>
      </div>

      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? (mode === 'pindah' ? 'Edit PINDAH DANA' : jenis === 'masuk' ? 'Edit MASUK DANA' : 'Edit KELUAR DANA') : mode === 'pindah' ? 'PINDAH DANA' : jenis === 'masuk' ? 'MASUK DANA' : 'KELUAR DANA'}</b>
          {mode === 'pindah' ? (
            <>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Dari Akun</label>
              <select value={akunId} onChange={e => setAkunId(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0 2px', boxSizing: 'border-box' }}>
                <option value="">-- Pilih Akun Asal --</option>
                {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
              </select>
              {/* SISA SALDO AKUN ASAL */}
              {akunId && <div style={{ fontSize: 12, color: saldoAkun(akunId) < 0 ? '#dc2626' : '#16a34a', marginBottom: 6 }}>Sisa saldo: Rp {fmtRp(saldoAkun(akunId))}</div>}
              <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Ke Akun</label>
              <select value={akunTujuanId} onChange={e => setAkunTujuanId(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0 2px', boxSizing: 'border-box' }}>
                <option value="">-- Pilih Akun Tujuan --</option>
                {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
              </select>
              {akunTujuanId && <div style={{ fontSize: 12, color: saldoAkun(akunTujuanId) < 0 ? '#dc2626' : '#16a34a', marginBottom: 6 }}>Sisa saldo: Rp {fmtRp(saldoAkun(akunTujuanId))}</div>}
            </>
          ) : (
            <>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Akun</label>
              <select value={akunId} onChange={e => setAkunId(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }}>
                <option value="">-- Pilih Akun --</option>
                {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
              </select>
            </>
          )}
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Tanggal</label>
          <input type="date" value={tanggal} onChange={e => setTanggal(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Kategori</label>
          <select value={kategoriId} onChange={e => setKategoriId(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }}>
            <option value="">-- Pilih Kategori --</option>
            {kategoris.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
          </select>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Nominal</label>
          <input value={nominalStr} onChange={onNominalChange} placeholder="0" inputMode="decimal" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
          {mode === 'pindah' && akunId && parseNominal(nominalStr) > saldoAkun(akunId) && <div style={{ fontSize: 12, color: '#dc2626', marginBottom: 6 }}>Nominal melebihi sisa saldo {namaAkun(akunId)} (Rp {fmtRp(saldoAkun(akunId))})</div>}
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Keterangan</label>
          <input value={keterangan} onChange={e => setKeterangan(e.target.value)} placeholder="Keterangan..." style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0 12px', boxSizing: 'border-box' }} onKeyDown={e => { if (e.key === 'Enter') simpan() }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={simpan} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      <b style={{ fontSize: 14 }}>Daftar Transaksi {toko ? `- ${toko.nama || toko.nama_toko || toko.name}` : ''} - {judulFilter}</b>
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {loading && <div style={{ textAlign: 'center', color: '#888' }}>Loading...</div>}
        {!loading && listFilter.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada transaksi {judulFilter} untuk toko ini.</div>}
        {listFilter.map(x => {
          const isMasuk = String(x.jenis).toLowerCase() === 'masuk'
          return (
            <div key={x.id} style={{ background: '#fff', padding: '12px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              {/* URUTAN HISTORI: TANGGAL -> NAMA AKUN -> KATEGORI -> KETERANGAN */}
              <div style={{ minWidth: 0 }}>
                <b style={{ fontSize: 14 }}>{fmtTgl(x.tanggal)}</b>
                <div style={{ fontSize: 13, fontWeight: 'bold', marginTop: 2 }}>{namaAkun(x.akun_id)}</div>
                <div style={{ fontSize: 12, color: '#555' }}>{namaKategori(x.kategori_id) === '-' ? 'Tanpa Kategori' : namaKategori(x.kategori_id)}</div>
                <div style={{ fontSize: 12, color: '#888' }}>{String(x.keterangan || '-').replace('[Pindah Dana] ', '')}</div>
                <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>Terakhir update: {x.updated_by || x.created_by || '-'} • {x.updated_at ? new Date(x.updated_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}</div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 8 }}>
                <b style={{ fontSize: 14, color: isMasuk ? '#16a34a' : '#dc2626' }}>{isMasuk ? '+' : '-'} Rp {fmt(nilai(x))}</b>
                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 4 }}>
                  <button onClick={() => bukaEdit(x)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#eef2ff', cursor: 'pointer' }}>Edit</button>
                  <button onClick={() => hapus(x.id)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', cursor: 'pointer' }}>Hapus</button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
