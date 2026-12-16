"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function KelolaToko(props) {
  const { currentUser, onMenu } = props
  const [tokos, setTokos] = useState([])
  const [users, setUsers] = useState([])
  const [nama, setNama] = useState('')
  const [editId, setEditId] = useState(null)
  const [showForm, setShowForm] = useState(false)

  async function load() {
    const { data: t } = await supabase.from('tokos').select('*').order('created_at', { ascending: false })
    if (t) setTokos(t)
    const { data: u } = await supabase.from('app_users').select('*').order('nama')
    if (u) setUsers(u)
  }
  useEffect(() => { load() }, [])

  function getUsersForToko(tokoId) {
    return users.filter(u => {
      const ids = u.allowed_tokos && u.allowed_tokos.length > 0 ? u.allowed_tokos.map(x => String(x)) : (u.toko_id ? [String(u.toko_id)] : [])
      return ids.includes(String(tokoId))
    })
  }

  function resetForm() {
    setNama(''); setEditId(null); setShowForm(false)
  }

  function bukaTambah() {
    resetForm()
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function simpan(e) {
    e.preventDefault()
    if (!nama.trim()) { alert('Nama toko wajib'); return }
    if (editId) {
      const { error } = await supabase.from('tokos').update({ nama: nama.trim() }).eq('id', editId)
      if (error) { alert(error.message); return }
      alert('Toko berhasil di-edit')
    } else {
      const { error } = await supabase.from('tokos').insert([{ nama: nama.trim() }])
      if (error) { alert(error.message); return }
      alert('Toko berhasil ditambah')
    }
    resetForm(); load()
  }

  function mulaiEdit(t) {
    setEditId(t.id); setNama(t.nama); setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function hapus(id) {
    if (!confirm('Hapus toko ini?')) return
    await supabase.from('tokos').delete().eq('id', id)
    load()
  }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <h3 style={{ margin: 0, color: '#1d4ed8', fontWeight: '800' }}>🏪 Kelola Toko</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => { if (onMenu) onMenu('user') }} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold' }}>👥 Kelola User</button>
          {!showForm && <button onClick={bukaTambah} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold' }}>+ Tambah Toko</button>}
        </div>
      </div>

      {showForm && (
      <form onSubmit={simpan} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
        <b>{editId ? 'Edit Toko' : 'Tambah Toko'}</b>
        <input placeholder="Nama toko" value={nama} onChange={e => setNama(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold' }}>Simpan</button>
          <button type="button" onClick={resetForm} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold' }}>Batal</button>
        </div>
      </form>
      )}

      <b>Daftar Toko</b>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
        {tokos.map(t => {
          const tokoUsers = getUsersForToko(t.id)
          return (
          <div key={t.id} style={{ background: '#fff', padding: 12, borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <div>
              <b>{t.nama}</b><br />
              <span style={{ fontSize: 12, color: '#888' }}>{t.created_at ? new Date(t.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</span><br />
              <span style={{ fontSize: 12, color: '#1d4ed8', fontWeight: 'bold' }}>User: {tokoUsers.length > 0 ? tokoUsers.map(u => u.nama).join(', ') : '-'}</span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button onClick={() => mulaiEdit(t)} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>Edit</button>
              <button onClick={() => hapus(t.id)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#fee' }}>Hapus</button>
            </div>
          </div>
          )
        })}
        {tokos.length === 0 && <div style={{ fontSize: 13, color: '#888' }}>Belum ada toko.</div>}
      </div>
    </div>
  )
}
