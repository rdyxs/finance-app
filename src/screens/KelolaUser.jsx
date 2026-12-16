"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function KelolaUser() {
  const [users, setUsers] = useState([])
  const [tokos, setTokos] = useState([])
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('kasir')
  const [tokoId, setTokoId] = useState('')
  const [editId, setEditId] = useState(null)

  async function load() {
    const { data: u } = await supabase.from('app_users').select('*').order('created_at', { ascending: false })
    if (u) setUsers(u)
    const { data: t } = await supabase.from('tokos').select('*').order('nama')
    if (t) setTokos(t)
  }
  useEffect(() => { load() }, [])

  function resetForm() {
    setNama(''); setEmail(''); setPassword(''); setRole('kasir'); setTokoId(''); setEditId(null)
  }

  async function simpan(e) {
    e.preventDefault()
    if (!nama.trim() || (!editId && !password.trim())) { alert('Nama & Password wajib diisi'); return }
    let finalEmail = email.trim().toLowerCase()
    if (!finalEmail) finalEmail = nama.trim().toLowerCase().replace(/\s+/g, '') + '@local'
    if (editId) {
      const update: any = { nama: nama.trim(), email: finalEmail, role, toko_id: tokoId || null }
      if (password.trim()) update.password = password.trim()
      const { error } = await supabase.from('app_users').update(update).eq('id', editId)
      if (error) { alert(error.message); return }
      alert('User berhasil di-edit')
    } else {
      const { error } = await supabase.from('app_users').insert([{ nama: nama.trim(), email: finalEmail, password: password.trim(), role, toko_id: tokoId || null }])
      if (error) { alert(error.message); return }
      alert('User berhasil ditambah. Login bisa pakai Nama: ' + nama.trim())
    }
    resetForm(); load()
  }

  function mulaiEdit(u: any) {
    setEditId(u.id); setNama(u.nama); setEmail(u.email || ''); setPassword(''); setRole(u.role); setTokoId(u.toko_id || '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function hapus(id: string) {
    if (!confirm('Hapus user ini?')) return
    await supabase.from('app_users').delete().eq('id', id)
    load()
  }

  const input = { padding: 12, borderRadius: 8, border: '1px solid #ddd' }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto' }}>
      <h3>👥 Kelola User</h3>
      <form onSubmit={simpan} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
        <b>{editId ? 'Edit User' : 'Tambah User'}</b>
        <input placeholder="Nama *" value={nama} onChange={e => setNama(e.target.value)} style={input} />
        <input placeholder="Email (opsional)" value={email} onChange={e => setEmail(e.target.value)} style={input} />
        <input placeholder={editId ? "Password baru (kosongin kalau nggak ganti)" : "Password *"} type="password" value={password} onChange={e => setPassword(e.target.value)} style={input} />
        <select value={role} onChange={e => setRole(e.target.value)} style={input}>
          <option value="kasir">Kasir</option>
          <option value="admin">Admin</option>
        </select>
        <select value={tokoId} onChange={e => setTokoId(e.target.value)} style={input}>
          <option value="">Pilih Toko</option>
          {tokos.map(t => <option key={t.id} value={t.id}>{t.nama}</option>)}
        </select>
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#111', color: '#fff', fontWeight: 'bold' }}>{editId ? 'Simpan Edit' : 'Tambah'}</button>
          {editId && <button type="button" onClick={resetForm} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>Batal</button>}
        </div>
      </form>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {users.map(u => (
          <div key={u.id} style={{ background: '#fff', padding: 12, borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div><b>{u.nama}</b> - {u.email}<br/><span style={{ fontSize: 12, color: '#888' }}>{u.role}</span></div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => mulaiEdit(u)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#eef' }}>Edit</button>
              <button onClick={() => hapus(u.id)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#fee' }}>Hapus</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
