"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

// BARU: Hanya ditambah helper Kode Toko
function kapital(s) { return String(s || '').toUpperCase() }
function kodeTokoOf(t) {
  if (!t) return '000'
  return String(t.kode_toko || t.id).padStart(3, '0')
}

export default function Kategori({ user, tokoId, toko }) {
  const [list, setList] = useState([])
  const [nama, setNama] = useState('')
  const [editId, setEditId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  // BARU: Kode Toko - diambil dari props toko, kalau belum ada diambil dari tabel tokos
  const [tokoKode, setTokoKode] = useState(toko?.kode_toko || null)

  const tokoIdNum = tokoId ? Number(tokoId) : null

  // === AKSES: admin full, user biasa cuma toko yang dikasih akses di Kelola User ===
  function isAdminUser(u) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  const isAdmin = isAdminUser(user)
  const bolehAksesToko = isAdmin || (user?.allowed_tokos || []).map(x => String(x)).includes(String(tokoIdNum))
  // Kategori ini beneran punya toko ini?
  function kategoriMilikTokoIni(x) {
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

  // BARU: Kode Toko yang ditampilkan - dari tokoKode (tabel) atau dari props toko, atau dari id toko
  const kodeTampil = tokoKode ? String(tokoKode).padStart(3, '0') : (toko ? kodeTokoOf(toko) : (tokoIdNum ? String(tokoIdNum).padStart(3, '0') : '---'))
  const namaTokoTampil = kapital(toko?.nama || toko?.nama_toko || toko?.name || '')

  async function load() {
    // === AKSES: toko bukan punya dia -> jangan load apa-apa ===
    if (!tokoIdNum || !bolehAksesToko) { setList([]); setLoading(false); return }
    setLoading(true)
    const { data, error } = await supabase.from('kategoris').select('*').eq('toko_id', tokoIdNum).order('created_at', { ascending: false })
    if (error) { console.log(error); setList([]) } else { setList(data || []) }
    setLoading(false)
  }

  useEffect(() => { load() }, [tokoId, user?.id])

  function bukaTambah() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    setEditId(null); setNama(''); setShowForm(true)
  }
  function bukaEdit(x) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!kategoriMilikTokoIni(x)) return alert('Kategori ini bukan punya toko ini')
    setEditId(x.id); setNama(x.nama); setShowForm(true)
  }
  function tutupForm() { setShowForm(false); setEditId(null); setNama('') }

  async function simpan() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!nama.trim()) return alert('Nama kategori belum diisi')
    if (!tokoIdNum) return alert('Pilih toko dulu')
    if (editId) {
      // Cek dulu kategori yang di-edit beneran punya toko ini
      const lama = list.find(x => String(x.id) === String(editId))
      if (lama && !kategoriMilikTokoIni(lama)) return alert('Kategori ini bukan punya toko ini')
      const { error } = await supabase.from('kategoris').update({ nama: nama.trim() }).eq('id', editId).eq('toko_id', tokoIdNum)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('kategoris').insert([{ nama: nama.trim(), toko_id: tokoIdNum }])
      if (error) return alert(error.message)
    }
    tutupForm(); load()
  }

  async function hapus(id) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    // Cek dulu kategori yang dihapus beneran punya toko ini
    const lama = list.find(x => String(x.id) === String(id))
    if (lama && !kategoriMilikTokoIni(lama)) return alert('Kategori ini bukan punya toko ini')
    if (!confirm('Yakin hapus kategori ini?')) return
    const { error } = await supabase.from('kategoris').delete().eq('id', id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    load()
  }

  // === AKSES: user biasa nyangkut di toko orang lain -> jangan tampilin apa-apa ===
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
      {/* HEADER - SAMA PERSIS KAYAK KELOLA TOKO: JUDUL KIRI, TOMBOL KANAN */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>📂 Kategori</b>
        <button onClick={showForm && !editId ? tutupForm : bukaTambah} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{showForm && !editId ? '✕ Tutup' : '+ Tambah Kategori'}</button>
      </div>

      {/* Kode Toko - HANYA di judul atas, mewakili semua baris di bawahnya */}
      {tokoIdNum && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <span style={{ fontSize: 22, fontWeight: '900', color: '#2563eb', letterSpacing: 2, lineHeight: 1, border: '2px solid #2563eb', borderRadius: 8, padding: '4px 10px', background: '#eef2ff' }}>{kodeTampil}</span>
          <span style={{ fontSize: 13, fontWeight: 'bold', textTransform: 'uppercase' }}>{namaTokoTampil || `Toko ${kodeTampil}`}</span>
          <span style={{ fontSize: 12, color: '#888' }}>Kode Toko</span>
        </div>
      )}

      {/* FORM - CUMA MUNCUL KALAU KLIK + TAMBAH KATEGORI / EDIT */}
      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? 'Edit Kategori' : 'Tambah Kategori'}</b>
          <input autoFocus value={nama} onChange={e => setNama(e.target.value)} placeholder="Nama kategori, misal: Gas" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '10px 0', boxSizing: 'border-box', fontSize: 14 }} onKeyDown={e => { if (e.key === 'Enter') simpan() }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={simpan} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      {/* DAFTAR - SAMA KAYAK DAFTAR TOKO */}
      <b style={{ fontSize: 14 }}>Daftar Kategori {toko ? `- ${kodeTampil} - ${toko.nama || toko.nama_toko || toko.name}` : ''}</b>
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {loading && <div style={{ textAlign: 'center', color: '#888' }}>Loading...</div>}
        {!loading && list.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada kategori untuk toko ini. Klik + Tambah Kategori.</div>}
        {list.map(x => (
          <div key={x.id} style={{ background: '#fff', padding: '12px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            {/* REVISI: Kode Toko di baris DIHAPUS - sudah diwakili judul atas */}
            <div>
              <b style={{ fontSize: 14 }}>{x.nama}</b>
              <div style={{ fontSize: 11, color: '#888' }}>{x.created_at ? new Date(x.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => bukaEdit(x)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#eef2ff', cursor: 'pointer' }}>Edit</button>
              <button onClick={() => hapus(x.id)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', cursor: 'pointer' }}>Hapus</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
