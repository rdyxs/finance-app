"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Kategori({ user, tokoId, toko }) {
  const [list, setList] = useState([])
  const [nama, setNama] = useState('')
  const [editId, setEditId] = useState(null)
  const [loading, setLoading] = useState(true)

  const tokoIdNum = tokoId ? Number(tokoId) : null

  async function load() {
    if (!tokoIdNum) { setList([]); setLoading(false); return }
    setLoading(true)
    const { data, error } = await supabase.from('kategoris').select('*').eq('toko_id', tokoIdNum).order('created_at', { ascending: false })
    if (error) { console.log(error); setList([]) } else { setList(data || []) }
    setLoading(false)
  }

  useEffect(() => { load() }, [tokoId])

  function batal() { setEditId(null); setNama('') }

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
    batal(); load()
  }

  async function hapus(id) {
    if (!confirm('Yakin hapus kategori ini?')) return
    const { error } = await supabase.from('kategoris').delete().eq('id', id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    load()
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      {/* JUDUL - SAMA KAYAK KELOLA TOKO */}
      <b style={{ color: '#2563eb', fontSize: 16 }}>📂 Kategori</b>

      {/* FORM TAMBAH - SELALU MUNCUL DI ATAS, SAMA KAYAK KELOLA TOKO */}
      <div style={{ background: '#fff', padding: 16, borderRadius: 10, margin: '12px 0 20px', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
        <b style={{ fontSize: 14 }}>{editId ? 'Edit Kategori' : 'Tambah Kategori'}</b>
        <input value={nama} onChange={e => setNama(e.target.value)} placeholder="Nama kategori, misal: Gas" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '10px 0', boxSizing: 'border-box', fontSize: 14 }} onKeyDown={e => { if (e.key === 'Enter') simpan() }} />
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={simpan} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
          <button onClick={batal} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
        </div>
      </div>

      {/* DAFTAR - SAMA KAYAK DAFTAR TOKO */}
      <b style={{ fontSize: 14 }}>Daftar Kategori {toko ? `- ${toko.nama || toko.nama_toko || toko.name}` : ''}</b>
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {loading && <div style={{ textAlign: 'center', color: '#888' }}>Loading...</div>}
        {!loading && list.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada kategori untuk toko ini.</div>}
        {list.map(x => (
          <div key={x.id} style={{ background: '#fff', padding: '12px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <b style={{ fontSize: 14 }}>{x.nama}</b>
              <div style={{ fontSize: 11, color: '#888' }}>{x.created_at ? new Date(x.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => { setEditId(x.id); setNama(x.nama) }} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#eef2ff', cursor: 'pointer' }}>Edit</button>
              <button onClick={() => hapus(x.id)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', cursor: 'pointer' }}>Hapus</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
