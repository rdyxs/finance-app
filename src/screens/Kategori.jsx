"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Kategori(props) {
  const { onMenu } = props || {}
  const [kategoris, setKategoris] = useState([])
  const [nama, setNama] = useState('')
  const [editId, setEditId] = useState(null)
  const [showForm, setShowForm] = useState(false)

  async function load() {
    const { data } = await supabase.from('kategoris').select('*').order('created_at', { ascending: false })
    if (data) setKategoris(data)
  }
  useEffect(() => { load() }, [])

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
    if (!nama.trim()) { alert('Nama kategori wajib'); return }
    if (editId) {
      const { error } = await supabase.from('kategoris').update({ nama: nama.trim() }).eq('id', editId)
      if (error) { alert(error.message); return }
      alert('Kategori berhasil di-edit')
    } else {
      const { error } = await supabase.from('kategoris').insert([{ nama: nama.trim(), tipe: 'umum' }])
      if (error) {
        const { error: error2 } = await supabase.from('kategoris').insert([{ nama: nama.trim() }])
        if (error2) { alert(error2.message); return }
      }
      alert('Kategori berhasil ditambah')
    }
    resetForm(); load()
  }

  function mulaiEdit(k) {
    setEditId(k.id); setNama(k.nama); setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function hapus(id) {
    if (!confirm('Hapus kategori ini?')) return
    await supabase.from('kategoris').delete().eq('id', id)
    load()
  }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <h3 style={{ margin: 0, color: '#1d4ed8', fontWeight: '800' }}>📂 Kategori</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => { if (onMenu) onMenu('akun') }} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold' }}>💳 Akun</button>
          {!showForm && <button onClick={bukaTambah} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold' }}>+ Tambah Kategori</button>}
        </div>
      </div>

      {showForm && (
      <form onSubmit={simpan} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
        <b>{editId ? 'Edit Kategori' : 'Tambah Kategori'}</b>
        <input placeholder="Nama kategori, misal: Gaji, Belanja" value={nama} onChange={e => setNama(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold' }}>Simpan</button>
          <button type="button" onClick={resetForm} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold' }}>Batal</button>
        </div>
      </form>
      )}

      <b>Daftar Kategori</b>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
        {kategoris.map(k => (
          <div key={k.id} style={{ background: '#fff', padding: 12, borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <b>{k.nama}</b><br />
              <span style={{ fontSize: 12, color: '#888' }}>{k.created_at ? new Date(k.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button onClick={() => mulaiEdit(k)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#eef' }}>Edit</button>
              <button onClick={() => hapus(k.id)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#fee' }}>Hapus</button>
            </div>
          </div>
        ))}
        {kategoris.length === 0 && <div style={{ fontSize: 13, color: '#888' }}>Belum ada kategori.</div>}
      </div>
    </div>
  )
}
