"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

// BARU: Helper Kapital + Kode Toko - sama seperti Kategori
function kapital(s) { return String(s || '').toUpperCase() }
function kodeTokoOf(t) {
  if (!t) return '000'
  return String(t.kode_toko || t.id).padStart(3, '0')
}

export default function Akun({ user, tokoId, toko }) {
  const [list, setList] = useState([])
  const [nama, setNama] = useState('')
  const [keterangan, setKeterangan] = useState('')
  const [editId, setEditId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  // BARU: Kode Toko - diambil dari props toko, kalau belum ada diambil dari tabel tokos
  const [tokoKode, setTokoKode] = useState(toko?.kode_toko || null)

  const tokoIdNum = tokoId ? Number(tokoId) : null

  function isAdminUser(u) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  const isAdmin = isAdminUser(user)
  const bolehAksesToko = isAdmin || (user?.allowed_tokos || []).map(x => String(x)).includes(String(tokoIdNum))
  function akunMilikTokoIni(x) {
    if (!x) return false
    return String(x.toko_id) === String(tokoIdNum)
  }

  // BARU: Kalau kode toko belum ikut dari page.jsx, ambil dari tabel tokos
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

  // BARU: Kode Toko yang ditampilkan
  const kodeTampil = tokoKode ? String(tokoKode).padStart(3, '0') : (toko ? kodeTokoOf(toko) : (tokoIdNum ? String(tokoIdNum).padStart(3, '0') : '---'))
  const namaTokoTampil = kapital(toko?.nama || toko?.nama_toko || toko?.name || '')

  async function load() {
    if (!tokoIdNum || !bolehAksesToko) { setList([]); setLoading(false); return }
    setLoading(true)
    const { data, error } = await supabase.from('akuns').select('*').eq('toko_id', tokoIdNum).order('created_at', { ascending: false })
    if (error) { console.log(error); setList([]) } else { setList(data || []) }
    setLoading(false)
  }
  useEffect(() => { load() }, [tokoId, user?.id])

  function bukaTambah() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    setEditId(null); setNama(''); setKeterangan(''); setShowForm(true)
  }
  function bukaEdit(x) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!akunMilikTokoIni(x)) return alert('Akun ini bukan punya toko ini')
    // BARU: Wajib kapital - data lama yang masih huruf kecil ikut dikapitalkan saat di-edit
    setEditId(x.id); setNama(kapital(x.nama)); setKeterangan(kapital(x.keterangan || '')); setShowForm(true)
  }
  function tutupForm() { setShowForm(false); setEditId(null); setNama(''); setKeterangan('') }

  async function simpan() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    // BARU: Wajib kapital - dipaksa kapital sebelum disimpan
    const namaBersih = kapital(nama.trim())
    const keteranganBersih = kapital(keterangan.trim())
    if (!namaBersih) return alert('Nama akun belum diisi')
    if (!tokoIdNum) return alert('Pilih toko dulu')
    if (editId) {
      const lama = list.find(x => String(x.id) === String(editId))
      if (lama && !akunMilikTokoIni(lama)) return alert('Akun ini bukan punya toko ini')
      const { error } = await supabase.from('akuns').update({ nama: namaBersih, keterangan: keteranganBersih }).eq('id', editId).eq('toko_id', tokoIdNum)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('akuns').insert([{ nama: namaBersih, keterangan: keteranganBersih, toko_id: tokoIdNum }])
      if (error) return alert(error.message)
    }
    tutupForm(); load()
  }

  async function hapus(x) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!akunMilikTokoIni(x)) return alert('Akun ini bukan punya toko ini')
    const { data: trx } = await supabase.from('transaksis').select('id,keterangan,tanggal,jumlah,akun_id,jenis,toko_id').eq('akun_id', x.id).eq('toko_id', tokoIdNum)
    const listTrx = trx || []
    const jumlahTrx = listTrx.length
    // === PERINGATAN HAPUS: CUKUP 5x ===
    for (let i = 1; i <= 5; i++) {
      const ok = confirm(`PERINGATAN ${i}/5 - HAPUS AKUN ${kapital(x.nama)}\n\nAkun ${kapital(x.nama)} punya ${jumlahTrx} transaksi di dalamnya.\n\nSemua transaksi di dalam ${kapital(x.nama)} akan DIHAPUS TOTAL + akun ${kapital(x.nama)} ikut terhapus.\nData yang sudah dihapus TIDAK BISA dikembalikan!\n\nKlik OK untuk lanjut ke peringatan ${i + 1}/5, atau Batal untuk BATALKAN SEMUA.`)
      if (!ok) { alert('Hapus DIBATALKAN. Tidak ada yang dihapus.'); return }
    }
    if (jumlahTrx > 0) {
      const idsHapus = listTrx.map(t => t.id)
      const pindahList = listTrx.filter(t => String(t.keterangan || '').startsWith('[Pindah Dana]'))
      if (pindahList.length > 0) {
        const { data: semua } = await supabase.from('transaksis').select('id,keterangan,tanggal,jumlah,akun_id,toko_id').eq('toko_id', tokoIdNum).in('keterangan', pindahList.map(t => t.keterangan))
        ;(semua || []).forEach(t => {
          const cocok = pindahList.find(p => String(p.keterangan) === String(t.keterangan) && String(p.tanggal).slice(0, 10) === String(t.tanggal).slice(0, 10) && Number(p.jumlah) === Number(t.jumlah))
          if (cocok && !idsHapus.includes(t.id)) idsHapus.push(t.id)
        })
      }
      const { error: eTrx } = await supabase.from('transaksis').delete().in('id', idsHapus)
      if (eTrx) return alert(eTrx.message)
    }
    const { error } = await supabase.from('akuns').delete().eq('id', x.id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    alert(`Berhasil! Akun ${kapital(x.nama)} + ${jumlahTrx} transaksi di dalamnya sudah dihapus semua.`)
    load()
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>Akun</b>
        <button onClick={showForm && !editId ? tutupForm : bukaTambah} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{showForm && !editId ? 'Tutup' : '+ Tambah Akun'}</button>
      </div>

      {/* BARU: Kode Toko - HANYA di judul atas, sama seperti Kategori */}
      {tokoIdNum && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <span style={{ fontSize: 22, fontWeight: '900', color: '#2563eb', letterSpacing: 2, lineHeight: 1, border: '2px solid #2563eb', borderRadius: 8, padding: '4px 10px', background: '#eef2ff' }}>{kodeTampil}</span>
          <span style={{ fontSize: 13, fontWeight: 'bold', textTransform: 'uppercase' }}>{namaTokoTampil || `Toko ${kodeTampil}`}</span>
          <span style={{ fontSize: 12, color: '#888' }}>Kode Toko</span>
        </div>
      )}

      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? 'Edit Akun' : 'Tambah Akun'}</b>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Nama Akun</label>
          {/* BARU: Wajib kapital - diketik langsung jadi KAPITAL */}
          <input autoFocus value={nama} onChange={e => setNama(kapital(e.target.value))} placeholder="Nama akun, misal: NEO" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', fontSize: 14, textTransform: 'uppercase' }} />
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Keterangan</label>
          {/* BARU: Wajib kapital - diketik langsung jadi KAPITAL */}
          <input value={keterangan} onChange={e => setKeterangan(kapital(e.target.value))} placeholder="Keterangan akun, misal: Rekening Neo Commerce" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0 12px', boxSizing: 'border-box', fontSize: 14, textTransform: 'uppercase' }} onKeyDown={e => { if (e.key === 'Enter') simpan() }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={simpan} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      {/* BARU: Judul daftar ditambah Kode Toko */}
      <b style={{ fontSize: 14 }}>Daftar Akun {toko ? `- ${kodeTampil} - ${toko.nama || toko.nama_toko || toko.name}` : ''}</b>
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {loading && <div style={{ textAlign: 'center', color: '#888' }}>Loading...</div>}
        {!loading && list.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada akun untuk toko ini. Klik + Tambah Akun.</div>}
        {list.map(x => (
          <div key={x.id} style={{ background: '#fff', padding: '12px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ minWidth: 0 }}>
              {/* BARU: Tampil juga dikapitalkan, biar data lama ikut rapi */}
              <b style={{ fontSize: 14, color: '#2563eb', textTransform: 'uppercase' }}>{kapital(x.nama)}</b>
              {x.keterangan && <div style={{ fontSize: 14, fontWeight: 'bold', color: '#000', textTransform: 'uppercase' }}>{kapital(x.keterangan)}</div>}
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0, marginLeft: 8 }}>
              <button onClick={() => bukaEdit(x)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#eef2ff', cursor: 'pointer' }}>Edit</button>
              <button onClick={() => hapus(x)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', cursor: 'pointer' }}>Hapus</button>
            </div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 12, color: '#888', marginTop: 8 }}>Hapus akun akan menghapus semua transaksi di dalam akun itu (harus OK 5x peringatan).</div>
    </div>
  )
}
