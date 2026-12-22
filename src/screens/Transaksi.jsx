"use client"
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../supabase'

function kapital(s) { return String(s || '').toUpperCase() }
function kodeTokoOf(t) {
  if (!t) return '000'
  return String(t.kode_toko || t.id).padStart(3, '0')
}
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
  return new Date(s).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
function tglISO(d) { return d.toISOString().slice(0, 10) }
function tambahHari(iso, n) {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return tglISO(d)
}
function errorKolomTidakAda(error) {
  if (!error) return false
  const m = String(error.message || error || '').toLowerCase()
  return m.includes('could not find') && m.includes('column')
}

export default function Transaksi({ user, tokoId, toko }) {
  const [akuns, setAkuns] = useState([])
  const [kategoris, setKategoris] = useState([])
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(true)
  const [editId, setEditId] = useState(null)
  const [tokoKode, setTokoKode] = useState(toko?.kode_toko || null)

  const hariIni = tglISO(new Date())
  const semingguLalu = tambahHari(hariIni, -6)
  const [tglMulai, setTglMulai] = useState(semingguLalu)
  const [tglAkhir, setTglAkhir] = useState(hariIni)
  // BARU: Filter Akun di Daftar Transaksi - default Semua Akun
  const [filterAkun, setFilterAkun] = useState('')

  const [formJenis, setFormJenis] = useState('masuk')
  const [formAkun, setFormAkun] = useState('')
  const [formAkunTujuan, setFormAkunTujuan] = useState('')
  const [formKategori, setFormKategori] = useState('')
  const [formJumlah, setFormJumlah] = useState('')
  const [formKet, setFormKet] = useState('')
  const [formTanggal, setFormTanggal] = useState(hariIni)

  const tokoIdNum = tokoId ? Number(tokoId) : null
  const namaToko = toko?.nama || toko?.nama_toko || toko?.name || '-'

  function isAdminUser(u) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  const isAdmin = isAdminUser(user)
  const bolehAksesToko = isAdmin || (user?.allowed_tokos || []).map(x => String(x)).includes(String(tokoIdNum))
  function akunMilikTokoIni(akunId) {
    return akuns.some(a => String(a.id) === String(akunId))
  }
  function transaksiMilikTokoIni(t) {
    if (!t) return false
    if (t.toko_id != null) return String(t.toko_id) === String(tokoIdNum)
    return akunMilikTokoIni(t.akun_id)
  }

  function nilai(t) { return Number(t.jumlah ?? t.nominal ?? t.amount ?? 0) || 0 }
  function isPindah(t) { return String(t.keterangan || '').startsWith('[Pindah Dana]') }
  function namaAkun(id) {
    const a = akuns.find(x => String(x.id) === String(id))
    return a ? kapital(a.nama) : '-'
  }
  function namaKategori(id) {
    if (!id) return '-'
    const k = kategoris.find(x => String(x.id) === String(id))
    return k ? kapital(k.nama || k.name) : '-'
  }
  function saldoAkun(akunId) {
    if (!akunId) return 0
    return list.filter(t => String(t.akun_id) === String(akunId)).reduce((s, t) => s + (String(t.jenis).toLowerCase() === 'masuk' ? nilai(t) : -nilai(t)), 0)
  }
  const saldoAsal = saldoAkun(formAkun)
  const saldoTujuan = saldoAkun(formAkunTujuan)
  const jumlahInput = parseNominal(formJumlah)
  const saldoTidakCukup = (formJenis === 'keluar' || formJenis === 'pindah') && formAkun && jumlahInput > 0 && jumlahInput > saldoAsal

  useEffect(() => {
    if (toko?.kode_toko) { setTokoKode(toko.kode_toko); return }
    if (!tokoIdNum) { setTokoKode(null); return }
    async function ambilKode() {
      const { data } = await supabase.from('tokos').select('kode_toko').eq('id', tokoIdNum).maybeSingle()
      if (data?.kode_toko) setTokoKode(data.kode_toko)
      else setTokoKode(null)
    }
    ambilKode()
  }, [tokoIdNum, toko?.kode_toko])

  const kodeTampil = tokoKode ? String(tokoKode).padStart(3, '0') : (toko ? kodeTokoOf(toko) : (tokoIdNum ? String(tokoIdNum).padStart(3, '0') : '---'))

  const ketPindahOtomatis = formJenis === 'pindah' && formAkun && formAkunTujuan
    ? `DARI ${namaAkun(formAkun)} KE ${namaAkun(formAkunTujuan)}`
    : ''

  function resetKeTambah() {
    setEditId(null)
    setFormJenis('masuk')
    setFormAkun('')
    setFormAkunTujuan('')
    setFormKategori('')
    setFormJumlah('')
    setFormKet('')
    setFormTanggal(hariIni)
    setShowForm(true)
  }

  async function load() {
    if (!tokoIdNum || !bolehAksesToko) { setAkuns([]); setKategoris([]); setList([]); setLoading(false); return }
    setLoading(true)
    const [rAkun, rKat] = await Promise.all([
      supabase.from('akuns').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true }),
      supabase.from('kategoris').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true })
    ])
    if (!rAkun.error) setAkuns(rAkun.data || [])
    if (!rKat.error) setKategoris(rKat.data || [])
    const ids = (rAkun.data || []).map(a => a.id)
    if (ids.length > 0) {
      const { data } = await supabase.from('transaksis').select('*').in('akun_id', ids).eq('toko_id', tokoIdNum).order('tanggal', { ascending: true }).order('created_at', { ascending: true })
      setList(data || [])
    } else setList([])
    setLoading(false)
  }
  useEffect(() => { load() }, [tokoId, user?.id])

  // === DAFTAR: Filter Tanggal + Filter Akun (default Semua Akun) ===
  const filteredAsc = useMemo(() => {
    // BARU: Kalau filter Akun dipilih, Saldo Jalan dihitung hanya untuk akun itu saja
    const dasar = filterAkun ? list.filter(t => String(t.akun_id) === String(filterAkun)) : list
    const f = dasar.filter(t => {
      const tgl = String(t.tanggal || '').slice(0, 10)
      if (tglMulai && tgl < tglMulai) return false
      if (tglAkhir && tgl > tglAkhir) return false
      return true
    })
    let saldo = dasar.filter(t => String(t.tanggal || '').slice(0, 10) < tglMulai).reduce((s, t) => s + (String(t.jenis).toLowerCase() === 'masuk' ? nilai(t) : -nilai(t)), 0)
    return f.map(t => {
      const j = nilai(t)
      saldo += String(t.jenis).toLowerCase() === 'masuk' ? j : -j
      return { ...t, saldoJalan: saldo }
    })
  }, [list, tglMulai, tglAkhir, filterAkun])

  const filtered = useMemo(() => [...filteredAsc].reverse(), [filteredAsc])
  const totalFiltered = filteredAsc.reduce((s, t) => s + nilai(t), 0)

  function bukaTambah(j) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    resetKeTambah()
    if (j) setFormJenis(j)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function bukaEdit(t) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!transaksiMilikTokoIni(t)) return alert('Transaksi ini bukan punya toko ini')
    setEditId(t.id)
    const j = isPindah(t) ? 'pindah' : String(t.jenis).toLowerCase()
    setFormJenis(j)
    setFormAkun(String(t.akun_id ?? t.akun ?? ''))
    setFormKategori(String(t.kategori_id ?? t.kategori ?? ''))
    setFormJumlah(parseNominal(String(nilai(t))).toLocaleString('id-ID'))
    setFormKet(isPindah(t) ? '' : kapital(String(t.keterangan || '')))
    setFormTanggal(String(t.tanggal || '').slice(0, 10) || hariIni)
    if (isPindah(t)) {
      const m = String(t.keterangan || '').match(/ke\s+(.+)$/i)
      if (m) {
        const tujuan = akuns.find(a => kapital(a.nama) === kapital(m[1].trim()))
        if (tujuan) setFormAkunTujuan(String(tujuan.id))
      } else setFormAkunTujuan('')
    } else setFormAkunTujuan('')
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function tutupForm() {
    resetKeTambah()
  }

  async function simpanTransaksi(payload, isUpdate, idUpdate) {
    let res
    if (isUpdate) res = await supabase.from('transaksis').update(payload).eq('id', idUpdate)
    else res = await supabase.from('transaksis').insert([payload])
    if (!res.error) return res
    if (errorKolomTidakAda(res.error)) {
      const bersih = { ...payload }
      delete bersih.created_by
      delete bersih.updated_by
      delete bersih.updated_user
      if (isUpdate) return await supabase.from('transaksis').update(bersih).eq('id', idUpdate)
      return await supabase.from('transaksis').insert([bersih])
    }
    return res
  }

  async function simpan(e) {
    e?.preventDefault()
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    const jumlah = parseNominal(formJumlah)
    if (!formAkun) return alert('Pilih akun dulu')
    if (!jumlah || jumlah <= 0) return alert('Jumlah harus diisi & lebih dari 0')
    if (!tokoIdNum) return alert('Pilih toko dulu')
    if (!akunMilikTokoIni(formAkun)) return alert('Akun ini bukan punya toko ini')
    if (formJenis === 'pindah' && formAkunTujuan && !akunMilikTokoIni(formAkunTujuan)) return alert('Akun tujuan bukan punya toko ini')
    if (formJenis === 'keluar' || formJenis === 'pindah') {
      let saldoTersedia = saldoAkun(formAkun)
      if (editId) {
        const tLama = list.find(x => String(x.id) === String(editId))
        if (tLama && String(tLama.akun_id) === String(formAkun) && String(tLama.jenis).toLowerCase() === 'keluar') saldoTersedia += nilai(tLama)
      }
      if (jumlah > saldoTersedia) return alert(`Saldo ${namaAkun(formAkun)} tidak cukup.\nSisa Saldo: ${fmt(saldoTersedia)}\nJumlah yang mau ${formJenis === 'pindah' ? 'dipindah' : 'dikeluarkan'}: ${fmt(jumlah)}`)
    }
    if (editId) {
      const tLama = list.find(x => String(x.id) === String(editId))
      if (tLama && !transaksiMilikTokoIni(tLama)) return alert('Transaksi ini bukan punya toko ini')
    }
    const userName = kapital(user?.nama || user?.username || user?.name || user?.email || 'ADMIN')

    if (formJenis === 'pindah') {
      if (!formAkunTujuan) return alert('Pilih akun tujuan untuk Pindah Dana')
      if (String(formAkun) === String(formAkunTujuan)) return alert('Akun asal & tujuan tidak boleh sama')
      const ketPindah = `DARI ${namaAkun(formAkun)} KE ${namaAkun(formAkunTujuan)}`
      const ket = `[Pindah Dana] ${ketPindah}`
      if (editId) {
        const { error } = await simpanTransaksi({
          akun_id: Number(formAkun), jenis: 'keluar', jumlah, keterangan: ket, tanggal: formTanggal,
          kategori_id: null,
          updated_by: userName
        }, true, editId)
        if (error) return alert(error.message)
      } else {
        const { error: e1 } = await simpanTransaksi({
          akun_id: Number(formAkun), jenis: 'keluar', jumlah, keterangan: ket, tanggal: formTanggal,
          kategori_id: null, toko_id: tokoIdNum,
          created_by: userName, updated_by: userName
        }, false)
        if (e1) return alert(e1.message)
        const { error: e2 } = await simpanTransaksi({
          akun_id: Number(formAkunTujuan), jenis: 'masuk', jumlah, keterangan: ket, tanggal: formTanggal,
          kategori_id: null, toko_id: tokoIdNum,
          created_by: userName, updated_by: userName
        }, false)
        if (e2) return alert(e2.message)
      }
    } else {
      const payload = {
        akun_id: Number(formAkun), jenis: formJenis, jumlah,
        keterangan: kapital(formKet.trim() || '-'), tanggal: formTanggal,
        kategori_id: formKategori ? Number(formKategori) : null,
        updated_by: userName
      }
      if (editId) {
        const { error } = await simpanTransaksi(payload, true, editId)
        if (error) return alert(error.message)
      } else {
        const { error } = await simpanTransaksi({
          ...payload, toko_id: tokoIdNum, created_by: userName
        }, false)
        if (error) return alert(error.message)
      }
    }
    resetKeTambah(); load()
  }

  async function hapus(t) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!transaksiMilikTokoIni(t)) return alert('Transaksi ini bukan punya toko ini')
    if (!confirm(`Hapus transaksi "${t.keterangan || '-'}" (${fmt(nilai(t))})?`)) return
    const { error } = await supabase.from('transaksis').delete().eq('id', t.id)
    if (error) return alert(error.message)
    load()
  }
  async function hapusDariFormEdit() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    const t = list.find(x => String(x.id) === String(editId))
    if (!t) { resetKeTambah(); return }
    if (!transaksiMilikTokoIni(t)) return alert('Transaksi ini bukan punya toko ini')
    if (!confirm(`Hapus transaksi "${t.keterangan || '-'}" (${fmt(nilai(t))})?`)) return
    const { error } = await supabase.from('transaksis').delete().eq('id', t.id)
    if (error) return alert(error.message)
    resetKeTambah(); load()
  }

  if (!bolehAksesToko && tokoIdNum) {
    return (
      <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', textAlign: 'center' }}>
        <b style={{ fontSize: 15 }}>Kamu tidak punya akses ke toko ini</b>
        <div style={{ fontSize: 13, color: '#888', marginTop: 6 }}>Pilih toko yang dikelola kamu di menu 🏪 Toko.</div>
      </div>
    )
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      {showForm && (
        <form onSubmit={simpan} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          <b style={{ color: '#2563eb', fontSize: 16 }}>{editId ? 'Edit Transaksi' : 'Tambah Transaksi'}</b>
          {tokoIdNum && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 22, fontWeight: '900', color: '#2563eb', letterSpacing: 2, lineHeight: 1, border: '2px solid #2563eb', borderRadius: 8, padding: '4px 10px', background: '#eef2ff' }}>{kodeTampil}</span>
              <span style={{ fontSize: 13, fontWeight: 'bold', textTransform: 'uppercase' }}>{kapital(namaToko)}</span>
              <span style={{ fontSize: 12, color: '#888' }}>Kode Toko</span>
            </div>
          )}
          <div style={{ display: 'flex', gap: 6 }}>
            {['masuk', 'keluar', 'pindah'].map(j => (
              <button key={j} type="button" onClick={() => { setFormJenis(j); setFormKet('') }} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: formJenis === j ? '#2563eb' : '#f3f4f6', color: formJenis === j ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer', textTransform: 'uppercase' }}>{j === 'pindah' ? 'Pindah Dana' : j}</button>
            ))}
          </div>
          <label style={{ fontSize: 13, fontWeight: 'bold' }}>Akun {formJenis === 'pindah' ? 'Asal' : ''}</label>
          <select value={formAkun} onChange={e => setFormAkun(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>
            <option value="">Pilih Akun</option>
            {akuns.map(a => <option key={a.id} value={a.id}>{kapital(a.nama)} — Sisa Saldo: {fmt(saldoAkun(a.id))}</option>)}
          </select>
          {formAkun && (
            <div style={{ fontSize: 13, fontWeight: 'bold', color: saldoAsal < 0 ? '#dc2626' : '#16a34a', marginTop: -6 }}>
              Sisa Saldo {namaAkun(formAkun)}: {fmt(saldoAsal)}
            </div>
          )}
          <label style={{ fontSize: 13, fontWeight: 'bold' }}>Tanggal</label>
          <input type="date" value={formTanggal} onChange={e => setFormTanggal(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
          {formJenis === 'pindah' && (
            <>
              <label style={{ fontSize: 13, fontWeight: 'bold' }}>Akun Tujuan</label>
              <select value={formAkunTujuan} onChange={e => setFormAkunTujuan(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>
                <option value="">Pilih Akun Tujuan</option>
                {akuns.map(a => <option key={a.id} value={a.id}>{kapital(a.nama)} — Sisa Saldo: {fmt(saldoAkun(a.id))}</option>)}
              </select>
              {formAkunTujuan && (
                <div style={{ fontSize: 13, fontWeight: 'bold', color: saldoTujuan < 0 ? '#dc2626' : '#16a34a', marginTop: -6 }}>
                  Sisa Saldo {namaAkun(formAkunTujuan)}: {fmt(saldoTujuan)}
                </div>
              )}
            </>
          )}
          <label style={{ fontSize: 13, fontWeight: 'bold' }}>Jumlah</label>
          <input value={formJumlah} onChange={e => { if (/^[0-9.,]*$/.test(e.target.value)) setFormJumlah(formatKetik(e.target.value)) }} placeholder="0" inputMode="decimal" style={{ padding: 10, borderRadius: 8, border: saldoTidakCukup ? '2px solid #dc2626' : '1px solid #ddd', textAlign: 'right', fontWeight: 'bold' }} />
          {saldoTidakCukup && (
            <div style={{ fontSize: 12, fontWeight: 'bold', color: '#dc2626', marginTop: -6 }}>
              ⚠️ Jumlah melebihi Sisa Saldo {namaAkun(formAkun)} ({fmt(saldoAsal)}). {formJenis === 'pindah' ? 'Pindah Dana' : 'Pengeluaran'} tidak bisa melebihi saldo.
            </div>
          )}
          <label style={{ fontSize: 13, fontWeight: 'bold' }}>Keterangan</label>
          {formJenis === 'pindah' ? (
            <input value={ketPindahOtomatis || 'PILIH AKUN ASAL & AKUN TUJUAN DULU'} disabled style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#f3f4f6', fontWeight: 'bold', textTransform: 'uppercase' }} />
          ) : (
            <input value={formKet} onChange={e => setFormKet(kapital(e.target.value))} placeholder="Keterangan" style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd', textTransform: 'uppercase' }} />
          )}
          <label style={{ fontSize: 13, fontWeight: 'bold' }}>Kategori</label>
          {formJenis === 'pindah' ? (
            <input value="----" disabled style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#f3f4f6', fontWeight: 'bold', textAlign: 'center' }} />
          ) : (
            <select value={formKategori} onChange={e => setFormKategori(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>
              <option value="">Tanpa Kategori</option>
              {kategoris.map(k => <option key={k.id} value={k.id}>{kapital(k.nama || k.name)}</option>)}
            </select>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: saldoTidakCukup ? '#94a3b8' : '#16a34a', color: '#fff', fontWeight: 'bold', cursor: saldoTidakCukup ? 'not-allowed' : 'pointer' }}>Simpan</button>
            {editId && (
              <button type="button" onClick={hapusDariFormEdit} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>
            )}
            <button type="button" onClick={tutupForm} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </form>
      )}

      <b style={{ fontSize: 15 }}>Daftar Transaksi - {kodeTampil} - {kapital(namaToko)}</b>

      {/* BARU: Dropdown Nama Akun di Daftar Transaksi - default Semua Akun */}
      <div style={{ marginTop: 10 }}>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginBottom: 4 }}>Akun</label>
        <select value={filterAkun} onChange={e => setFilterAkun(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold', textTransform: 'uppercase', boxSizing: 'border-box' }}>
          <option value="">Semua Akun</option>
          {akuns.map(a => <option key={a.id} value={a.id}>{kapital(a.nama)} — Sisa Saldo: {fmt(saldoAkun(a.id))}</option>)}
        </select>
        {filterAkun && (
          <div style={{ fontSize: 12, fontWeight: 'bold', color: '#2563eb', marginTop: 4 }}>
            Menampilkan hanya {namaAkun(filterAkun)} • Sisa Saldo: {fmt(saldoAkun(filterAkun))}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 10, flexWrap: 'wrap' }}>
        <div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Tanggal Mulai</label>
          <input type="date" value={tglMulai} onChange={e => setTglMulai(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }} />
        </div>
        <div style={{ paddingBottom: 8, fontWeight: 'bold' }}>s/d</div>
        <div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Tanggal Akhir</label>
          <input type="date" value={tglAkhir} onChange={e => setTglAkhir(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }} />
        </div>
        <span style={{ fontSize: 12, color: '#888', paddingBottom: 8 }}>{filtered.length} transaksi{filterAkun ? ` • ${namaAkun(filterAkun)}` : ''} • Total: {fmt(totalFiltered)}</span>
      </div>

      {loading && <div style={{ textAlign: 'center', color: '#888', marginTop: 12 }}>Loading...</div>}
      {!loading && filtered.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10, marginTop: 12 }}>Belum ada transaksi{filterAkun ? ` untuk akun ${namaAkun(filterAkun)}` : ''} di rentang tanggal ini.</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        {filtered.map(t => {
          const isMasuk = String(t.jenis).toLowerCase() === 'masuk'
          const kat = isPindah(t) ? '---' : (t.kategori_id ? namaKategori(t.kategori_id ?? t.kategori) : 'Tanpa Kategori')
          const ket = String(t.keterangan || '-').replace('[Pindah Dana] ', '')
          const userUpdate = kapital(t.updated_by || t.updated_user || t.created_by || '-')
          const tglUpdate = fmtTglJam(t.updated_at || t.created_at)
          return (
            <div key={t.id} onClick={() => bukaEdit(t)} style={{ background: '#fff', padding: '12px 14px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, cursor: 'pointer', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 'bold' }}>{fmtTgl(t.tanggal)} • {kapital(namaAkun(t.akun_id))}</div>
                <div style={{ fontSize: 14, fontWeight: 'bold', marginTop: 2, textTransform: 'uppercase' }}>{kat} • {kapital(ket)}</div>
                <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>{userUpdate} • {tglUpdate}</div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <b style={{ fontSize: 15, color: isMasuk ? '#16a34a' : '#dc2626' }}>{isMasuk ? '+ ' : '- '}{fmt(nilai(t))}</b>
                <div style={{ fontSize: 15, fontWeight: 'bold', color: '#2563eb', marginTop: 2, whiteSpace: 'nowrap' }}>Saldo: {fmt(t.saldoJalan)}</div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
