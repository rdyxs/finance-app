"use client"
import { useState, useEffect } from 'react'
import { supabase, formatJam } from '../supabase'

export default function Kategori() {
  const [list, setList] = useState([])
  const [nama, setNama] = useState('')
  const [jenis, setJenis] = useState('masuk')
  const [editId, setEditId] = useState(null)

  async function load() {
    const { data } = await supabase.from('kategoris').select('*').order('id')
    setList(data || [])
  }
  useEffect(() => { load() }, [])

  async function handleSimpan() {
    if (!nama) return alert('Isi nama kategori')
    if (editId) {
      await supabase.from('kategoris').update({ nama, jenis }).eq('id', editId)
    } else {
      await supabase.from('kategoris').insert({ nama, jenis })
    }
    setNama(''); setEditId(null); load()
  }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto', width: '100%' }}>
      <h2>{editId ? 'Edit Kategori' : 'Tambah Kategori'}</h2>
      <input value={nama} onChange={e => setNama(e.target.value)} placeholder="Nama kategori, misal: Gaji, Belanja"
        style={{ width: '100%', padding: 12, marginBottom: 10, borderRadius: 8, border: '1px solid #ddd' }} />
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        {['masuk','keluar'].map(j => (
          <button key={j} onClick={() => setJenis(j)}
            style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: jenis===j ? '#111' : '#e5e7eb', color: jenis===j ? '#fff' : '#111', textTransform: 'capitalize' }}>{j}</button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={handleSimpan} style={{ flex: 1, padding: 12, borderRadius: 8, background: '#111', color: '#fff', border: 'none' }}>{editId ? 'Update' : 'Simpan'}</button>
        {editId && <button onClick={() => { setEditId(null); setNama('') }} style={{ flex: 1, padding: 12, borderRadius: 8, background: '#e5e7eb', border: 'none' }}>Batal</button>}
      </div>

      <h3 style={{ marginTop: 24 }}>Daftar Kategori</h3>
      {list.map(k => (
        <div key={k.id} style={{ padding: 12, border: '1px solid #eee', borderRadius: 10, marginBottom: 8, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div><b>{k.nama}</b> <span style={{ fontSize: 12, background: '#f3f4f6', padding: '2px 8px', borderRadius: 20 }}>{k.jenis}</span>
          <div style={{ fontSize: 12, color: '#666' }}>{formatJam(k.updated_at)}</div></div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={() => { setEditId(k.id); setNama(k.nama); setJenis(k.jenis) }} style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #ddd', background: '#fff' }}>Edit</button>
            <button onClick={async () => { if (confirm('Hapus?')) { await supabase.from('kategoris').delete().eq('id', k.id); load() } }} style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #ddd', background: '#fee' }}>Hapus</button>
          </div>
        </div>
      ))}
    </div>
  )
}
