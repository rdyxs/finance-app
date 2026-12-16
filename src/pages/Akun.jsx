"use client"
import { useState, useEffect } from 'react'
import { supabase, formatJam } from '../supabase'

export default function Akun() {
  const [akuns, setAkuns] = useState([])
  const [nama, setNama] = useState('')
  const [saldo, setSaldo] = useState('')
  const [editId, setEditId] = useState(null)

  async function load() {
    const { data } = await supabase.from('akuns').select('*').order('id')
    setAkuns(data || [])
  }
  useEffect(() => { load() }, [])

  async function handleSimpan() {
    if (!nama) return alert('Isi nama akun')
    if (editId) {
      const { error } = await supabase.from('akuns')
        .update({ nama, saldo_awal: Number(saldo || 0) }).eq('id', editId)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('akuns')
        .insert({ nama, saldo_awal: Number(saldo || 0) })
      if (error) return alert(error.message)
    }
    setNama(''); setSaldo(''); setEditId(null); load()
  }

  function handleEdit(a) {
    setEditId(a.id); setNama(a.nama); setSaldo(String(a.saldo_awal || 0))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleHapus(id) {
    if (!confirm('Hapus akun ini?')) return
    await supabase.from('akuns').delete().eq('id', id)
    load()
  }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto', width: '100%' }}>
      <h2>{editId ? 'Edit Akun' : 'Tambah Akun'}</h2>
      <input value={nama} onChange={e => setNama(e.target.value)} placeholder="Nama akun, misal: Kas, Bank BCA"
        style={{ width: '100%', padding: 12, marginBottom: 10, borderRadius: 8, border: '1px solid #ddd' }} />
      <input type="number" value={saldo} onChange={e => setSaldo(e.target.value)} placeholder="Saldo awal"
        style={{ width: '100%', padding: 12, marginBottom: 12, borderRadius: 8, border: '1px solid #ddd' }} />
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={handleSimpan} style={{ flex: 1, padding: 12, borderRadius: 8, background: '#111', color: '#fff', border: 'none' }}>
          {editId ? 'Update' : 'Simpan'}
        </button>
        {editId && <button onClick={() => { setEditId(null); setNama(''); setSaldo('') }} style={{ flex: 1, padding: 12, borderRadius: 8, background: '#e5e7eb', border: 'none' }}>Batal</button>}
      </div>

      <h3 style={{ marginTop: 24 }}>Daftar Akun</h3>
      {akuns.map(a => (
        <div key={a.id} style={{ padding: 12, border: '1px solid #eee', borderRadius: 10, marginBottom: 8, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <b>{a.nama}</b>
            <div style={{ fontSize: 12, color: '#666' }}>Saldo awal: Rp {Number(a.saldo_awal || 0).toLocaleString('id-ID')} | {formatJam(a.updated_at)}</div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={() => handleEdit(a)} style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #ddd', background: '#fff' }}>Edit</button>
            <button onClick={() => handleHapus(a.id)} style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #ddd', background: '#fee' }}>Hapus</button>
          </div>
        </div>
      ))}
    </div>
  )
}
