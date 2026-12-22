"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

const ALL_MENUS = [
  { id: 'transaksi', label: 'Transaksi' },
  { id: 'memo', label: 'Memo' },
  { id: 'akun', label: 'Akun' },
  { id: 'kategori', label: 'Kategori' },
  { id: 'toko', label: 'Kelola Toko' },
  { id: 'user', label: 'Kelola User' },
]
const GLOBAL_PERMS = [
  { id: 'read', label: 'Lihat' },
  { id: 'add', label: 'Tambah' },
  { id: 'edit', label: 'Edit' },
  { id: 'delete', label: 'Hapus' },
]

function normalizeAllowed(raw) {
  if (!raw) return {}
  if (Array.isArray(raw)) {
    const o = {}
    raw.forEach(m => { o[m] = ['read', 'add', 'edit', 'delete'] })
    return o
  }
  return raw
}

// === BARU: Kode toko - kalau kolom kode_toko belum ada, pake ID jadi 001, 002 ===
function kodeTokoOf(t) {
  if (!t) return '000'
  return String(t.kode_toko || t.id).padStart(3, '0')
}
function labelToko(t) {
  return kodeTokoOf(t) + ' - ' + (t.nama || t.nama_toko || t.name || '')
}

export default function KelolaUser(props) {
  const [users, setUsers] = useState([])
  const [tokos, setTokos] = useState([])
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [menus, setMenus] = useState([])
  const [globalPerms, setGlobalPerms] = useState(['read'])
  const [allowedTokos, setAllowedTokos] = useState([])
  const [editId, setEditId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  // === BARU: state buat edit kode toko ===
  const [editKode, setEditKode] = useState({})

  async function load() {
    const { data } = await supabase.from('app_users').select('*').order('created_at', { ascending: false })
    if (data) setUsers(data)
    let t = await supabase.from('tokos').select('*').order('created_at', { ascending: false })
    if (t.error) {
      const t2 = await supabase.from('toko').select('*').order('created_at', { ascending: false })
      t = t2
    }
    if (t.data) {
      setTokos(t.data)
      const m = {}
      t.data.forEach(x => { m[x.id] = kodeTokoOf(x) })
      setEditKode(m)
    }
  }
  useEffect(() => { load() }, [])

  function toggleMenu(id) {
    if (menus.includes(id)) setMenus(menus.filter(x => x !== id))
    else setMenus([...menus, id])
  }
  function toggleGlobal(id) {
    if (globalPerms.includes(id)) setGlobalPerms(globalPerms.filter(x => x !== id))
    else setGlobalPerms([...globalPerms, id])
  }
  function toggleToko(id) {
    const sid = String(id)
    const cur = allowedTokos.map(x => String(x))
    if (cur.includes(sid)) setAllowedTokos(allowedTokos.filter(x => String(x) !== sid))
    else setAllowedTokos([...allowedTokos, id])
  }

  function resetForm() {
    setNama(''); setEmail(''); setPassword(''); setMenus([]); setGlobalPerms(['read']); setAllowedTokos([]); setEditId(null); setShowForm(false)
  }
  function bukaTambah() {
    resetForm()
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function simpan(e) {
    e.preventDefault()
    if (!nama.trim() || !email.trim()) { alert('Nama & Email wajib'); return }
    if (!editId && !password.trim()) { alert('Password wajib untuk user baru'); return }
    const allowed_menus = {}
    menus.forEach(m => { allowed_menus[m] = globalPerms })
    const payload = { nama: nama.trim(), email: email.trim(), allowed_menus, allowed_tokos: allowedTokos }
    if (password.trim()) payload.password = password.trim()
    if (editId) {
      const { error } = await supabase.from('app_users').update(payload).eq('id', editId)
      if (error) { alert(error.message); return }
      alert('User berhasil di-edit')
    } else {
      const { error } = await supabase.from('app_users').insert([{ ...payload, toko_id: 3 }])
      if (error) { alert(error.message); return }
      alert('User berhasil ditambah')
    }
    resetForm(); load()
  }

  function mulaiEdit(u) {
    const p = normalizeAllowed(u.allowed_menus)
    const mList = Object.keys(p)
    const g = mList.length > 0 ? (p[mList[0]] || ['read']) : ['read']
    setEditId(u.id); setNama(u.nama || ''); setEmail(u.email || ''); setPassword('')
    setMenus(mList); setGlobalPerms(g); setAllowedTokos(u.allowed_tokos || []); setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function hapus(id) {
    if (!confirm('Hapus user ini?')) return
    await supabase.from('app_users').delete().eq('id', id)
    load()
  }

  // === BARU: simpan kode toko yang diedit ===
  async function simpanKodeToko(toko) {
    const kodeBaru = String(editKode[toko.id] || '').trim()
    if (!kodeBaru) return alert('Kode toko nggak boleh kosong, Boss.')
    if (kodeBaru === '000') return alert('000 itu khusus ADMIN / SEMUA TOKO, Boss. Pake 001 ke atas ya.')
    const kodeFix = kodeBaru.padStart(3, '0')
    const kembar = tokos.find(t => String(t.id) !== String(toko.id) && kodeTokoOf(t) === kodeFix)
    if (kembar) return alert('Kode ' + kodeFix + ' udah dipake ' + (kembar.nama || '') + ', Boss. Pake kode lain ya.')
    const { error } = await supabase.from('tokos').update({ kode_toko: kodeFix }).eq('id', toko.id)
    if (error) {
      if (String(error.message || '').includes('kode_toko')) {
        alert('Kolom kode_toko belum ada, Boss. Jalanin ini di Supabase SQL dulu ya:\n\nALTER TABLE tokos ADD COLUMN IF NOT EXISTS kode_toko TEXT UNIQUE;\nUPDATE tokos SET kode_toko = LPAD(id::text, 3, \'0\') WHERE kode_toko IS NULL;')
        return
      }
      alert('Gagal simpan kode: ' + error.message); return
    }
    alert('Kode toko ' + (toko.nama || '') + ' jadi ' + kodeFix + ' ✅')
    load()
  }

  function formatAkses(u) {
    const p = normalizeAllowed(u.allowed_menus)
    const menuStr = Object.keys(p).map(m => ALL_MENUS.find(x => x.id === m)?.label || m).join(', ') || '-'
    const firstMenu = Object.keys(p)[0]
    const userPerms = firstMenu ? (p[firstMenu] || []).map(x => GLOBAL_PERMS.find(y => y.id === x)?.label || x).join(', ') : '-'
    const tokoStr = (u.allowed_tokos || []).map(tid => {
      const t = tokos.find(x => String(x.id) === String(tid))
      return t ? labelToko(t) : null
    }).filter(Boolean).join(', ')
    return { menuStr, userPerms, tokoStr }
  }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <h3 style={{ margin: 0, color: '#1d4ed8', fontWeight: '800' }}>👥 Kelola User</h3>
        {!showForm && <button onClick={bukaTambah} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold' }}>+ Tambah User</button>}
      </div>

      {showForm && (
      <form onSubmit={simpan} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
        <b>{editId ? 'Edit User' : 'Tambah User'}</b>
        <input placeholder="Nama" value={nama} onChange={e => setNama(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <input placeholder="Email / Username" value={email} onChange={e => setEmail(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <input placeholder={editId ? 'Password baru (kosongkan jika tidak ganti)' : 'Password'} value={password} onChange={e => setPassword(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />

        <b>Akses Menu:</b>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {ALL_MENUS.map(m => (
            <label key={m.id} style={{ display: 'flex', gap: 8, alignItems: 'center', background: '#f3f4f6', padding: '8px 10px', borderRadius: 8 }}>
              <input type="checkbox" checked={menus.includes(m.id)} onChange={() => toggleMenu(m.id)} /> {m.label}
            </label>
          ))}
        </div>

        <b>Akses User:</b>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', background: '#eef2ff', padding: '10px', borderRadius: 8 }}>
          {GLOBAL_PERMS.map(p => (
            <label key={p.id} style={{ display: 'flex', gap: 5, alignItems: 'center', fontSize: 14, fontWeight: 'bold' }}>
              <input type="checkbox" checked={globalPerms.includes(p.id)} onChange={() => toggleGlobal(p.id)} /> {p.label}
            </label>
          ))}
        </div>
        <div style={{ fontSize: 12, color: '#888' }}>Kalau cuma Lihat = Read Only. Berlaku untuk semua menu yang dicentang di atas.</div>

        <b>Akses Toko:</b>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {tokos.map(t => (
            <label key={t.id} style={{ display: 'flex', gap: 8, alignItems: 'center', background: '#f3f4f6', padding: '8px 10px', borderRadius: 8 }}>
              <input type="checkbox" checked={allowedTokos.map(x => String(x)).includes(String(t.id))} onChange={() => toggleToko(t.id)} /> {labelToko(t)}
            </label>
          ))}
          {tokos.length === 0 && <div style={{ fontSize: 13, color: '#888' }}>Belum ada toko. Tambah dulu di Kelola Toko.</div>}
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold' }}>Simpan</button>
          <button type="button" onClick={resetForm} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold' }}>Batal</button>
        </div>
      </form>
      )}

      {/* === BARU: Edit Kode Toko - tampilannya ngikutin gaya file lama === */}
      <div style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
        <b>🏪 Edit Kode Toko</b>
        <div style={{ fontSize: 12, color: '#888' }}>Ganti nomornya di sini, Boss. 000 khusus ADMIN, jangan dipake buat toko. Contoh: 001, 002, 003.</div>
        {tokos.map(t => (
          <div key={t.id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div style={{ flex: 1, fontSize: 13, fontWeight: 'bold', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.nama || t.nama_toko || t.name || '-'}</div>
            <input
              value={editKode[t.id] || ''}
              onChange={e => setEditKode(prev => ({ ...prev, [t.id]: e.target.value.replace(/[^0-9]/g, '').slice(0, 3) }))}
              inputMode="numeric"
              style={{ width: 70, padding: '8px 6px', borderRadius: 8, border: '1px solid #ddd', textAlign: 'center', fontWeight: '900', letterSpacing: 2 }}
            />
            <button type="button" onClick={() => simpanKodeToko(t)} style={{ padding: '8px 10px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', fontSize: 12 }}>Simpan Kode</button>
          </div>
        ))}
        {tokos.length === 0 && <div style={{ fontSize: 13, color: '#888' }}>Belum ada toko.</div>}
      </div>

      <b>Daftar User</b>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
        {users.map(u => {
          const { menuStr, userPerms, tokoStr } = formatAkses(u)
          return (
          <div key={u.id} style={{ background: '#fff', padding: 12, borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <div style={{ flex: 1 }}>
              <b>{u.nama}</b> <span style={{ fontSize: 12, color: '#888' }}>{u.email}</span><br />
              <div style={{ fontSize: 12, color: '#1d4ed8', marginTop: 4, lineHeight: 1.5 }}>Akses Menu: {menuStr}</div>
              <div style={{ fontSize: 12, color: '#7c3aed', marginTop: 2, lineHeight: 1.5 }}>Akses User: {userPerms}</div>
              <div style={{ fontSize: 12, color: '#16a34a', marginTop: 2, lineHeight: 1.5 }}>🏪 Toko: {tokoStr || '-'}</div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button onClick={() => mulaiEdit(u)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#eef' }}>Edit</button>
              <button onClick={() => hapus(u.id)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#fee' }}>Hapus</button>
            </div>
          </div>
          )
        })}
        {users.length === 0 && <div style={{ fontSize: 13, color: '#888' }}>Belum ada user.</div>}
      </div>
    </div>
  )
}
