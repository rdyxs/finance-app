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

export default function KelolaUser(props) {
  const [users, setUsers] = useState([])
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [allowed, setAllowed] = useState([])
  const [editId, setEditId] = useState(null)
  const [showForm, setShowForm] = useState(false)

  async function load() {
    const { data, error } = await supabase.from('app_users').select('*').order('created_at', { ascending: false })
    if (error) { alert('Gagal load user: ' + error.message); return }
    if (data) setUsers(data)
  }
  useEffect(() => { load() }, [])

  function toggleMenu(id) {
    if (allowed.includes(id)) setAllowed(allowed.filter(x => x !== id))
    else setAllowed([...allowed, id])
  }

  function resetForm() {
    setNama(''); setEmail(''); setPassword(''); setAllowed([]); setEditId(null); setShowForm(false)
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
    const payload = { nama: nama.trim(), email: email.trim(), allowed_menus: allowed }
    if (password.trim()) payload.password = password.trim()
    if (editId) {
      const { error } = await supabase.from('app_users').update(payload).eq('id', editId)
      if (error) { alert(error.message); return }
      alert('User berhasil di-edit')
    } else {
      const { error } = await supabase.from('app_users').insert([{ ...payload, role: 'user', toko_id: 3 }])
      if (error) { alert(error.message); return }
      alert('User berhasil ditambah')
    }
    resetForm(); load()
  }

  function mulaiEdit(u) {
    setEditId(u.id); setNama(u.nama || ''); setEmail(u.email || ''); setPassword(''); setAllowed(u.allowed_menus || []); setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function hapus(id) {
    if (!confirm('Hapus user ini?')) return
    await supabase.from('app_users').delete().eq('id', id)
    load()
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
              <input type="checkbox" checked={allowed.includes(m.id)} onChange={() => toggleMenu(m.id)} /> {m.label}
            </label>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold' }}>Simpan</button>
          <button type="button" onClick={resetForm} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold' }}>Batal</button>
        </div>
      </form>
      )}

      <b>Daftar User</b>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
        {users.map(u => (
          <div key={u.id} style={{ background: '#fff', padding: 12, borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <b>{u.nama}</b> <span style={{ fontSize: 12, color: '#888' }}>{u.email}</span><br />
              <span style={{ fontSize: 12, color: '#1d4ed8' }}>Akses: {(u.allowed_menus || []).join(', ') || '-'}</span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button onClick={() => mulaiEdit(u)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#eef' }}>Edit</button>
              <button onClick={() => hapus(u.id)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#fee' }}>Hapus</button>
            </div>
          </div>
        ))}
        {users.length === 0 && <div style={{ fontSize: 13, color: '#888' }}>Belum ada user.</div>}
      </div>
    </div>
  )
}
