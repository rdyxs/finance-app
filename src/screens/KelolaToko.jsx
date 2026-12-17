"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function KelolaToko(props) {
  const [tokos, setTokos] = useState([])
  const [users, setUsers] = useState([])
  const [nama, setNama] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [editId, setEditId] = useState(null)
  const [showForm, setShowForm] = useState(false)

  async function load() {
    let r = await supabase.from('tokos').select('*').order('created_at', { ascending: false })
    let table = 'tokos'
    if (r.error) {
      const r2 = await supabase.from('toko').select('*').order('created_at', { ascending: false })
      r = r2; table = 'toko'
    }
    if (r.data) setTokos(r.data)
    const u = await supabase.from('app_users').select('nama, allowed_tokos')
    if (u.data) setUsers(u.data)
  }
  useEffect(() => { load() }, [])

  function getTable() { return 'tokos' }

  function resetForm() {
    setNama(''); setIsActive(true); setEditId(null); setShowForm(false)
  }
  function bukaTambah() {
    resetForm()
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function simpan(e) {
    e.preventDefault()
    if (!nama.trim()) { alert('Nama toko wajib'); return }
    const payload = { nama: nama.trim(), is_active: isActive }
    // fallback kalau kolom nama di tabel Boss beda
    if (editId) {
      let { error } = await supabase.from('tokos').update(payload).eq('id', editId)
      if (error) {
        const r2 = await supabase.from('toko').update(payload).eq('id', editId)
        error = r2.error
      }
      if (error) { alert(error.message); return }
      alert('Toko berhasil di-edit')
    } else {
      let { error } = await supabase.from('tokos').insert([payload])
      if (error) {
        const r2 = await supabase.from('toko').insert([payload])
        error = r2.error
      }
      if (error) { alert(error.message); return }
      alert('Toko berhasil ditambah')
    }
    resetForm(); load()
  }

  function mulaiEdit(t) {
    setEditId(t.id); setNama(t.nama || t.nama_toko || t.name || ''); setIsActive(t.is_active !== false); setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function hapus(id) {
    if (!confirm('Hapus toko ini?')) return
    let { error } = await supabase.from('tokos').delete().eq('id', id)
    if (error) await supabase.from('toko').delete().eq('id', id)
    load()
  }

  async function toggleAktif(t) {
    const next = !(t.is_active !== false)
    let { error } = await supabase.from('tokos').update({ is_active: next }).eq('id', t.id)
    if (error) await supabase.from('toko').update({ is_active: next }).eq('id', t.id)
    load()
  }

  function userDiToko(tokoId) {
    return users.filter(u => (u.allowed_tokos || []).map(x => String(x)).includes(String(tokoId))).map(u => u.nama).join(', ')
  }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <h3 style={{ margin: 0, color: '#1d4ed8', fontWeight: '800' }}>🏪 Kelola Toko</h3>
        {!showForm && <button onClick={bukaTambah} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold' }}>+ Tambah Toko</button>}
      </div>

      {showForm && (
      <form onSubmit={simpan} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
        <b>{editId ? 'Edit Toko' : 'Tambah Toko'}</b>
        <input placeholder="Nama toko, misal: TOKO XYZ" value={nama} onChange={e => setNama(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', background: '#f3f4f6', padding: '10px', borderRadius: 8, fontWeight: 'bold' }}>
          <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} /> Toko Aktif
        </label>
        <div style={{ fontSize: 12, color: '#888' }}>Kalau tidak dicentang = Tidak Aktif, toko tidak muncul di dropdown atas.</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold' }}>Simpan</button>
          <button type="button" onClick={resetForm} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold' }}>Batal</button>
        </div>
      </form>
      )}

      <b>Daftar Toko</b>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
        {tokos.map(t => {
          const aktif = t.is_active !== false
          const namaToko = t.nama || t.nama_toko || t.name
          return (
          <div key={t.id} style={{ background: '#fff', padding: 12, borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, opacity: aktif ? 1 : 0.6 }}>
            <div>
              <b>{namaToko}</b><br />
              <span style={{ fontSize: 12, color: aktif ? '#16a34a' : '#dc2626', fontWeight: 'bold' }}>{aktif ? '● Aktif' : '○ Tidak Aktif'}</span><br />
              <span style={{ fontSize: 12, color: '#888' }}>{t.created_at ? new Date(t.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</span><br />
              <span style={{ fontSize: 12, color: '#1d4ed8' }}>User: {userDiToko(t.id) || '-'}</span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <label style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: 12, background: '#f3f4f6', padding: '6px 8px', borderRadius: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={aktif} onChange={() => toggleAktif(t)} /> Aktif
              </label>
              <button onClick={() => mulaiEdit(t)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#eef' }}>Edit</button>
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
