"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

const DAFTAR_MENU = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'transaksi', label: 'Transaksi' },
  { key: 'memo', label: 'Memo' },
  { key: 'akun', label: 'Akun' },
  { key: 'kategori', label: 'Kategori' },
  { key: 'laporan', label: 'Laporan' },
  { key: 'toko', label: 'Kelola Toko' },
  { key: 'user', label: 'Kelola User' },
]

function aksesDefault() {
  const o = {}
  DAFTAR_MENU.forEach(m => { o[m.key] = { lihat: true, tambah: false, edit: false, hapus: false } })
  return o
}
function normalisasiAkses(raw) {
  const base = aksesDefault()
  if (!raw) return base
  let obj = raw
  if (typeof raw === 'string') { try { obj = JSON.parse(raw) } catch { return base } }
  Object.keys(obj || {}).forEach(k => {
    if (base[k]) base[k] = { ...base[k], ...(obj[k] || {}) }
  })
  return base
}

export default function KelolaUser({ user }) {
  const [users, setUsers] = useState([])
  const [tokos, setTokos] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [allowedTokos, setAllowedTokos] = useState([])
  const [aksesMenu, setAksesMenu] = useState(aksesDefault())
  const [cari, setCari] = useState('')

  useEffect(() => { loadSemua() }, [])

  async function loadSemua() {
    setLoading(true)
    const rToko = await supabase.from('tokos').select('*').order('id', { ascending: true })
    setTokos(rToko.data || [])
    const rUser = await supabase.from('app_users').select('*').order('nama', { ascending: true })
    setUsers(rUser.data || [])
    setLoading(false)
  }

  function resetForm() {
    setEditId(null); setNama(''); setEmail(''); setPassword(''); setAllowedTokos([]); setAksesMenu(aksesDefault())
  }
  function bukaTambah() { resetForm(); setShowForm(true) }
  function bukaEdit(u) {
    setEditId(u.id)
    setNama(u.nama || '')
    setEmail(u.email || '')
    setPassword(u.password || u.pass || u.kata_sandi || '')
    setAllowedTokos((u.allowed_tokos || u.toko_ids || []).map(x => String(x)))
    setAksesMenu(normalisasiAkses(u.akses_menu || u.permissions || u.menu_akses))
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function toggleToko(id) {
    const s = String(id)
    setAllowedTokos(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s])
  }
  function toggleAkses(menuKey, jenis) {
    setAksesMenu(prev => ({
      ...prev,
      [menuKey]: { ...prev[menuKey], [jenis]: !prev[menuKey][jenis] }
    }))
  }
  function setSemuaMenu(jenis, nilai) {
    setAksesMenu(prev => {
      const o = {}
      Object.keys(prev).forEach(k => { o[k] = { ...prev[k], [jenis]: nilai } })
      return o
    })
  }
  function pilihSemuaToko() { setAllowedTokos(tokos.map(t => String(t.id))) }
  function kosongkanToko() { setAllowedTokos([]) }

  async function simpanUser() {
    const namaBersih = nama.trim()
    if (!namaBersih) return alert('Nama user wajib diisi, Boss.')
    if (!password) return alert('Password wajib diisi, Boss.')
    if (allowedTokos.length === 0 && namaBersih.toLowerCase() !== 'admin') {
      if (!confirm('User ini belum dikasih akses toko satupun, Boss. Tetep simpan?')) return
    }
    const payload = {
      nama: namaBersih,
      email: email.trim() || namaBersih,
      password: password,
      allowed_tokos: allowedTokos.map(x => Number(x)),
      akses_menu: aksesMenu,
    }
    let err = null
    if (editId) {
      const r = await supabase.from('app_users').update(payload).eq('id', editId)
      err = r.error
    } else {
      const r = await supabase.from('app_users').insert([payload])
      err = r.error
    }
    if (err) {
      // Kalau kolom akses_menu belum ada di Supabase, kasih tau Boss-nya
      if (String(err.message || '').includes('akses_menu')) {
        alert('Kolom akses_menu belum ada di tabel app_users, Boss. Jalanin SQL di bawah dulu ya, baru Simpan lagi.\n\nALTER TABLE app_users ADD COLUMN IF NOT EXISTS akses_menu JSONB DEFAULT \'{}\';')
        return
      }
      alert('Gagal simpan: ' + err.message); return
    }
    alert('Berhasil disimpan, Boss ✅')
    setShowForm(false); resetForm(); loadSemua()
  }

  async function hapusUser(u) {
    if (String(u.nama || '').toLowerCase() === 'admin') return alert('Admin nggak boleh dihapus, Boss.')
    if (!confirm('Hapus user ' + u.nama + '?')) return
    const { error } = await supabase.from('app_users').delete().eq('id', u.id)
    if (error) return alert('Gagal hapus: ' + error.message)
    loadSemua()
  }

  function labelToko(t) {
    const kode = t.kode_toko ? String(t.kode_toko).padStart(3, '0') : String(t.id).padStart(3, '0')
    return kode + ' - ' + (t.nama || t.nama_toko || t.name || '')
  }
  function ringkasMenu(akses) {
    const a = normalisasiAkses(akses)
    return DAFTAR_MENU.filter(m => a[m.key]?.lihat).map(m => m.label).join(', ')
  }
  function ringkasHak(akses, menuKey) {
    const a = normalisasiAkses(akses)[menuKey] || {}
    const arr = []
    if (a.lihat) arr.push('Lihat')
    if (a.tambah) arr.push('Tambah')
    if (a.edit) arr.push('Edit')
    if (a.hapus) arr.push('Hapus')
    return arr.join(' / ') || '-'
  }

  const usersFiltered = users.filter(u =>
    String(u.nama || '').toLowerCase().includes(cari.toLowerCase()) ||
    String(u.email || '').toLowerCase().includes(cari.toLowerCase())
  )

  if (loading) return <div style={{ padding: 20, textAlign: 'center', color: '#888' }}>Loading user...</div>

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>👥 Kelola User</b>
        <button onClick={bukaTambah} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>+ Tambah User</button>
      </div>

      <input value={cari} onChange={e => setCari(e.target.value)} placeholder="Cari nama user..." style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '12px 0', boxSizing: 'border-box' }} />

      {/* ===== FORM TAMBAH / EDIT ===== */}
      {showForm && (
        <div style={{ background: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, border: '1px solid #eee' }}>
          <b>{editId ? 'Edit User' : 'Tambah User Baru'}</b>

          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 12 }}>Nama User</label>
          <input value={nama} onChange={e => setNama(e.target.value.toUpperCase())} placeholder="ABC" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', marginTop: 4, boxSizing: 'border-box', textTransform: 'uppercase' }} />

          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 10 }}>Email (boleh sama kayak nama)</label>
          <input value={email} onChange={e => setEmail(e.target.value)} placeholder="ABC" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', marginTop: 4, boxSizing: 'border-box' }} />

          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 10 }}>Password</label>
          <input value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', marginTop: 4, boxSizing: 'border-box' }} />

          {/* ===== AKSES TOKO ===== */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
            <b style={{ fontSize: 13 }}>🏪 Akses Toko</b>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={pilihSemuaToko} style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #ddd', background: '#fff', fontSize: 12, cursor: 'pointer' }}>Pilih Semua</button>
              <button onClick={kosongkanToko} style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #ddd', background: '#fff', fontSize: 12, cursor: 'pointer' }}>Kosongkan</button>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
            {tokos.length === 0 && <div style={{ fontSize: 12, color: '#888' }}>Belum ada toko.</div>}
            {tokos.map(t => {
              const aktif = allowedTokos.includes(String(t.id))
              return (
                <label key={t.id} onClick={() => toggleToko(t.id)} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '10px 8px', borderRadius: 8, background: aktif ? '#eef2ff' : '#f9fafb', cursor: 'pointer', fontSize: 13, fontWeight: aktif ? 'bold' : 'normal' }}>
                  <input type="checkbox" checked={aktif} readOnly /> {labelToko(t).toUpperCase()}
                </label>
              )
            })}
          </div>
          <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 'bold', marginTop: 6 }}>Dipilih: {allowedTokos.length} toko</div>

          {/* ===== AKSES MENU ===== */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
            <b style={{ fontSize: 13 }}>🔐 Akses Menu</b>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => setSemuaMenu('tambah', true)} style={{ padding: '6px 8px', borderRadius: 6, border: '1px solid #ddd', background: '#fff', fontSize: 11, cursor: 'pointer' }}>Semua Bisa Tambah</button>
              <button onClick={() => { setSemuaMenu('tambah', false); setSemuaMenu('edit', false); setSemuaMenu('hapus', false) }} style={{ padding: '6px 8px', borderRadius: 6, border: '1px solid #ddd', background: '#fef9c3', fontSize: 11, cursor: 'pointer' }}>Semua Cuma Lihat</button>
            </div>
          </div>
          <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Kalau cuma mau user bisa LIHAT aja, centang Lihat aja — jangan centang Tambah / Edit / Hapus.</div>

          <div style={{ marginTop: 8, border: '1px solid #eee', borderRadius: 10, overflow: 'hidden' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr repeat(4, 1fr)', background: '#f3f4f6', padding: '8px 10px', fontSize: 11, fontWeight: 'bold', textAlign: 'center' }}>
              <div style={{ textAlign: 'left' }}>Menu</div><div>Lihat</div><div>Tambah</div><div>Edit</div><div>Hapus</div>
            </div>
            {DAFTAR_MENU.map(m => (
              <div key={m.key} style={{ display: 'grid', gridTemplateColumns: '1.2fr repeat(4, 1fr)', padding: '10px', borderTop: '1px solid #f3f4f6', fontSize: 13, textAlign: 'center', alignItems: 'center' }}>
                <div style={{ textAlign: 'left', fontWeight: 'bold' }}>{m.label}</div>
                {['lihat', 'tambah', 'edit', 'hapus'].map(jenis => (
                  <div key={jenis}><input type="checkbox" checked={!!aksesMenu[m.key]?.[jenis]} onChange={() => toggleAkses(m.key, jenis)} style={{ width: 18, height: 18 }} /></div>
                ))}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button onClick={simpanUser} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>💾 Simpan User</button>
            <button onClick={() => { setShowForm(false); resetForm() }} style={{ padding: 12, borderRadius: 8, border: 'none', background: '#f3f4f6', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      {/* ===== DAFTAR USER ===== */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {usersFiltered.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada user.</div>}
        {usersFiltered.map(u => {
          const isAdminU = String(u.nama || '').toLowerCase() === 'admin'
          return (
            <div key={u.id} style={{ background: '#fff', borderRadius: 12, padding: 14, display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
              <div>
                <b style={{ textTransform: 'uppercase' }}>{u.nama || '-'}</b>
                <span style={{ marginLeft: 6, fontSize: 11, background: isAdminU ? '#dbeafe' : '#fef9c3', color: isAdminU ? '#1d4ed8' : '#854d0e', padding: '2px 8px', borderRadius: 20, fontWeight: 'bold' }}>{isAdminU ? 'ADMIN' : 'USER'}</span>
                <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>Menu: {ringkasMenu(u.akses_menu || u.permissions)}</div>
                <div style={{ fontSize: 12, color: '#666' }}>Toko: {(u.allowed_tokos || []).join(', ') || '-'}</div>
                <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>
                  Transaksi: {ringkasHak(u.akses_menu, 'transaksi')} | Memo: {ringkasHak(u.akses_menu, 'memo')} | Akun: {ringkasHak(u.akses_menu, 'akun')}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <button onClick={() => bukaEdit(u)} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer', fontSize: 12 }}>Edit</button>
                {!isAdminU && <button onClick={() => hapusUser(u)} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#fee2e2', color: '#991b1b', fontWeight: 'bold', cursor: 'pointer', fontSize: 12 }}>Hapus</button>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
