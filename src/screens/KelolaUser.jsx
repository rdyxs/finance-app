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

  async function load() {
    const { data: u } = await supabase.from('app_users').select('*').order('created_at', { ascending: false })
    if (u) setUsers(u)
    const { data: t } = await supabase.from('tokos').select('*').order('nama')
    if (t) setTokos(t)
  }
  useEffect(() => { load() }, [])

  async function tambahUser(e) {
    e.preventDefault()
    if (!nama.trim() || !password.trim()) {
      alert('Nama & Password wajib diisi')
      return
    }
    // Kalau Email kosong, buatin otomatis dari Nama biar tetep unik
    let finalEmail = email.trim().toLowerCase()
    if (!finalEmail) {
      finalEmail = nama.trim().toLowerCase().replace(/\s+/g, '') + '@local'
    }
    const { error } = await supabase.from('app_users').insert([{
      nama: nama.trim(),
      email: finalEmail,
      password: password.trim(),
      role,
      toko_id: tokoId || null
    }])
    if (error) { alert(error.message); return }
    setNama(''); setEmail(''); setPassword(''); setTokoId(''); setRole('kasir')
    load()
    alert('User berhasil ditambah. Login bisa pakai Nama: ' + nama.trim())
  }

  async function hapus(id) {
    if (!confirm('Hapus user ini?')) return
    await supabase.from('app_users').delete().eq('id', id)
    load()
  }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto' }}>
      <h3>👥 Kelola User</h3>
      <form onSubmit={tambahUser} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
        <b>Tambah User</b>
        <input placeholder="Nama *" value={nama} onChange={e => setNama(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <input placeholder="Email (opsional)" value={email} onChange={e => setEmail(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <input placeholder="Password *" type="password" value={password} onChange={e => setPassword(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <select value={role} onChange={e => setRole(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }}>
          <option value="kasir">Kasir</option>
          <option value="admin">Admin</option>
        </select>
        <select value={tokoId} onChange={e => setTokoId(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }}>
          <option value="">Pilih Toko</option>
          {tokos.map(t => <option key={t.id} value={t.id}>{t.nama}</option>)}
        </select>
        <button style={{ padding: 12, borderRadius: 8, border: 'none', background: '#111', color: '#fff', fontWeight: 'bold' }}>Tambah</button>
        <div style={{ fontSize: 12, color: '#888' }}>* Wajib. Kalau Email kosong, kasir bisa login pakai Nama aja.</div>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {users.map(u => (
          <div key={u.id} style={{ background: '#fff', padding: 12, borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <b>{u.nama}</b> - {u.email}<br/>
              <span style={{ fontSize: 12, color: '#888' }}>{u.role} • Login bisa pakai Nama: {u.nama}</span>
            </div>
            <button onClick={() => hapus(u.id)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#fee' }}>Hapus</button>
          </div>
        ))}
      </div>
    </div>
  )
}
