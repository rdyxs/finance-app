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

const ALL_PERMS = [
  { id: 'read', label: 'Lihat' },
  { id: 'add', label: 'Tambah' },
  { id: 'edit', label: 'Edit' },
  { id: 'delete', label: 'Hapus' },
]

// Normalisasi allowed_menus lama (array) jadi object { menu: [perms] }
function normalizeMenus(raw) {
  if (!raw) return {}
  if (Array.isArray(raw)) {
    const o = {}
    raw.forEach(m => { o[m] = ['read'] })
    return o
  }
  return raw || {}
}

export default function KelolaUser(props) {
  const [users, setUsers] = useState([])
  const [tokos, setTokos] = useState([])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [menus, setMenus] = useState({}) // { transaksi: ['read','add'], memo: ['read'] }
  const [allowedTokos, setAllowedTokos] = useState([])
  const [editId, setEditId] = useState(null)
  const [showForm, setShowForm] = useState(false)

  async function load() {
    const { data } = await supabase.from('app_users').select('*').order('created_at', { ascending: false })
    if (data) setUsers(data)
    let t = await supabase.from('tokos').select('*').order('created_at', { ascending: false })
    if (t.error) {
      const t2 = await supabase.from('toko').select('*').order('created_at', { ascending: false })
      t = t2
    }
    if (t.data) setTokos(t.data)
  }
  useEffect(() => { load() }, [])

  function isAdminUser(u) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  const editUser = users.find(u => String(u.id) === String(editId))
  const editIsAdmin = isAdminUser(editUser)

  // === CENTANG MENU ===
  function toggleMenu(menuId) {
    setMenus(prev => {
      const next = { ...prev }
      if (next[menuId]) delete next[menuId]
      else next[menuId] = ['read'] // default kalau dicentang: cuma Lihat
      return next
    })
  }
  // === CENTANG PERM PER MENU (Lihat/Tambah/Edit/Hapus di kanan) ===
  function togglePerm(menuId, permId) {
    setMenus(prev => {
      const cur = prev[menuId] || []
      let nextPerms
      if (cur.includes(permId)) nextPerms = cur.filter(x => x !== permId)
      else nextPerms = [...cur, permId]
      // Kalau perms habis, menu-nya ikut kehapus
      if (nextPerms.length === 0) {
        const next = { ...prev }
        delete next[menuId]
        return next
      }
      return { ...prev, [menuId]: nextPerms }
    })
  }
  function toggleToko(tokoId) {
    const idStr = String(tokoId)
    if (allowedTokos.map(x => String(x)).includes(idStr)) setAllowedTokos(allowedTokos.filter(x => String(x) !== idStr))
    else setAllowedTokos([...allowedTokos, tokoId])
  }

  function bukaTambah() {
    setEditId(null); setEmail(''); setPassword(''); setMenus({}); setAllowedTokos([]); setShowForm(true)
  }
  function bukaEdit(u) {
    setEditId(u.id)
    setEmail(u.email || u.nama || '')
    setPassword('')
    setMenus(normalizeMenus(u.allowed_menus))
    setAllowedTokos(Array.isArray(u.allowed_tokos) ? u.allowed_tokos : [])
    setShowForm(true)
  }
  function tutupForm() {
    setShowForm(false); setEditId(null); setEmail(''); setPassword(''); setMenus({}); setAllowedTokos([])
  }

  async function simpan() {
    if (!email.trim()) return alert('Email / Username belum diisi')
    if (!editId && !password.trim()) return alert('Password belum diisi')
    // User biasa wajib pilih minimal 1 menu + 1 toko. Admin dikecualikan.
    if (!editIsAdmin) {
      if (Object.keys(menus).length === 0) return alert('Pilih minimal 1 menu')
      if (allowedTokos.length === 0) return alert('Pilih minimal 1 toko')
    }

    // NAMA = EMAIL / USERNAME (karena kolom Nama dihapus)
    const payload = {
      nama: email.trim(),
      email: email.trim(),
    }
    if (password.trim()) payload.password = password.trim()
    // Admin: cuma password yang boleh berubah, akses jangan ditimpa
    if (!editIsAdmin) {
      payload.allowed_menus = menus
      payload.allowed_tokos = allowedTokos.map(x => Number(x))
    }

    if (editId) {
      const { error } = await supabase.from('app_users').update(payload).eq('id', editId)
      if (error) return alert(error.message)
    } else {
      // Cek duplikat username
      const { data: cek } = await supabase.from('app_users').select('id').or(`nama.ilike.${email.trim()},email.ilike.${email.trim()}`).limit(1)
      if (cek && cek.length > 0) return alert('Username / Email ini sudah dipakai')
      const { error } = await supabase.from('app_users').insert([payload])
      if (error) return alert(error.message)
    }
    tutupForm(); load()
  }

  async function hapusUser() {
    if (editIsAdmin) return alert('User admin tidak bisa dihapus')
    if (!editId) return
    if (!confirm(`Yakin hapus user "${email}"?`)) return
    const { error } = await supabase.from('app_users').delete().eq('id', editId)
    if (error) return alert(error.message)
    tutupForm(); load()
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>Kelola User</b>
        <button onClick={showForm && !editId ? tutupForm : bukaTambah} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{showForm && !editId ? 'Tutup' : '+ Tambah User'}</button>
      </div>

      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? 'Edit User' : 'Tambah User'}</b>

          {/* === EMAIL / USERNAME + PASSWORD - NAMA DIHAPUS === */}
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Email / Username</label>
          <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email / Username" disabled={editIsAdmin} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
          {editIsAdmin && <div style={{ fontSize: 12, color: '#888', marginBottom: 6 }}>User admin: username tidak bisa diubah, hanya password.</div>}

          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Password</label>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder={editId ? 'Kosongkan kalau tidak ganti password' : 'Password'} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />

          {/* === AKSES MENU + PERM PER BARIS === */}
          {!editIsAdmin && (
            <>
              <b style={{ display: 'block', fontSize: 13, marginTop: 12 }}>Akses Menu</b>
              <div style={{ border: '1px solid #eee', borderRadius: 8, marginTop: 6, overflow: 'hidden' }}>
                {ALL_MENUS.map((m, idx) => {
                  const aktif = !!menus[m.id]
                  const perms = menus[m.id] || []
                  return (
                    <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '10px 10px', borderTop: idx === 0 ? 'none' : '1px solid #f0f0f0', background: aktif ? '#f0f7ff' : '#fff' }}>
                      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: aktif ? 'bold' : 'normal', cursor: 'pointer', flex: 1 }}>
                        <input type="checkbox" checked={aktif} onChange={() => toggleMenu(m.id)} /> {m.label}
                      </label>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {ALL_PERMS.map(p => (
                          <label key={p.id} style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: 12, color: aktif ? '#333' : '#bbb', cursor: aktif ? 'pointer' : 'not-allowed' }}>
                            <input type="checkbox" disabled={!aktif} checked={perms.includes(p.id)} onChange={() => togglePerm(m.id, p.id)} /> {p.label}
                          </label>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>

              <b style={{ display: 'block', fontSize: 13, marginTop: 14 }}>Akses Toko</b>
              <div style={{ border: '1px solid #eee', borderRadius: 8, marginTop: 6 }}>
                {tokos.map((t, idx) => (
                  <label key={t.id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '10px', fontSize: 13, borderTop: idx === 0 ? 'none' : '1px solid #f0f0f0', cursor: 'pointer' }}>
                    <input type="checkbox" checked={allowedTokos.map(x => String(x)).includes(String(t.id))} onChange={() => toggleToko(t.id)} /> {t.nama || t.name || `Toko ${t.id}`}
                  </label>
                ))}
                {tokos.length === 0 && <div style={{ padding: 10, fontSize: 13, color: '#888' }}>Belum ada toko</div>}
              </div>
            </>
          )}

          {/* === TOMBOL: SIMPAN - HAPUS - BATAL === */}
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button onClick={simpan} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            {editId && !editIsAdmin && (
              <button onClick={hapusUser} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>
            )}
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fda4af', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      {/* LIST USER */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {users.map(u => {
          const isAdmin = isAdminUser(u)
          const menuList = Object.keys(normalizeMenus(u.allowed_menus))
          return (
            <div key={u.id} onClick={() => bukaEdit(u)} style={{ background: '#fff', padding: 12, borderRadius: 10, boxShadow: '0 2px 8px rgba(0,0,0,0.06)', cursor: 'pointer' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <b style={{ fontSize: 14 }}>{u.email || u.nama}</b>
                {isAdmin && <span style={{ fontSize: 11, background: '#2563eb', color: '#fff', padding: '2px 8px', borderRadius: 20 }}>ADMIN - FULL AKSES</span>}
              </div>
              <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>
                {isAdmin ? 'Semua menu & semua toko • Hanya bisa ganti password' : `Menu: ${menuList.length > 0 ? menuList.join(', ') : '-'} • Toko: ${(u.allowed_tokos || []).join(', ') || '-'}`}
              </div>
            </div>
          )
        })}
        {users.length === 0 && <div style={{ textAlign: 'center', color: '#888', fontSize: 13 }}>Belum ada user</div>}
      </div>
    </div>
  )
}
