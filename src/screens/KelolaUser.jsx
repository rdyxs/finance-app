"use client"
import { useState, useEffect } from 'react'
import { supabase, formatJam } from '../supabase'

export default function KelolaUser() {
  const [list, setList] = useState([])
  const [tokos, setTokos] = useState([])
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('kasir')
  const [tokoId, setTokoId] = useState('')
  const [editId, setEditId] = useState(null)

  async function load() {
    const { data } = await supabase.from('app_users').select('*').order('id')
    setList(data || [])
    const { data: t } = await supabase.from('tokos').select('*').order('id')
    setTokos(t || [])
  }
  useEffect(() => { load() }, [])

  async function handleSimpan() {
    if (!nama || !email || (!editId && !password)) return alert('Lengkapi nama, email & password')
    const payload = { nama, email, role, toko_id: tokoId ? Number(tokoId) : null }
    if (password) payload.password = password
    if (editId) await supabase.from('app_users').update(payload).eq('id', editId)
    else await supabase.from('app_users').insert(payload)
    setNama(''); setEmail(''); setPassword(''); setRole('kasir'); setTokoId(''); setEditId(null); load()
  }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto', width: '100%' }}>
      <h2>{editId ? 'Edit User' : 'Tambah User'}</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <input value={nama} onChange={e => setNama(e.target.value)} placeholder="Nama" style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder={editId ? 'Password baru (kosongkan kalau tidak ganti)' : 'Password'} style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <select value={role} onChange={e => setRole(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd' }}>
          <option value="kasir">Kasir</option><option value="admin">Admin</option>
        </select>
        <select value={tokoId} onChange={e => setTokoId(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd' }}>
          <option value="">Pilih Toko (opsional)</option>
          {tokos.map(t => <option key={t.id} value={t.id}>{t.nama}</option>)}
        </select>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button onClick={handleSimpan} style={{ flex: 1, padding: 12, borderRadius: 8, background: '#111', color: '#fff', border: 'none' }}>{editId ? 'Update' : 'Simpan'}</button>
        {editId && <button onClick={() => { setEditId(null); setNama(''); setEmail(''); setPassword('') }} style={{ flex: 1, padding: 12, borderRadius: 8, background: '#e5e7eb', border: 'none' }}>Batal</button>}
      </div>

      <h3 style={{ marginTop: 24 }}>Daftar User</h3>
      {list.map(u => (
        <div key={u.id} style={{ padding: 12, border: '1px solid #eee', borderRadius: 10, marginBottom: 8, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div><b>{u.nama}</b> - {u.email} <span style={{ fontSize: 12, background: '#f3f4f6', padding: '2px 8px', borderRadius: 20 }}>{u.role}</span>
          <div style={{ fontSize: 12, color: '#666' }}>{formatJam(u.updated_at)}</div></div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={() => { setEditId(u.id); setNama(u.nama); setEmail(u.email); setRole(u.role); setTokoId(u.toko_id ? String(u.toko_id) : ''); setPassword('') }} style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #ddd', background: '#fff' }}>Edit</button>
            <button onClick={async () => { if (confirm('Hapus user ini?')) { await supabase.from('app_users').delete().eq('id', u.id); load() } }} style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #ddd', background: '#fee' }}>Hapus</button>
          </div>
        </div>
      ))}
    </div>
  )
}
