"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

const ALL_MENUS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'transaksi', label: 'Transaksi' },
  { id: 'memo', label: 'Memo' },
  { id: 'akun', label: 'Akun' },
  { id: 'kategori', label: 'Kategori' },
  { id: 'toko', label: 'Kelola Toko' },
  { id: 'user', label: 'Kelola User' },
]

export default function KelolaUser({ currentUser }) {
  const [users, setUsers] = useState([])
  const [tokos, setTokos] = useState([])
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('kasir')
  const [tokoId, setTokoId] = useState('')
  const [editId, setEditId] = useState(null)
  const [menus, setMenus] = useState(['dashboard','transaksi','memo'])
  const [canAdd, setCanAdd] = useState(false)
  const [canEdit, setCanEdit] = useState(false)
  const [canDelete, setCanDelete] = useState(false)

  // Hak user yang lagi login
  const isBoss = currentUser?.role === 'owner' || currentUser?.role === 'admin'
  const allowAdd = isBoss || !!currentUser?.can_add_user
  const allowEdit = isBoss || !!currentUser?.can_edit_user
  const allowDelete = isBoss || !!currentUser?.can_delete_user

  async function load() {
    const { data: u } = await supabase.from('app_users').select('*').order('created_at', { ascending: false })
    if (u) setUsers(u)
    const { data: t } = await supabase.from('tokos').select('*').order('nama')
    if (t) setTokos(t)
  }
  useEffect(() => { load() }, [])

  function toggleMenu(id) {
    if (menus.includes(id)) setMenus(menus.filter(m => m !== id))
    else setMenus([...menus, id])
  }

  function resetForm() {
    setNama(''); setEmail(''); setPassword(''); setRole('kasir'); setTokoId(''); setEditId(null)
    setMenus(['dashboard','transaksi','memo']); setCanAdd(false); setCanEdit(false); setCanDelete(false)
  }

  async function simpan(e) {
    e.preventDefault()
    // Cek hak lagi di depan, biar nggak bisa di-bypass
    if (editId && !allowEdit) { alert('Kamu nggak punya hak Edit User'); return }
    if (!editId && !allowAdd) { alert('Kamu nggak punya hak Tambah User'); return }
    if (!nama.trim() || (!editId && !password.trim())) { alert('Nama & Password wajib'); return }
    let finalEmail = email.trim().toLowerCase()
    if (!finalEmail) finalEmail = nama.trim().toLowerCase().replace(/\s+/g, '') + '@local'
    const payload = { nama: nama.trim(), email: finalEmail, role, toko_id: tokoId || null, allowed_menus: menus, can_add_user: canAdd, can_edit_user: canEdit, can_delete_user: canDelete }
    if (editId) {
      if (password.trim()) payload.password = password.trim()
      const { error } = await supabase.from('app_users').update(payload).eq('id', editId)
      if (error) { alert(error.message); return }
      alert('User berhasil di-edit')
    } else {
      payload.password = password.trim()
      const { error } = await supabase.from('app_users').insert([payload])
      if (error) { alert(error.message); return }
      alert('User berhasil ditambah')
    }
    resetForm(); load()
  }

  function mulaiEdit(u) {
    if (!allowEdit) { alert('Kamu nggak punya hak Edit User'); return }
    setEditId(u.id); setNama(u.nama); setEmail(u.email || ''); setPassword(''); setRole(u.role); setTokoId(u.toko_id || '')
    setMenus(u.allowed_menus || ['dashboard','transaksi','memo'])
    setCanAdd(!!u.can_add_user); setCanEdit(!!u.can_edit_user); setCanDelete(!!u.can_delete_user)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function hapus(id) {
    if (!allowDelete) { alert('Kamu nggak punya hak Hapus User'); return }
    if (!confirm('Hapus user ini?')) return
    await supabase.from('app_users').delete().eq('id', id)
    load()
  }

  const input = { padding: 12, borderRadius: 8, border: '1px solid #ddd' }
  const check = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, padding: '6px 0' }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto' }}>
      <h3>👥 Kelola User</h3>
      {!allowAdd && !allowEdit && <div style={{ background: '#fef3c7', padding: 10, borderRadius: 8, fontSize: 13, marginBottom: 12 }}>👀 Kamu hanya bisa melihat daftar user. Hak Tambah / Edit / Hapus tidak diaktifkan.</div>}

      {(allowAdd || (allowEdit && editId)) && (
      <form onSubmit={simpan} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
        <b>{editId ? 'Edit User' : 'Tambah User'}</b>
        <input placeholder="Nama *" value={nama} onChange={e => setNama(e.target.value)} style={input} />
        <input placeholder="Email (opsional)" value={email} onChange={e => setEmail(e.target.value)} style={input} />
        <input placeholder={editId ? "Password baru (kosongin kalau nggak ganti)" : "Password *"} type="password" value={password} onChange={e => setPassword(e.target.value)} style={input} />
        <select value={role} onChange={e => setRole(e.target.value)} style={input}>
          <option value="kasir">Kasir</option>
          <option value="admin">Admin</option>
          <option value="manager">Manager</option>
          <option value="owner">Owner</option>
        </select>
        <select value={tokoId} onChange={e => setTokoId(e.target.value)} style={input}>
          <option value="">Pilih Toko</option>
          {tokos.map(t => <option key={t.id} value={t.id}>{t.nama}</option>)}
        </select>
        <div style={{ background: '#f9fafb', padding: 12, borderRadius: 8 }}>
          <b>Menu yang boleh dibuka:</b>
          {ALL_MENUS.map(m => (
            <label key={m.id} style={check}>
              <input type="checkbox" checked={menus.includes(m.id)} onChange={() => toggleMenu(m.id)} /> {m.label}
            </label>
          ))}
        </div>
        <div style={{ background: '#f9fafb', padding: 12, borderRadius: 8 }}>
          <b>Hak di Kelola User:</b>
          <label style={check}><input type="checkbox" checked={canAdd} onChange={e => setCanAdd(e.target.checked)} /> Boleh Tambah User</label>
          <label style={check}><input type="checkbox" checked={canEdit} onChange={e => setCanEdit(e.target.checked)} /> Boleh Edit User</label>
          <label style={check}><input type="checkbox" checked={canDelete} onChange={e => setCanDelete(e.target.checked)} /> Boleh Hapus User</label>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#111', color: '#fff', fontWeight: 'bold' }}>{editId ? 'Simpan Edit' : 'Tambah'}</button>
          {editId && <button type="button" onClick={resetForm} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>Batal</button>}
        </div>
      </form>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {users.map(u => (
          <div key={u.id} style={{ background: '#fff', padding: 12, borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div><b>{u.nama}</b> - {u.email}<br/><span style={{ fontSize: 12, color: '#888' }}>{u.role} • Menu: {(u.allowed_menus || []).join(', ')}</span></div>
            <div style={{ display: 'flex', gap: 6 }}>
              {allowEdit && <button onClick={() => mulaiEdit(u)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#eef' }}>Edit</button>}
              {allowDelete && <button onClick={() => hapus(u.id)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#fee' }}>Hapus</button>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
