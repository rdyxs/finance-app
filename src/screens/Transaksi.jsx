"use client"
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../supabase'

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
function fmt(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
function fmtTgl(s) {
  if (!s) return '-'
  return new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}
function fmtTglJam(s) {
  if (!s) return '-'
  return new Date(s).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}
function tglISO(d) { return d.toISOString().slice(0, 10) }
function tambahHari(iso, n) {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return tglISO(d)
}
function selisihHari(a, b) {
  const da = new Date(a + 'T00:00:00')
  const db = new Date(b + 'T00:00:00')
  return Math.round((db.getTime() - da.getTime()) / 86400000)
}

export default function Transaksi({ user, tokoId, toko }) {
  const [akuns, setAkuns] = useState([])
  const [kategoris, setKategoris] = useState([])
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [jenis, setJenis] = useState('masuk') // masuk | keluar | pindah
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)

  // HISTORI BATASAN SEMINGGU AJA - DEFAULT 7 HARI TERAKHIR
  const hariIni = tglISO(new Date())
  const semingguLalu = tambahHari(hariIni, -6) // hari ini + 6 hari sebelumnya = 7 hari
  const [tglMulai, setTglMulai] = useState(semingguLalu)
  const [tglAkhir, setTglAkhir] = useState(hariIni)

  // FORM
  const [formJenis, setFormJenis] = useState('masuk')
  const [formAkun, setFormAkun] = useState('')
  const [formAkunTujuan, setFormAkunTujuan] = useState('')
  const [formKategori, setFormKategori] = useState('')
  const [formJumlah, setFormJumlah] = useState('')
  const [formKet, setFormKet] = useState('')
  const [formTanggal, setFormTanggal] = useState(hariIni)

  const tokoIdNum = tokoId ? Number(tokoId) : null
  const namaToko = toko?.nama || toko?.nama_toko || toko?.name || '-'
  function nilai(t) { return Number(t.jumlah ?? t.nominal ?? t.amount ?? 0) || 0 }
  function isPindah(t) { return String(t.keterangan || '').startsWith('[Pindah Dana]') }
  function namaAkun(id) {
    const a = akuns.find(x => String(x.id) === String(id))
    return a ? a.nama : '-'
  }
  function namaKategori(id) {
    if (!id) return 'Tanpa Kategori'
    const k = kategoris.find(x => String(x.id) === String(id))
    return k ? (k.nama || k.name) : 'Tanpa Kategori'
  }

  async function load() {
    if (!tokoIdNum) { setAkuns([]); setKategoris([]); setList([]); setLoading(false); return }
    setLoading(true)
    const [rAkun, rKat] = await Promise.all([
      supabase.from('akuns').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true }),
      supabase.from('kategoris').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true })
    ])
    if (!rAkun.error) setAkuns(rAkun.data || [])
    if (!rKat.error) setKategoris(rKat.data || [])
    const ids = (rAkun.data || []).map(a => a.id)
    if (ids.length > 0) {
      const { data } = await supabase.from('transaksis').select('*').in('akun_id', ids).order('tanggal', { ascending: false }).order('created_at', { ascending: false })
      setList(data || [])
    } else setList([])
    setLoading(false)
  }
  useEffect(() => { load() }, [tokoId])

  // GANTI TANGGAL MULAI - KALAU JARAKNYA > 7 HARI, OTOMATIS DIKECILIN JADI 7 HARI
  function gantiTglMulai(v) {
    if (!v) { setTglMulai(v); return }
    if (v > tglAkhir) {
      // MULAI LEBIH BESAR DARI AKHIR -> AKHIR NGIKUTIN, TETEP 7 HARI
      setTglMulai(v)
      setTglAkhir(tambahHari(v, 6))
      return
    }
    if (selisihHari(v, tglAkhir) > 6) {
      // KELUARGA: MULAI DIMAJUIN BIAR JARAKNYA TETEP 7 HARI DARI AKHIR
      setTglMulai(tambahHari(tglAkhir, -6))
      alert('Histori dibatasi seminggu aja (7 hari). Tanggal Mulai otomatis disesuaikan.')
      return
    }
    setTglMulai(v)
  }
  // GANTI TANGGAL AKHIR - SAMA, MAKS 7 HARI
  function gantiTglAkhir(v) {
    if (!v) { setTglAkhir(v); return }
    if (v < tglMulai) {
      setTglAkhir(v)
      setTglMulai(tambahHari(v, -6))
      return
    }
    if (selisihHari(tglMulai, v) > 6) {
      setTglAkhir(tambahHari(tglMulai, 6))
      alert('Histori dibatasi seminggu aja (7 hari). Tanggal Akhir otomatis disesuaikan.')
      return
    }
    setTglAkhir(v)
  }
  function keSemingguTerakhir() {
    setTglMulai(tambahHari(hariIni, -6))
    setTglAkhir(hariIni)
  }

  const filtered = useMemo(() => {
    return list.filter(t => {
      const tgl = String(t.tanggal || '').slice(0, 10)
      if (tglMulai && tgl < tglMulai) return false
      if (tglAkhir && tgl > tglAkhir) return false
      const j = String(t.jenis ?? t.tipe ?? t.type ?? '').toLowerCase()
      if (jenis === 'masuk') return j === 'masuk' && !isPindah(t)
      if (jenis === 'keluar') return j === 'keluar' && !isPindah(t)
      if (jenis === 'pindah') return isPindah(t)
      return true
    })
  }, [list, jenis, tglMulai, tglAkhir])

  const totalFiltered = filtered.reduce((s, t) => s + nilai(t), 0)

  function bukaTambah(j) {
    setEditId(null)
    setFormJenis(j || jenis)
    setFormAkun(akuns[0]?.id ? String(akuns[0].id) : '')
    setFormAkunTujuan('')
    setFormKategori('')
    setFormJumlah('')
    setFormKet('')
    setFormTanggal(hariIni)
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function bukaEdit(t) {
    setEditId(t.id)
    const j = isPindah(t) ? 'pindah' : String(t.jenis).toLowerCase()
    setFormJenis(j)
    setFormAkun(String(t.akun_id ?? t.akun ?? ''))
    setFormKategori(String(t.kategori_id ?? t.kategori ?? ''))
    setFormJumlah(parseNominal(String(nilai(t))).toLocaleString('id-ID'))
    setFormKet(String(t.keterangan || '').replace('[Pindah Dana] ', ''))
    setFormTanggal(String(t.tanggal || '').slice(0, 10) || hariIni)
    // UNTUK PINDAH DANA, COBA PARSE TUJUAN DARI KETERANGAN
    if (isPindah(t)) {
      const m = String(t.keterangan || '').match(/ke\s+(.+)$/i)
      if (m) {
        const tujuan = akuns.find(a => a.nama.toLowerCase() === m[1].trim().toLowerCase())
        if (tujuan) setFormAkunTujuan(String(tujuan.id))
      }
    }
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function tutupForm() {
    setShowForm(false); setEditId(null)
    setFormJumlah(''); setFormKet('')
  }

  async function simpan(e) {
    e?.preventDefault()
    const jumlah = parseNominal(formJumlah)
    if (!formAkun) return alert('Pilih akun dulu')
    if (!jumlah || jumlah <= 0) return alert('Jumlah harus diisi & lebih dari 0')
    if (!tokoIdNum) return alert('Pilih toko dulu')
    const namaAkunAsal = namaAkun(formAkun)
    const userName = user?.nama || user?.username || user?.name || user?.email || 'admin'

    if (formJenis === 'pindah') {
      if (!formAkunTujuan) return alert('Pilih akun tujuan untuk Pindah Dana')
      if (String(formAkun) === String(formAkunTujuan)) return alert('Akun asal & tujuan tidak boleh sama')
      const namaTujuan = namaAkun(formAkunTujuan)
      const ket = `[Pindah Dana] ${formKet.trim() || `Pindah ke ${namaTujuan}`}`
      if (editId) {
        const { error } = await supabase.from('transaksis').update({
          akun_id: Number(formAkun), jenis: 'keluar', jumlah, keterangan: ket, tanggal: formTanggal,
          kategori_id: formKategori ? Number(formKategori) : null,
          updated_by: userName, updated_user: userName
        }).eq('id', editId)
        if (error) return alert(error.message)
      } else {
        // 2 BARIS: KELUAR DARI ASAL + MASUK KE TUJUAN
        const { error: e1 } = await supabase.from('transaksis').insert([{
          akun_id: Number(formAkun), jenis: 'keluar', jumlah, keterangan: ket, tanggal: formTanggal,
          kategori_id: formKategori ? Number(formKategori) : null, toko_id: tokoIdNum,
          created_by: userName, updated_by: userName, updated_user: userName
        }])
        if (e1) return alert(e1.message)
        const { error: e2 } = await supabase.from('transaksis').insert([{
          akun_id: Number(formAkunTujuan), jenis: 'masuk', jumlah, keterangan: ket, tanggal: formTanggal,
          kategori_id: formKategori ? Number(formKategori) : null, toko_id: tokoIdNum,
          created_by: userName, updated_by: userName, updated_user: userName
        }])
        if (e2) return alert(e2.message)
      }
    } else {
      const payload = {
        akun_id: Number(formAkun), jenis: formJenis, jumlah,
        keterangan: formKet.trim() || '-', tanggal: formTanggal,
        kategori_id: formKategori ? Number(formKategori) : null,
        updated_by: userName, updated_user: userName
      }
      if (editId) {
        const { error } = await supabase.from('transaksis').update(payload).eq('id', editId)
        if (error) return alert(error.message)
      } else {
        const { error } = await supabase.from('transaksis').insert([{
          ...payload, toko_id: tokoIdNum, created_by: userName
        }])
        if (error) return alert(error.message)
      }
    }
    tutupForm(); load()
  }

  async function hapus(t) {
    if (!confirm(`Hapus transaksi "${t.keterangan || '-'}"?`)) return
    const { error } = await supabase.from('transaksis').delete().eq('id', t.id)
    if (error) return alert(error.message)
    load()
  }

  const labelJenis = jenis === 'masuk' ? 'Masuk' : jenis === 'keluar' ? 'Keluar' : 'Pindah Dana'

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      {/* TOMBOL JENIS - SAMA KAYAK KEMARIN */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button onClick={() => { setJenis('masuk'); }} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: jenis === 'masuk' ? '#16a34a' : '#dcfce7', color: jenis === 'masuk' ? '#fff' : '#166534', fontWeight: 'bold', cursor: 'pointer' }}>MASUK</button>
        <button onClick={() => { setJenis('keluar'); }} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: jenis === 'keluar' ? '#dc2626' : '#fee2e2', color: jenis === 'keluar' ? '#fff' : '#991b1b', fontWeight: 'bold', cursor: 'pointer' }}>KELUAR</button>
        <button onClick={() => { setJenis('pindah'); }} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: jenis === 'pindah' ? '#2563eb' : '#dbeafe', color: jenis === 'pindah' ? '#fff' : '#1d4ed8', fontWeight: 'bold', cursor: 'pointer' }}>PINDAH DANA</button>
        <button onClick={() => bukaTambah(jenis)} style={{ marginLeft: 'auto', padding: '10px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>+ Tambah</button>
      </div>

      {showForm && (
        <form onSubmit={simpan} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          <b>{editId ? 'Edit Transaksi' : 'Tambah Transaksi'}</b>
          <div style={{ display: 'flex', gap: 6 }}>
            {['masuk', 'keluar', 'pindah'].map(j => (
              <button key={j} type="button" onClick={() => setFormJenis(j)} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: formJenis === j ? '#2563eb' : '#f3f4f6', color: formJenis === j ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer', textTransform: 'uppercase' }}>{j === 'pindah' ? 'Pindah Dana' : j}</button>
            ))}
          </div>
          <label style={{ fontSize: 13, fontWeight: 'bold' }}>Akun {formJenis === 'pindah' ? 'Asal' : ''}</label>
          <select value={formAkun} onChange={e => setFormAkun(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }}>
            <option value="">Pilih Akun</option>
            {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
          </select>
          {formJenis === 'pindah' && (
            <>
              <label style={{ fontSize: 13, fontWeight: 'bold' }}>Akun Tujuan</label>
              <select value={formAkunTujuan} onChange={e => setFormAkunTujuan(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }}>
                <option value="">Pilih Akun Tujuan</option>
                {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
              </select>
            </>
          )}
          <label style={{ fontSize: 13, fontWeight: 'bold' }}>Kategori</label>
          <select value={formKategori} onChange={e => setFormKategori(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }}>
            <option value="">Tanpa Kategori</option>
            {kategoris.map(k => <option key={k.id} value={k.id}>{k.nama || k.name}</option>)}
          </select>
          <label style={{ fontSize: 13, fontWeight: 'bold' }}>Jumlah (tanpa Rp)</label>
          <input value={formJumlah} onChange={e => { if (/^[0-9.,]*$/.test(e.target.value)) setFormJumlah(formatKetik(e.target.value)) }} placeholder="0" inputMode="decimal" style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd', textAlign: 'right', fontWeight: 'bold' }} />
          <label style={{ fontSize: 13, fontWeight: 'bold' }}>Keterangan</label>
          <input value={formKet} onChange={e => setFormKet(e.target.value)} placeholder="Keterangan" style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
          <label style={{ fontSize: 13, fontWeight: 'bold' }}>Tanggal</label>
          <input type="date" value={formTanggal} onChange={e => setFormTanggal(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            <button type="button" onClick={tutupForm} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </form>
      )}

      <b style={{ fontSize: 15 }}>Daftar Transaksi - {namaToko} - {labelJenis}</b>

      {/* FILTER TANGGAL - BATAS SEMINGGU */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 10, flexWrap: 'wrap' }}>
        <div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Tanggal Mulai</label>
          <input type="date" value={tglMulai} onChange={e => gantiTglMulai(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }} />
        </div>
        <div style={{ paddingBottom: 8, fontWeight: 'bold' }}>s/d</div>
        <div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Tanggal Akhir</label>
          <input type="date" value={tglAkhir} onChange={e => gantiTglAkhir(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }} />
        </div>
        <button onClick={keSemingguTerakhir} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #2563eb', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer' }}>7 Hari Terakhir</button>
        <span style={{ fontSize: 12, color: '#888', paddingBottom: 8 }}>{filtered.length} transaksi • Total: {fmt(totalFiltered)}</span>
      </div>
      <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Histori dibatasi seminggu (7 hari) aja.</div>

      {loading && <div style={{ textAlign: 'center', color: '#888', marginTop: 12 }}>Loading...</div>}
      {!loading && filtered.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10, marginTop: 12 }}>Belum ada transaksi {labelJenis} di 7 hari ini.</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        {filtered.map(t => {
          const isMasuk = String(t.jenis).toLowerCase() === 'masuk'
          return (
            <div key={t.id} onClick={() => bukaEdit(t)} style={{ background: '#fff', padding: '12px 14px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, cursor: 'pointer', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b style={{ fontSize: 14 }}>{fmtTgl(t.tanggal)} • {namaAkun(t.akun_id)} • {namaKategori(t.kategori_id ?? t.kategori)} • {String(t.keterangan || '-').replace('[Pindah Dana] ', '')}</b>
                <div style={{ fontSize: 12, color: '#888' }}>{t.updated_by || t.updated_user || t.created_by || '-'} • {fmtTglJam(t.updated_at || t.created_at)}</div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <b style={{ color: isMasuk ? '#16a34a' : '#dc2626' }}>{isMasuk ? '+ ' : '- '}{fmt(nilai(t))}</b>
                <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end', marginTop: 4 }}>
                  <button onClick={e => { e.stopPropagation(); bukaEdit(t) }} style={{ padding: '4px 8px', borderRadius: 6, border: 'none', background: '#eef2ff', fontWeight: 'bold', cursor: 'pointer', fontSize: 11 }}>Edit</button>
                  <button onClick={e => { e.stopPropagation(); hapus(t) }} style={{ padding: '4px 8px', borderRadius: 6, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer', fontSize: 11 }}>Hapus</button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
