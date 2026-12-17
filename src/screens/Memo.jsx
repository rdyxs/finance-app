"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Memo({ user, tokoId, toko }) {
  const [list, setList] = useState([])
  const [judul, setJudul] = useState('')
  const [isi, setIsi] = useState('')
  const [nominalStr, setNominalStr] = useState('')
  const [editId, setEditId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)

  const tokoIdNum = tokoId ? Number(tokoId) : null

  function nilai(m) { return Number(m.jumlah ?? m.nominal ?? m.amount ?? 0) || 0 }
  function parseNominal(str) {
    if (!str) return 0
    let s = String(str).trim()
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/\./g, '')
    s = s.replace(/[^0-9.]/g, '')
    return Number(s) || 0
  }
  function formatKetik(str) {
    if (!str) return ''
    const parts = String(str).split(',')
    const intPart = parts[0].replace(/[^0-9]/g, '')
    if (!intPart) return parts.length > 1 ? ',' + (parts[1] || '') : ''
    const grouped = Number(intPart).toLocaleString('id-ID')
    if (parts.length > 1) return grouped + ',' + parts[1].replace(/[^0-9]/g, '').slice(0, 2)
    return grouped
  }

  async function load() {
    if (!tokoIdNum) { setList([]); setLoading(false); return }
    setLoading(true)
    let r = await supabase.from('memos').select('*').eq('toko_id', tokoIdNum).order('created_at', { ascending: false })
    if (r.error) {
      const r2 = await supabase.from('memo').select('*').eq('toko_id', tokoIdNum).order('created_at', { ascending: false })
      r = r2
    }
    setList(r.data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [tokoId])

  function bukaTambah() { setEditId(null); setJudul(''); setIsi(''); setNominalStr(''); setShowForm(true) }
  function bukaEdit(x) {
    setEditId(x.id)
    setJudul(x.judul || x.title || x.nama || '')
    setIsi(x.isi || x.keterangan || x.deskripsi || x.content || '')
    setNominalStr(nilai(x) ? new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(nilai(x)) : '')
    setShowForm(true)
  }
  function tutupForm() { setShowForm(false); setEditId(null); setJudul(''); setIsi(''); setNominalStr('') }

  async function simpan() {
    if (!judul.trim()) return alert('Judul memo belum diisi')
    if (!tokoIdNum) return alert('Pilih toko dulu')
    const jumlah = parseNominal(nominalStr)
    const now = new Date().toISOString()
    const namaUser = user?.nama || user?.username || '-'
    const payload = { judul: judul.trim(), isi: isi.trim(), jumlah, updated_at: now, updated_by: namaUser }
    // Coba simpan ke memos, kalau gagal coba ke memo
    if (editId) {
      let { error } = await supabase.from('memos').update(payload).eq('id', editId).eq('toko_id', tokoIdNum)
      if (error) {
        const r2 = await supabase.from('memo').update(payload).eq('id', editId).eq('toko_id', tokoIdNum)
        if (r2.error) return alert(r2.error.message)
      }
    } else {
      let { error } = await supabase.from('memos').insert([{ ...payload, toko_id: tokoIdNum, created_by: namaUser }])
      if (error) {
        const r2 = await supabase.from('memo').insert([{ ...payload, toko_id: tokoIdNum, created_by: namaUser }])
        if (r2.error) return alert(r2.error.message)
      }
    }
    tutupForm(); load()
  }

  async function hapus(x) {
    if (!confirm(`Yakin hapus memo "${x.judul || x.title || x.nama}"?`)) return
    let { error } = await supabase.from('memos').delete().eq('id', x.id).eq('toko_id', tokoIdNum)
    if (error) {
      const r2 = await supabase.from('memo').delete().eq('id', x.id).eq('toko_id', tokoIdNum)
      if (r2.error) return alert(r2.error.message)
    }
    load()
  }

  function fmt(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      {/* HEADER SAMA KAYAK KATEGORI / AKUN */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>Memo</b>
        <button onClick={showForm && !editId ? tutupForm : bukaTambah} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{showForm && !editId ? 'Tutup' : '+ Tambah Memo'}</button>
      </div>

      {/* FORM - CUMA MUNCUL KALAU KLIK + TAMBAH / EDIT, SAMA KAYAK KATEGORI */}
      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? 'Edit Memo' : 'Tambah Memo'}</b>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Judul Memo</label>
          <input autoFocus value={judul} onChange={e => setJudul(e.target.value)} placeholder="Judul memo baru" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', fontSize: 14 }} />
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Isi Memo</label>
          <textarea value={isi} onChange={e => setIsi(e.target.value)} placeholder="Isi memo..." rows={3} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', fontSize: 14, fontFamily: 'inherit' }} />
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Nominal (Opsional)</label>
          <input value={nominalStr} onChange={e => { const v = e.target.value; if (!/^[0-9.,]*$/.test(v)) return; setNominalStr(formatKetik(v)) }} placeholder="0" inputMode="decimal" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0 12px', boxSizing: 'border-box', fontSize: 14 }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={simpan} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      <b style={{ fontSize: 14 }}>Daftar Memo {toko ? `- ${toko.nama || toko.nama_toko || toko.name}` : ''}</b>
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {loading && <div style={{ textAlign: 'center', color: '#888' }}>Loading...</div>}
        {!loading && list.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada memo untuk toko ini. Klik + Tambah Memo.</div>}
        {list.map(x => {
          const judulMemo = x.judul || x.title || x.nama || '-'
          const isiMemo = x.isi || x.keterangan || x.deskripsi || x.content || ''
          return (
            <div key={x.id} style={{ background: '#fff', padding: '12px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ minWidth: 0 }}>
                <b style={{ fontSize: 14, color: '#2563eb' }}>{judulMemo}</b>
                {isiMemo && <div style={{ fontSize: 14, fontWeight: 'bold', color: '#000' }}>{isiMemo}</div>}
                <div style={{ fontSize: 11, color: '#888' }}>{x.created_at ? new Date(x.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 8 }}>
                {nilai(x) > 0 && <b style={{ fontSize: 14 }}>Rp {fmt(nilai(x))}</b>}
                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 4 }}>
                  <button onClick={() => bukaEdit(x)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#eef2ff', cursor: 'pointer' }}>Edit</button>
                  <button onClick={() => hapus(x)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', cursor: 'pointer' }}>Hapus</button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
