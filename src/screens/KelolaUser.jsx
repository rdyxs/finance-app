"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function KelolaUser(props) {
  const { currentUser, onMenu } = props
  const [users, setUsers] = useState([])
  const [tokos, setTokos] = useState([])
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [tokoIds, setTokoIds] = useState([])
  const [editId, setEditId] = useState(null)
  const [editRole, setEditRole] = useState('kasir')
  const [showForm, setShowForm] = useState(false)
  const [menus, setMenus] = useState(['dashboard','transaksi','memo'])
  const [canAdd, setCanAdd] = useState(false)
  const [canEdit, setCanEdit] = useState(false)
  const [canDelete, setCanDelete] = useState(false)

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

  function toggleToko(id) {
    const sid = String(id)
    const cur = tokoIds.map(x => String(x))
    if (cur.includes(sid)) setTokoIds(cur.filter(t => t !== sid))
    else setTokoIds([...cur, sid])
  }

  function getUserTokos(u) {
    if (u.allowed_tokos && u.allowed_tokos.length > 0) return u.allowed_tokos.map(x => String(x))
    if (u.toko_id) return [String(u.toko_id)]
    return []
  }

  function getTokoNames(u) {
    const ids = getUserTokos(u)
    if (ids.length === 0) return '-'
    return ids.map(id => tokos.find(t => String(t.id) === String(id))?.nama || '?').join(', ')
  }

  function resetForm() {
    setNama(''); setEmail(''); setPassword(''); setTokoIds([]); setEditId(null); setEditRole('kasir')
    setMenus(['dashboard','transaksi','memo']); setCanAdd(false); setCanEdit(false); setCanDelete(false)
    setShowForm(false)
  }

  function bukaTambah() {
    resetForm()
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function simpan(e) {
    e.preventDefault()
    if (editId && !allowEdit) { alert('Kamu nggak punya hak Edit User'); return }
    if (!editId && !allowAdd) { alert('Kamu nggak punya hak Tambah User'); return }
    if (!nama.trim() || (!editId && !password.trim())) { alert('Nama & Password wajib'); return }
    let finalEmail = email.trim().toLowerCase()
    if (!finalEmail) finalEmail = nama.trim().toLowerCase().replace(/\s+/g, '') + '@local'
    const payload = { nama: nama.trim(), email: finalEmail, toko_id: tokoIds[0] || null, allowed_tokos: tokoIds, allowed_menus: menus, can_add_user: canAdd, can_edit_user: canEdit, can_delete_user: canDelete }
    if (!editId) payload.role = 'kasir'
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
    setEditId(u.id); setEditRole(u.role || 'kasir'); setNama(u.nama); setEmail(u.email || ''); setPassword(''); setTokoIds(getUserTokos(u))
    setMenus(u.allowed_menus || ['dashboard','transaksi','memo'])
    setCanAdd(!!u.can_add_user); setCanEdit(!!u.can_edit_user); setCanDelete(!!u.can_delete_user)
    setShowForm(true)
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <h3 style={{ margin: 0, color: '#1d4ed8', fontWeight: '800' }}>👥 Kelola User</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => { if (onMenu) onMenu('toko') }} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold' }}>🏪 Kelola Toko</button>
          {allowAdd && !showForm && <button onClick={bukaTambah} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold' }}>+ Tambah User</button>}
        </div>
      </div>

      {!allowAdd && !allowEdit && <div style={{ background: '#fef3c7', padding: 10, borderRadius: 8, fontSize: 13, marginBottom: 12 }}>👀 Kamu hanya bisa melihat daftar user.</div>}

      {showForm && (allowAdd || (allowEdit && editId)) && (
      <form onSubmit={simpan} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
        <b>{editId ? 'Edit User' : 'Tambah User'}</b>
        <input placeholder="Nama *" value={nama} onChange={e => setNama(e.target.value)} style={input} />
        <input placeholder="Email (opsional)" value={email} onChange={e => setEmail(e.target.value)} style={input} />
        <input placeholder={editId ? "Password baru (kosongin kalau nggak ganti)" : "Password *"} type="password" value={password} onChange={e => setPassword(e.target.value)} style={input} />

        <div style={{ background: '#f9fafb', padding: 12, borderRadius: 8 }}>
          <b>Akses Toko:</b>
          {tokos.length === 0 && <div style={{ fontSize: 13, color: '#888' }}>Belum ada toko.</div>}
          {tokos.map(t => (
            <label key={t.id} style={check}><input type="checkbox" checked={tokoIds.map(x => String(x)).includes(String(t.id))} onChange={() => toggleToko(t.id)} /> {t.nama}</label>
          ))}
        </div>

        <div style={{ background: '#f9fafb', padding: 12, borderRadius: 8 }}>
          <b>Akses User:</b>
          <label style={check}><input type="checkbox" checked={menus.includes('dashboard')} onChange={() => toggleMenu('dashboard')} /> Dashboard</label>
          <label style={check}><input type="checkbox" checked={menus.includes('transaksi')} onChange={() => toggleMenu('transaksi')} /> Transaksi</label>
          <label style={check}><input type="checkbox" checked={menus.includes('memo')} onChange={() => toggleMenu('memo')} /> Memo</label>
          <label style={check}><input type="checkbox" checked={menus.includes('akun')} onChange={() => toggleMenu('akun')} /> Akun</label>
          <label style={check}><input type="checkbox" checked={menus.includes('kategori')} onChange={() => toggleMenu('kategori')} /> Kategori</label>
          <label style={check}><input type="checkbox" checked={menus.includes('toko')} onChange={() => toggleMenu('toko')} /> Kelola Toko</label>
          <label style={check}><input type="checkbox" checked={menus.includes('user')} onChange={() => toggleMenu('user')} /> Kelola User</label>
          <div style={{ borderTop: '1px solid #e5e7eb', margin: '8px 0' }} />
          <label style={check}><input type="checkbox" checked={canAdd} onChange={e => setCanAdd(e.target.checked)} /> Tambah User</label>
          <label style={check}><input type="checkbox" checked={canEdit} onChange={e => setCanEdit(e.target.checked)} /> Edit User</label>
          <label style={check}><input type="checkbox" checked={canDelete} onChange={e => setCanDelete(e.target.checked)} /> Hapus User</label>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold' }}>Simpan</button>
          <button type="button" onClick={resetForm} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold' }}>Batal</button>
        </div>
      </form>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {users.map(u => (
          <div key={u.id} style={{ background: '#fff', padding: 12, borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <b>{u.nama}</b> - {u.email}<br />
              <span style={{ fontSize: 12, color: '#1d4ed8', fontWeight: 'bold' }}>Toko: {getTokoNames(u)}</span><br />
              <span style={{ fontSize: 12, color: '#888' }}>Akses: {(u.allowed_menus || []).join(', ')}</span>
            </div>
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
