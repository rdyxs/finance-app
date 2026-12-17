"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Akun({ user, tokoId, toko }) {
  const [list, setList] = useState([])
  const [nama, setNama] = useState('')
  const [saldo, setSaldo] = useState('')
  const [editId, setEditId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)

  const tokoIdNum = tokoId ? Number(tokoId) : null

  async function load() {
    if (!tokoIdNum) { setList([]); setLoading(false); return }
    setLoading(true)
    const { data, error } = await supabase.from('akuns').select('*').eq('toko_id', tokoIdNum).order('created_at', { ascending: false })
    if (error) {
      // fallback kalau tabelnya masih 'akun' / belum ada toko_id
      const r2 = await supabase.from('akun').select('*').order('created_at', { ascending: false })
      setList(r2.data || [])
    } else {
      setList(data || [])
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [tokoId])

  function bukaTambah() { setEditId(null); setNama(''); setSaldo(''); setShowForm(true) }
  function bukaEdit(x) { setEditId(x.id); setNama(x.nama); setSaldo(String(x.saldo_awal ?? x.saldo ?? 0)); setShowForm(true) }
  function tutupForm() { setShowForm(false); setEditId(null); setNama(''); setSaldo('') }

  async function simpan() {
    if (!nama.trim()) return alert('Nama akun belum diisi')
    if (!tokoIdNum) return alert('Pilih toko dulu')
    const payload = { nama: nama.trim(), saldo_awal: Number(saldo) || 0, saldo: Number(saldo) || 0, toko_id: tokoIdNum }
    if (editId) {
      const { error } = await supabase.from('akuns').update({ nama: nama.trim() }).eq('id', editId).eq('toko_id', tokoIdNum)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('akuns').insert([payload])
      if (error) return alert(error.message)
    }
    tutupForm(); load()
  }

  async function hapus(id) {
    if (!confirm('Yakin hapus akun ini?')) return
    const { error } = await supabase.from('akuns').delete().eq('id', id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    load()
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      {/* HEADER - TOMBOL KATEGORI DIHAPUS, TINGGAL + TAMBAH AKUN */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>💳 Akun</b>
        <button onClick={showForm && !editId ? tutupForm : bukaTambah} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{showForm && !editId ? '✕ Tutup' : '+ Tambah Akun'}</button>
      </div>

      {/* FORM - CUMA MUNCUL KALAU KLIK + TAMBAH AKUN / EDIT, SAMA KAYAK KATEGORI */}
      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? 'Edit Akun' : 'Tambah Akun'}</b>
          <input autoFocus value={nama} onChange={e => setNama(e.target.value)} placeholder="Nama akun, misal: KAS, BCA" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '10px 0 8px', boxSizing: 'border-box', fontSize: 14 }} />
          <input value={saldo} onChange={e => setSaldo(e.target.value.replace(/[^0-9]/g, ''))} placeholder="Saldo awal, misal: 0" inputMode="numeric" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', marginBottom: 10, boxSizing: 'border-box', fontSize: 14 }} onKeyDown={e => { if (e.key === 'Enter') simpan() }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={simpan} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      <b style={{ fontSize: 14 }}>Daftar Akun {toko ? `- ${toko.nama || toko.nama_toko || toko.name}` : ''}</b>
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {loading && <div style={{ textAlign: 'center', color: '#888' }}>Loading...</div>}
        {!loading && list.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada akun untuk toko ini. Klik + Tambah Akun.</div>}
        {list.map(x => (
          <div key={x.id} style={{ background: '#fff', padding: '12px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <b style={{ fontSize: 14 }}>{x.nama}</b>
              <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 'bold' }}>Sisa Saldo: Rp {(x.saldo ?? x.saldo_awal ?? 0).toLocaleString('id-ID')}</div>
              <div style={{ fontSize: 11, color: '#888' }}>{x.created_at ? new Date(x.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => bukaEdit(x)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#eef2ff', cursor: 'pointer' }}>Edit</button>
              <button onClick={() => hapus(x.id)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', cursor: 'pointer' }}>Hapus</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
