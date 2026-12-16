"use client"
import { useState, useEffect } from 'react'
import { supabase, formatJam } from '../supabase'

export default function KelolaToko() {
  const [list, setList] = useState([])
  const [nama, setNama] = useState('')
  const [editId, setEditId] = useState(null)

  async function load() {
    const { data } = await supabase.from('tokos').select('*').order('id')
    setList(data || [])
  }
  useEffect(() => { load() }, [])

  async function handleSimpan() {
    if (!nama) return alert('Isi nama toko')
    if (editId) await supabase.from('tokos').update({ nama }).eq('id', editId)
    else await supabase.from('tokos').insert({ nama })
    setNama(''); setEditId(null); load()
  }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto', width: '100%' }}>
      <h2>{editId ? 'Edit Toko' : 'Tambah Toko'}</h2>
      <div style={{ display: 'flex', gap: 8 }}>
        <input value={nama} onChange={e => setNama(e.target.value)} placeholder="Nama toko"
          style={{ flex: 1, padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <button onClick={handleSimpan} style={{ padding: '12px 16px', borderRadius: 8, background: '#111', color: '#fff', border: 'none' }}>{editId ? 'Update' : 'Simpan'}</button>
      </div>
      {editId && <button onClick={() => { setEditId(null); setNama('') }} style={{ marginTop: 8, padding: 10, borderRadius: 8, background: '#e5e7eb', border: 'none', width: '100%' }}>Batal</button>}

      <h3 style={{ marginTop: 24 }}>Daftar Toko</h3>
      {list.map(t => (
        <div key={t.id} style={{ padding: 12, border: '1px solid #eee', borderRadius: 10, marginBottom: 8, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div><b>{t.nama}</b><div style={{ fontSize: 12, color: '#666' }}>{formatJam(t.updated_at)}</div></div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={() => { setEditId(t.id); setNama(t.nama) }} style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #ddd', background: '#fff' }}>Edit</button>
            <button onClick={async () => { if (confirm('Hapus toko ini?')) { await supabase.from('tokos').delete().eq('id', t.id); load() } }} style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #ddd', background: '#fee' }}>Hapus</button>
          </div>
        </div>
      ))}
    </div>
  )
}
