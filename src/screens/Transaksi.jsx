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

  const [tanggal, setTanggal] = useState(new Date().toISOString().slice(0, 10))
  const [akunId, setAkunId] = useState('')
  const [akunTujuanId, setAkunTujuanId] = useState('')
  const [kategoriId, setKategoriId] = useState('')
  const [jenis, setJenis] = useState('masuk')
  const [nominal, setNominal] = useState('')
  const [keterangan, setKeterangan] = useState('')
  const [editId, setEditId] = useState(null)

  const tokoIdNum = tokoId ? Number(tokoId) : null

  async function load() {
    if (!tokoIdNum) { setList([]); setAkuns([]); setKategoris([]); setLoading(false); return }
    setLoading(true)
    const [rTrx, rAkun, rKat] = await Promise.all([
      supabase.from('transaksis').select('*').eq('toko_id', tokoIdNum).order('tanggal', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('akuns').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true }),
      supabase.from('kategoris').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true }),
    ])
    setList(rTrx.data || [])
    setAkuns(rAkun.data || [])
    setKategoris(rKat.data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [tokoId])

  // DARI DASHBOARD KLIK TRANSAKSI -> LANGSUNG BUKA FORM TAMBAH
  useEffect(() => {
    if (autoOpen && akuns.length > 0) {
      resetForm('masuk', 'biasa')
      if (onAutoOpened) onAutoOpened()
    }
  }, [autoOpen, akuns])

  function resetForm(jenisBaru, modeBaru) {
    setEditId(null); setMode(modeBaru || 'biasa')
    setTanggal(new Date().toISOString().slice(0, 10))
    setAkunId(akuns[0] ? String(akuns[0].id) : '')
    setAkunTujuanId(akuns[1] ? String(akuns[1].id) : '')
    setKategoriId(kategoris[0] ? String(kategoris[0].id) : '')
    setJenis(jenisBaru || 'masuk'); setNominal(''); setKeterangan('')
    setShowForm(true)
  }
  function bukaEdit(x) {
    setEditId(x.id); setMode('biasa')
    setTanggal(x.tanggal ? String(x.tanggal).slice(0, 10) : new Date().toISOString().slice(0, 10))
    setAkunId(x.akun_id ? String(x.akun_id) : '')
    setKategoriId(x.kategori_id ? String(x.kategori_id) : '')
    setJenis(String(x.jenis || 'masuk').toLowerCase())
    setNominal(String(x.nominal ?? x.jumlah ?? ''))
    setKeterangan(x.keterangan || '')
    setShowForm(true)
  }
  function tutupForm() { setShowForm(false); setEditId(null); setNominal(''); setKeterangan('') }

  async function simpan() {
    if (!tokoIdNum) return alert('Pilih toko dulu')
    if (!nominal || Number(nominal) <= 0) return alert('Nominal harus diisi & lebih dari 0')
    if (!tanggal) return alert('Tanggal harus diisi')
    const now = new Date().toISOString()
    const namaUser = user?.nama || user?.username || '-'

    if (mode === 'pindah' && !editId) {
      if (!akunId || !akunTujuanId) return alert('Pilih akun asal & akun tujuan')
      if (akunId === akunTujuanId) return alert('Akun asal & tujuan tidak boleh sama')
      const ket = keterangan.trim() || `Pindah Dana ${namaAkun(akunId)} → ${namaAkun(akunTujuanId)}`
      const { error } = await supabase.from('transaksis').insert([
        { toko_id: tokoIdNum, tanggal, akun_id: Number(akunId), kategori_id: kategoriId ? Number(kategoriId) : null, jenis: 'keluar', nominal: Number(nominal), keterangan: ket, created_by: namaUser, updated_by: namaUser, updated_at: now },
        { toko_id: tokoIdNum, tanggal, akun_id: Number(akunTujuanId), kategori_id: kategoriId ? Number(kategoriId) : null, jenis: 'masuk', nominal: Number(nominal), keterangan: ket, created_by: namaUser, updated_by: namaUser, updated_at: now },
      ])
      if (error) return alert(error.message)
      tutupForm(); load(); return
    }

    if (!akunId) return alert('Pilih akun dulu')
    if (!kategoriId) return alert('Pilih kategori dulu')
    if (editId) {
      const { error } = await supabase.from('transaksis').update({ tanggal, akun_id: Number(akunId), kategori_id: Number(kategoriId), jenis, nominal: Number(nominal), keterangan: keterangan.trim(), updated_at: now, updated_by: namaUser }).eq('id', editId).eq('toko_id', tokoIdNum)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('transaksis').insert([{ toko_id: tokoIdNum, tanggal, akun_id: Number(akunId), kategori_id: Number(kategoriId), jenis, nominal: Number(nominal), keterangan: keterangan.trim(), created_by: namaUser, updated_by: namaUser, updated_at: now }])
      if (error) return alert(error.message)
    }
    tutupForm(); load()
  }

  async function hapus(id) {
    if (!confirm('Yakin hapus transaksi ini?')) return
    const { error } = await supabase.from('transaksis').delete().eq('id', id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    load()
  }

  function namaAkun(id) { const a = akuns.find(x => String(x.id) === String(id)); return a ? a.nama : '-' }
  function namaKategori(id) { const k = kategoris.find(x => String(x.id) === String(id)); return k ? k.nama : '-' }
  function fmt(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
  function fmtTgl(s) { if (!s) return '-'; return new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) }

  const totalMasuk = list.filter(x => String(x.jenis).toLowerCase() === 'masuk').reduce((s, x) => s + (Number(x.nominal) || 0), 0)
  const totalKeluar = list.filter(x => String(x.jenis).toLowerCase() === 'keluar').reduce((s, x) => s + (Number(x.nominal) || 0), 0)

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', justifyContent: 'flex-start' }}>
        <button onClick={() => onMenu && onMenu()} title="Dashboard" style={{ width: 38, height: 38, borderRadius: 8, border: 'none', background: '#facc15', color: '#422006', fontWeight: 'bold', fontSize: 18, cursor: 'pointer' }}>🏠</button>
        <button onClick={() => resetForm('masuk', 'biasa')} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Masuk</button>
        <button onClick={() => resetForm('keluar', 'biasa')} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Keluar</button>
        <button onClick={() => resetForm('keluar', 'pindah')} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Pindah Dana</button>
        <b style={{ color: '#2563eb', fontSize: 16, marginLeft: 'auto' }}>🧾 Transaksi</b>
      </div>

      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? 'Edit Transaksi' : mode === 'pindah' ? 'Pindah Dana' : jenis === 'masuk' ? 'Tambah Masuk' : 'Tambah Keluar'}</b>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Tanggal</label>
          <input type="date" value={tanggal} onChange={e => setTanggal(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
          {mode === 'pindah' ? (
            <>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Dari Akun</label>
              <select value={akunId} onChange={e => setAkunId(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }}>
                <option value="">-- Pilih Akun Asal --</option>
                {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
              </select>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Ke Akun</label>
              <select value={akunTujuanId} onChange={e => setAkunTujuanId(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }}>
                <option value="">-- Pilih Akun Tujuan --</option>
                {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
              </select>
            </>
          ) : (
            <>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Akun</label>
              <select value={akunId} onChange={e => setAkunId(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }}>
                <option value="">-- Pilih Akun --</option>
                {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
              </select>
            </>
          )}
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Kategori</label>
          <select value={kategoriId} onChange={e => setKategoriId(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }}>
            <option value="">-- Pilih Kategori --</option>
            {kategoris.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
          </select>
          {mode === 'biasa' && (
            <div style={{ display: 'flex', gap: 8, margin: '6px 0' }}>
              <button onClick={() => setJenis('masuk')} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: jenis === 'masuk' ? '#16a34a' : '#e5e7eb', color: jenis === 'masuk' ? '#fff' : '#000', fontWeight: 'bold' }}>Masuk</button>
              <button onClick={() => setJenis('keluar')} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: jenis === 'keluar' ? '#dc2626' : '#e5e7eb', color: jenis === 'keluar' ? '#fff' : '#000', fontWeight: 'bold' }}>Keluar</button>
            </div>
          )}
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Nominal</label>
          <input value={nominal} onChange={e => setNominal(e.target.value.replace(/[^0-9]/g, ''))} placeholder="0" inputMode="numeric" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Keterangan</label>
          <input value={keterangan} onChange={e => setKeterangan(e.target.value)} placeholder="Keterangan..." style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0 12px', boxSizing: 'border-box' }} onKeyDown={e => { if (e.key === 'Enter') simpan() }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={simpan} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <div style={{ flex: 1, background: '#dcfce7', padding: 10, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11, color: '#166534' }}>Total Masuk</div><b style={{ color: '#166534' }}>Rp {fmt(totalMasuk)}</b></div>
        <div style={{ flex: 1, background: '#fee2e2', padding: 10, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11, color: '#991b1b' }}>Total Keluar</div><b style={{ color: '#991b1b' }}>Rp {fmt(totalKeluar)}</b></div>
      </div>

      <b style={{ fontSize: 14 }}>Daftar Transaksi {toko ? `- ${toko.nama || toko.nama_toko || toko.name}` : ''}</b>
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {loading && <div style={{ textAlign: 'center', color: '#888' }}>Loading...</div>}
        {!loading && list.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada transaksi untuk toko ini.</div>}
        {list.map(x => {
          const isMasuk = String(x.jenis).toLowerCase() === 'masuk'
          return (
            <div key={x.id} style={{ background: '#fff', padding: '12px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ minWidth: 0 }}>
                <b style={{ fontSize: 14 }}>{namaKategori(x.kategori_id)} • {namaAkun(x.akun_id)}</b>
                <div style={{ fontSize: 12, color: '#888' }}>{fmtTgl(x.tanggal)} • {x.keterangan || '-'}</div>
                <div style={{ fontSize: 11, color: '#888' }}>Terakhir update: {x.updated_by || x.created_by || '-'} • {x.updated_at ? new Date(x.updated_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}</div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 8 }}>
                <b style={{ fontSize: 14, color: isMasuk ? '#16a34a' : '#dc2626' }}>{isMasuk ? '+' : '-'} Rp {fmt(x.nominal)}</b>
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
