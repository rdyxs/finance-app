"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Kategori({ user, tokoId, toko }) {
  const [list, setList] = useState([])
  const [nama, setNama] = useState('')
  const [editId, setEditId] = useState(null)
  const [loading, setLoading] = useState(true)

  // tokoId di app kita string, di DB bigint -> ubah ke angka
  const tokoIdNum = tokoId ? Number(tokoId) : null

  async function load() {
    if (!tokoIdNum) { setList([]); setLoading(false); return }
    setLoading(true)
    const { data, error } = await supabase.from('kategoris').select('*').eq('toko_id', tokoIdNum).order('created_at', { ascending: false })
    if (error) {
      console.log(error)
      setList([])
    } else {
      setList(data || [])
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [tokoId])

  async function simpan() {
    if (!nama.trim()) return alert('Nama kategori belum diisi')
    if (!tokoIdNum) return alert('Pilih toko dulu')
    if (editId) {
      const { error } = await supabase.from('kategoris').update({ nama: nama.trim() }).eq('id', editId).eq('toko_id', tokoIdNum)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('kategoris').insert([{ nama: nama.trim(), toko_id: tokoIdNum }])
      if (error) return alert(error.message)
    }
    setNama(''); setEditId(null); load()
  }

  async function hapus(id) {
    if (!confirm('Yakin hapus kategori ini?')) return
    const { error } = await supabase.from('kategoris').delete().eq('id', id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    load()
  }

  function mulaiEdit(x) { setEditId(x.id); setNama(x.nama) }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>📂 Kategori</b>
        <button onClick={() => { setEditId(null); setNama(''); document.getElementById('input-kategori')?.focus() }} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>+ Tambah Kategori</button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <input id="input-kategori" value={nama} onChange={e => setNama(e.target.value)} placeholder="Nama kategori baru..." style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }} onKeyDown={e => { if (e.key === 'Enter') simpan() }} />
        <button onClick={simpan} style={{ padding: '10px 16px', borderRadius: 8, border: 'none', background: editId ? '#f59e0b' : '#2563eb', color: '#fff', fontWeight: 'bold' }}>{editId ? 'Update' : 'Simpan'}</button>
        {editId && <button onClick={() => { setEditId(null); setNama('') }} style={{ padding: '10px 12px', borderRadius: 8, border: 'none', background: '#e5e7eb' }}>Batal</button>}
      </div>

      <b>Daftar Kategori {toko ? `- ${toko.nama || toko.nama_toko || toko.name}` : ''}</b>
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {loading && <div style={{ textAlign: 'center', color: '#888' }}>Loading...</div>}
        {!loading && list.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada kategori untuk toko ini. Tambah di atas.</div>}
        {list.map(x => (
          <div key={x.id} style={{ background: '#fff', padding: '10px 12px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <b style={{ fontSize: 14 }}>{x.nama}</b>
              <div style={{ fontSize: 11, color: '#888' }}>{x.created_at ? new Date(x.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => mulaiEdit(x)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#eef2ff', cursor: 'pointer' }}>Edit</button>
              <button onClick={() => hapus(x.id)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', cursor: 'pointer' }}>Hapus</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
