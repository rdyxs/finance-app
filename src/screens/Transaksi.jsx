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
  const [hapusSemuaChecked, setHapusSemuaChecked] = useState(false)

  // FILTER TANGGAL HISTORI - DEFAULT 1 BULAN TERAKHIR
  const hariIni = new Date().toISOString().slice(0, 10)
  const sebulanLalu = (() => { const d = new Date(); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 10) })()
  const [tglMulai, setTglMulai] = useState(sebulanLalu)
  const [tglAkhir, setTglAkhir] = useState(hariIni)

  const [akunId, setAkunId] = useState('')
  const [akunTujuanId, setAkunTujuanId] = useState('')
  const [tanggal, setTanggal] = useState(hariIni)
  const [kategoriId, setKategoriId] = useState('')
  const [jenis, setJenis] = useState('masuk')
  const [nominalStr, setNominalStr] = useState('')
  const [keterangan, setKeterangan] = useState('')
  const [editId, setEditId] = useState(null)
  const [editPasanganId, setEditPasanganId] = useState(null)

  const tokoIdNum = tokoId ? Number(tokoId) : null
  function nilai(t) { return Number(t.jumlah ?? t.nominal ?? t.amount ?? 0) || 0 }
  function parseNominal(str) {
    if (!str) return 0
    let s = String(str).trim()
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/\./g, '')
    s = s.replace(/[^0-9.]/g, '')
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
  function isPindah(t) { return String(t.keterangan || '').startsWith('[Pindah Dana]') }
  function cariPasangan(x) {
    return list.find(t => t.id !== x.id && String(t.keterangan) === String(x.keterangan) && String(t.tanggal).slice(0, 10) === String(x.tanggal).slice(0, 10) && nilai(t) === nilai(x) && String(t.akun_id) !== String(x.akun_id))
  }

  // HAPUS SEMUA - HARUS OK 10x BARU KEHAPUS
  async function prosesHapusSemua() {
    if (list.length === 0) { alert('Tidak ada transaksi untuk dihapus.'); setHapusSemuaChecked(false); return }
    for (let i = 1; i <= 10; i++) {
      const ok = confirm(`PERINGATAN ${i}/10 - HAPUS SEMUA TRANSAKSI\n\nKamu akan menghapus TOTAL ${list.length} transaksi (MASUK + KELUAR + PINDAH DANA) untuk toko ${toko ? (toko.nama || toko.nama_toko || toko.name) : ''}.\n\nData yang sudah dihapus TIDAK BISA dikembalikan!\n\nKlik OK untuk lanjut ke peringatan ${i + 1}/10, atau Batal untuk BATALKAN SEMUA.`)
      if (!ok) { alert('Hapus semua DIBATALKAN. Tidak ada transaksi yang dihapus.'); setHapusSemuaChecked(false); return }
    }
    const akunIds = akuns.map(a => a.id)
    const { error } = await supabase.from('transaksis').delete().in('akun_id', akunIds)
    if (error) { alert(error.message); setHapusSemuaChecked(false); return }
    alert(`Berhasil! ${list.length} transaksi sudah dihapus semua.`)
    setHapusSemuaChecked(false)
    load()
  }

  async function getKategoriPindahId() {
    const ada = kategoris.find(k => String(k.nama).trim() === '---')
    if (ada) return ada.id
    const { data, error } = await supabase.from('kategoris').insert([{ nama: '---', toko_id: tokoIdNum }]).select().single()
    if (!error && data) { setKategoris(prev => [...prev, data]); return data.id }
    return null
  }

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
      resetForm('masuk', 'biasa', 'masuk')
      if (onAutoOpened) onAutoOpened()
    }
  }, [autoOpen, akuns])

  useEffect(() => {
    if (mode === 'pindah' && !editId && akunId && akunTujuanId) {
      setKeterangan(`${namaAkun(akunId)} → ${namaAkun(akunTujuanId)}`)
    }
  }, [akunId, akunTujuanId, mode])

  function resetForm(jenisBaru, modeBaru, filterBaru) {
    setEditId(null); setEditPasanganId(null); setMode(modeBaru || 'biasa')
    if (filterBaru) setFilterMenu(filterBaru)
    setAkunId(akuns[0] ? String(akuns[0].id) : '')
    setAkunTujuanId(akuns[1] ? String(akuns[1].id) : '')
    setTanggal(hariIni)
    setKategoriId('')
    setJenis(jenisBaru || 'masuk'); setNominalStr('')
    if ((modeBaru || 'biasa') === 'pindah' && akuns[0] && akuns[1]) setKeterangan(`${akuns[0].nama} → ${akuns[1].nama}`)
    else setKeterangan('')
    setShowForm(true)
  }

  function bukaEdit(x) {
    setEditId(x.id)
    const pindah = isPindah(x)
    setMode(pindah ? 'pindah' : 'biasa')
    if (pindah) {
      const pasangan = cariPasangan(x)
      const keluar = String(x.jenis).toLowerCase() === 'keluar' ? x : (pasangan || x)
      const masuk = String(x.jenis).toLowerCase() === 'masuk' ? x : (pasangan || x)
      setAkunId(keluar.akun_id ? String(keluar.akun_id) : '')
      setAkunTujuanId(masuk.akun_id ? String(masuk.akun_id) : '')
      setEditId(keluar.id)
      setEditPasanganId(masuk.id !== keluar.id ? masuk.id : (pasangan ? pasangan.id : null))
      setJenis('keluar')
    } else {
      setEditPasanganId(null)
      setAkunId(x.akun_id ? String(x.akun_id) : '')
      setJenis(String(x.jenis || 'masuk').toLowerCase())
    }
    setTanggal(x.tanggal ? String(x.tanggal).slice(0, 10) : hariIni)
    setKategoriId(x.kategori_id ? String(x.kategori_id) : '')
    setNominalStr(nilai(x) ? new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(nilai(x)) : '')
    setKeterangan(String(x.keterangan || '').replace('[Pindah Dana] ', '').replace('[Pindah Dana]', ''))
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function tutupForm() { setShowForm(false); setEditId(null); setEditPasanganId(null); setNominalStr(''); setKeterangan('') }

  async function simpan() {
    if (!tokoIdNum) return alert('Pilih toko dulu')
    const jumlah = parseNominal(nominalStr)
    if (!jumlah || jumlah <= 0) return alert('Nominal harus diisi & lebih dari 0')
    if (!tanggal) return alert('Tanggal harus diisi')
    const now = new Date().toISOString()
    const namaUser = user?.nama || user?.username || '-'

    if (mode === 'pindah' && !editId) {
      if (!akunId || !akunTujuanId) return alert('Pilih akun asal & akun tujuan')
      if (akunId === akunTujuanId) return alert('Akun asal & tujuan tidak boleh sama')
      const sisa = saldoAkun(akunId)
      if (jumlah > sisa) return alert(`Saldo ${namaAkun(akunId)} tidak cukup.\nSisa saldo: Rp ${new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2 }).format(sisa)}`)
      const katPindahId = await getKategoriPindahId()
      const ket = `[Pindah Dana] ${keterangan.trim() || `${namaAkun(akunId)} → ${namaAkun(akunTujuanId)}`}`
      const { error } = await supabase.from('transaksis').insert([
        { tanggal, akun_id: Number(akunId), kategori_id: katPindahId, jenis: 'keluar', jumlah, keterangan: ket, created_by: namaUser, updated_by: namaUser, updated_at: now },
        { tanggal, akun_id: Number(akunTujuanId), kategori_id: katPindahId, jenis: 'masuk', jumlah, keterangan: ket, created_by: namaUser, updated_by: namaUser, updated_at: now },
      ])
      if (error) return alert(error.message)
      setFilterMenu('pindah'); tutupForm(); await load()
      return
    }

    if (mode === 'pindah' && editId) {
      if (!akunId || !akunTujuanId) return alert('Pilih akun asal & akun tujuan')
      if (akunId === akunTujuanId) return alert('Akun asal & tujuan tidak boleh sama')
      const katPindahId = await getKategoriPindahId()
      const ket = `[Pindah Dana] ${keterangan.trim() || `${namaAkun(akunId)} → ${namaAkun(akunTujuanId)}`}`
      const { error: e1 } = await supabase.from('transaksis').update({ tanggal, akun_id: Number(akunId), kategori_id: katPindahId, jenis: 'keluar', jumlah, keterangan: ket, updated_at: now, updated_by: namaUser }).eq('id', editId)
      if (e1) return alert(e1.message)
      if (editPasanganId) {
        const { error: e2 } = await supabase.from('transaksis').update({ tanggal, akun_id: Number(akunTujuanId), kategori_id: katPindahId, jenis: 'masuk', jumlah, keterangan: ket, updated_at: now, updated_by: namaUser }).eq('id', editPasanganId)
        if (e2) return alert(e2.message)
      }
      setFilterMenu('pindah'); tutupForm(); await load()
      return
    }

    if (!akunId) return alert('Pilih akun dulu')
    if (editId) {
      const { error } = await supabase.from('transaksis').update({ tanggal, akun_id: Number(akunId), kategori_id: kategoriId ? Number(kategoriId) : null, jenis, jumlah, keterangan: keterangan.trim(), updated_at: now, updated_by: namaUser }).eq('id', editId)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('transaksis').insert([{ tanggal, akun_id: Number(akunId), kategori_id: kategoriId ? Number(kategoriId) : null, jenis, jumlah, keterangan: keterangan.trim(), created_by: namaUser, updated_by: namaUser, updated_at: now }])
      if (error) return alert(error.message)
    }
    setFilterMenu(jenis === 'masuk' ? 'masuk' : 'keluar')
    tutupForm(); await load()
  }

  async function hapusDariForm() {
    if (!editId) return
    if (!confirm('Yakin hapus transaksi ini?')) return
    if (mode === 'pindah' && editPasanganId) {
      const { error } = await supabase.from('transaksis').delete().in('id', [editId, editPasanganId])
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('transaksis').delete().eq('id', editId)
      if (error) return alert(error.message)
    }
    tutupForm(); load()
  }

  function fmt(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
  function fmtRp(n) { return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0) }
  function fmtTgl(s) { if (!s) return '-'; return new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) }

  // FILTER: MENU + TANGGAL MULAI S/D AKHIR
  const listFilter = list.filter(t => {
    const tgl = String(t.tanggal || '').slice(0, 10)
    if (tglMulai && tgl < tglMulai) return false
    if (tglAkhir && tgl > tglAkhir) return false
    if (filterMenu === 'pindah') return isPindah(t)
    if (filterMenu === 'masuk') return String(t.jenis).toLowerCase() === 'masuk' && !isPindah(t)
    if (filterMenu === 'keluar') return String(t.jenis).toLowerCase() === 'keluar' && !isPindah(t)
    return true
  })
  const judulFilter = filterMenu === 'masuk' ? 'MASUK' : filterMenu === 'keluar' ? 'KELUAR' : 'PINDAH DANA'

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      {/* BAR ATAS + CENTANG HAPUS SEMUA DI SEBELAH PINDAH DANA */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', justifyContent: 'flex-start' }}>
        <button onClick={() => resetForm('masuk', 'biasa', 'masuk')} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>MASUK</button>
        <button onClick={() => resetForm('keluar', 'biasa', 'keluar')} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>KELUAR</button>
        <button onClick={() => resetForm('keluar', 'pindah', 'pindah')} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>PINDAH DANA</button>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 10px', borderRadius: 8, background: hapusSemuaChecked ? '#fee2e2' : '#fff', border: '1px solid #dc2626', cursor: 'pointer', fontSize: 13, fontWeight: 'bold', color: '#dc2626' }}>
          <input type="checkbox" checked={hapusSemuaChecked} onChange={e => {
            if (e.target.checked) {
              setHapusSemuaChecked(true)
              // JALANKAN 10x PERINGATAN
              setTimeout(() => prosesHapusSemua(), 50)
            } else setHapusSemuaChecked(false)
          }} style={{ width: 16, height: 16, accentColor: '#dc2626', cursor: 'pointer' }} />
          Hapus Semua
        </label>
      </div>

      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? (mode === 'pindah' ? 'Edit PINDAH DANA' : jenis === 'masuk' ? 'Edit MASUK' : 'Edit KELUAR') : mode === 'pindah' ? 'PINDAH DANA' : jenis === 'masuk' ? 'MASUK' : 'KELUAR'}</b>
          {mode === 'pindah' ? (
            <>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Dari Akun</label>
              <select value={akunId} onChange={e => setAkunId(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0 2px', boxSizing: 'border-box' }}>
                <option value="">-- Pilih Akun Asal --</option>
                {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
              </select>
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
          {mode !== 'pindah' && (
            <>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Kategori</label>
              <select value={kategoriId} onChange={e => setKategoriId(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }}>
                <option value="">-- Pilih Kategori --</option>
                {kategoris.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
            </>
          )}
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Nominal</label>
          <input value={nominalStr} onChange={onNominalChange} placeholder="0" inputMode="decimal" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
          {mode === 'pindah' && !editId && akunId && parseNominal(nominalStr) > saldoAkun(akunId) && <div style={{ fontSize: 12, color: '#dc2626', marginBottom: 6 }}>Nominal melebihi sisa saldo {namaAkun(akunId)} (Rp {fmtRp(saldoAkun(akunId))})</div>}
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Keterangan</label>
          <input value={keterangan} onChange={e => setKeterangan(e.target.value)} placeholder="Keterangan..." style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0 12px', boxSizing: 'border-box' }} onKeyDown={e => { if (e.key === 'Enter') simpan() }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={simpan} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            {editId && <button onClick={hapusDariForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>}
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      <b style={{ fontSize: 14 }}>Daftar Transaksi {toko ? `- ${toko.nama || toko.nama_toko || toko.name}` : ''} - {judulFilter}</b>
      <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>Klik 1 baris untuk edit / hapus.</div>

      {/* FILTER TANGGAL MULAI S/D AKHIR - DEFAULT 1 BULAN TERAKHIR */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', margin: '10px 0', flexWrap: 'wrap' }}>
        <div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Tanggal Mulai</label>
          <input type="date" value={tglMulai} onChange={e => setTglMulai(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }} />
        </div>
        <div style={{ paddingBottom: 8, fontWeight: 'bold' }}>s/d</div>
        <div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Tanggal Akhir</label>
          <input type="date" value={tglAkhir} onChange={e => setTglAkhir(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }} />
        </div>
        <div style={{ fontSize: 12, color: '#888', paddingBottom: 8 }}>{listFilter.length} transaksi</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {loading && <div style={{ textAlign: 'center', color: '#888' }}>Loading...</div>}
        {!loading && listFilter.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada transaksi {judulFilter} di rentang tanggal ini.</div>}
        {listFilter.map(x => {
          const isMasuk = String(x.jenis).toLowerCase() === 'masuk'
          const kat = isPindah(x) ? '---' : (namaKategori(x.kategori_id) === '-' ? 'Tanpa Kategori' : namaKategori(x.kategori_id))
          const ket = String(x.keterangan || '-').replace('[Pindah Dana] ', '')
          return (
            <div key={x.id} onClick={() => bukaEdit(x)} style={{ background: '#fff', padding: '12px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{fmtTgl(x.tanggal)} • {namaAkun(x.akun_id)} • {kat} • {ket}</div>
                {/* HANYA USER + TANGGAL JAM UPDATE, TANPA KATA "Terakhir update" */}
                <div style={{ fontSize: 11, color: '#888', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.updated_by || x.created_by || '-'} • {x.updated_at ? new Date(x.updated_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}</div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <b style={{ fontSize: 14, color: isMasuk ? '#16a34a' : '#dc2626', whiteSpace: 'nowrap' }}>{isMasuk ? '+' : '-'} Rp {fmt(nilai(x))}</b>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
