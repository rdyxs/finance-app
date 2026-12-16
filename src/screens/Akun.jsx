"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Akun(props) {
  const { onMenu } = props || {}
  const [akuns, setAkuns] = useState([])
  const [transaksis, setTransaksis] = useState([])
  const [nama, setNama] = useState('')
  const [editId, setEditId] = useState(null)
  const [showForm, setShowForm] = useState(false)

  async function load() {
    const { data } = await supabase.from('akuns').select('*').order('created_at', { ascending: false })
    if (data) setAkuns(data)
    const { data: t } = await supabase.from('transaksis').select('akun_id, tipe, jumlah')
    if (t) setTransaksis(t)
  }
  useEffect(() => { load() }, [])

  // Sisa saldo akhir = saldo awal + masuk - keluar
  function sisaSaldo(a) {
    const awal = Number(a.saldo_awal || a.saldo || 0)
    let masuk = 0, keluar = 0
    transaksis.forEach(tr => {
      if (String(tr.akun_id) === String(a.id)) {
        if (tr.tipe === 'masuk') masuk += Number(tr.jumlah || 0)
        if (tr.tipe === 'keluar') keluar += Number(tr.jumlah || 0)
      }
    })
    return awal + masuk - keluar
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
    if (!nama.trim()) { alert('Nama akun wajib'); return }
    if (editId) {
      const { error } = await supabase.from('akuns').update({ nama: nama.trim() }).eq('id', editId)
      if (error) { alert(error.message); return }
      alert('Akun berhasil di-edit')
    } else {
      const { error } = await supabase.from('akuns').insert([{ nama: nama.trim(), saldo_awal: 0 }])
      if (error) {
        const { error: error2 } = await supabase.from('akuns').insert([{ nama: nama.trim() }])
        if (error2) { alert(error2.message); return }
      }
      alert('Akun berhasil ditambah')
    }
    resetForm(); load()
  }

  function mulaiEdit(a) {
    setEditId(a.id); setNama(a.nama); setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function hapus(id) {
    if (!confirm('Hapus akun ini?')) return
    await supabase.from('akuns').delete().eq('id', id)
    load()
  }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <h3 style={{ margin: 0, color: '#1d4ed8', fontWeight: '800' }}>💳 Akun</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => { if (onMenu) onMenu('kategori') }} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold' }}>📂 Kategori</button>
          {!showForm && <button onClick={bukaTambah} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold' }}>+ Tambah Akun</button>}
        </div>
      </div>

      {showForm && (
      <form onSubmit={simpan} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
        <b>{editId ? 'Edit Akun' : 'Tambah Akun'}</b>
        <input placeholder="Nama akun, misal: Kas, Bank BCA" value={nama} onChange={e => setNama(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold' }}>Simpan</button>
          <button type="button" onClick={resetForm} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold' }}>Batal</button>
        </div>
      </form>
      )}

      <b>Daftar Akun</b>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
        {akuns.map(a => (
          <div key={a.id} style={{ background: '#fff', padding: 12, borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <b>{a.nama}</b><br />
              <span style={{ fontSize: 12, color: '#1d4ed8', fontWeight: 'bold' }}>Sisa Saldo: Rp {sisaSaldo(a).toLocaleString('id-ID')}</span><br />
              <span style={{ fontSize: 12, color: '#888' }}>{a.created_at ? new Date(a.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button onClick={() => mulaiEdit(a)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#eef' }}>Edit</button>
              <button onClick={() => hapus(a.id)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#fee' }}>Hapus</button>
            </div>
          </div>
        ))}
        {akuns.length === 0 && <div style={{ fontSize: 13, color: '#888' }}>Belum ada akun.</div>}
      </div>
    </div>
  )
}
