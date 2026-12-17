"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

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
function fmt(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
function fmtID(n) { return (Number(n) || 0).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) }

// Parse isi lama: "Shopping | 5000" atau "Shopping" aja
function parseIsiKeItems(raw) {
  const lines = String(raw || '').split('\n').map(s => s.trim()).filter(Boolean)
  if (lines.length === 0) return [{ nama: '', nominal: '' }]
  return lines.map(line => {
    // Format baru: "Nama | 5.000"
    if (line.includes('|')) {
      const [nama, nom] = line.split('|')
      const n = parseNominal(nom || '')
      return { nama: (nama || '').trim(), nominal: n ? fmtID(n) : '' }
    }
    // Format lama: "Nama - 5000" (kalau belakangnya angka)
    const m = line.match(/^(.*)\s+-\s+([0-9.,]+)\s*$/)
    if (m && parseNominal(m[2]) > 0) return { nama: m[1].trim(), nominal: fmtID(parseNominal(m[2])) }
    return { nama: line, nominal: '' }
  })
}

export default function Memo({ user, tokoId, toko }) {
  const [list, setList] = useState([])
  const [judul, setJudul] = useState('')
  const [items, setItems] = useState([{ nama: '', nominal: '' }])
  const [editId, setEditId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)

  const total = items.reduce((s, it) => s + parseNominal(it.nominal), 0)

  function nilai(m) { return Number(m.jumlah ?? m.nominal ?? m.amount ?? 0) || 0 }
  function isiList(m) {
    const raw = m.keterangan || m.isi || m.deskripsi || m.content || ''
    return String(raw).split('\n').map(s => s.trim()).filter(Boolean)
  }
  // Buat tampil di list: "Shopping - Rp 5.000" atau cuma "Shopping" kalau nominal 0
  function labelItem(line) {
    if (line.includes('|')) {
      const [nama, nom] = line.split('|')
      const n = parseNominal(nom || '')
      return n > 0 ? `${(nama || '').trim()} - Rp ${fmt(n)}` : (nama || '').trim()
    }
    return line
  }

  async function load() {
    setLoading(true)
    const { data, error } = await supabase.from('memos').select('*').order('created_at', { ascending: false })
    if (error) { console.log(error); setList([]) } else { setList(data || []) }
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  function bukaTambah() { setEditId(null); setJudul(''); setItems([{ nama: '', nominal: '' }]); setShowForm(true) }
  function bukaEdit(x) {
    setEditId(x.id)
    setJudul(x.judul || x.title || x.nama || '')
    setItems(parseIsiKeItems(x.keterangan || x.isi || x.deskripsi || x.content || ''))
    setShowForm(true)
  }
  function tutupForm() { setShowForm(false); setEditId(null); setJudul(''); setItems([{ nama: '', nominal: '' }]) }

  function ubahItem(idx, key, val) {
    setItems(prev => prev.map((it, i) => {
      if (i !== idx) return it
      if (key === 'nominal' && !/^[0-9.,]*$/.test(val)) return it
      if (key === 'nominal') return { ...it, nominal: formatKetik(val) }
      return { ...it, [key]: val }
    }))
  }
  function tambahBaris() { setItems(prev => [...prev, { nama: '', nominal: '' }]) }
  function hapusBaris(idx) {
    if (items.length <= 1) { setItems([{ nama: '', nominal: '' }]); return }
    setItems(prev => prev.filter((_, i) => i !== idx))
  }

  async function simpan() {
    if (!judul.trim()) return alert('Judul memo belum diisi')
    const bersih = items.map(it => ({ nama: it.nama.trim(), nominal: parseNominal(it.nominal) })).filter(it => it.nama !== '')
    if (bersih.length === 0) return alert('Isi minimal 1 barang')
    // Simpan sebagai: "Shopping | 5000" per baris, kalau nominal 0 cuma "Tidur" aja
    const keterangan = bersih.map(it => it.nominal > 0 ? `${it.nama} | ${fmtID(it.nominal)}` : it.nama).join('\n')
    const jumlah = bersih.reduce((s, it) => s + it.nominal, 0)
    // CUMA judul, keterangan, jumlah - TANPA toko_id / created_by / updated_by
    const payload = { judul: judul.trim(), keterangan, jumlah }
    if (editId) {
      const { error } = await supabase.from('memos').update(payload).eq('id', editId)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('memos').insert([payload])
      if (error) return alert(error.message)
    }
    tutupForm(); load()
  }

  async function hapus(x) {
    if (!confirm(`Yakin hapus memo "${x.judul || x.title || x.nama}"?`)) return
    const { error } = await supabase.from('memos').delete().eq('id', x.id)
    if (error) return alert(error.message)
    load()
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>Memo</b>
        <button onClick={showForm && !editId ? tutupForm : bukaTambah} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{showForm && !editId ? 'Tutup' : '+ Tambah Memo'}</button>
      </div>

      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? 'Edit Memo' : 'Tambah Memo'}</b>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Judul Memo</label>
          <input autoFocus value={judul} onChange={e => setJudul(e.target.value)} placeholder="Judul memo baru" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', fontSize: 14 }} />

          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 8 }}>Isi Memo - per barang ada nominal-nya</label>
          <div style={{ display: 'flex', gap: 6, fontSize: 11, fontWeight: 'bold', color: '#888', marginTop: 6 }}>
            <div style={{ flex: 1 }}>Barang</div>
            <div style={{ width: 110 }}>Nominal</div>
            <div style={{ width: 32 }}></div>
          </div>
          {items.map((it, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <input value={it.nama} onChange={e => ubahItem(idx, 'nama', e.target.value)} placeholder={`Barang ${idx + 1} - cth: Shopping`} style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box', fontSize: 14 }} />
              <input value={it.nominal} onChange={e => ubahItem(idx, 'nominal', e.target.value)} placeholder="0" inputMode="decimal" style={{ width: 110, padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box', fontSize: 14, textAlign: 'right' }} />
              <button onClick={() => hapusBaris(idx)} style={{ width: 32, borderRadius: 8, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕</button>
            </div>
          ))}
          <button onClick={tambahBaris} style={{ marginTop: 8, padding: '8px 12px', borderRadius: 8, border: '1px dashed #2563eb', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer' }}>+ Tambah Barang</button>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fef9c3', padding: '10px 12px', borderRadius: 8, marginTop: 12 }}>
            <b style={{ fontSize: 14 }}>Total Nominal (otomatis)</b>
            <b style={{ fontSize: 15 }}>Rp {fmt(total)}</b>
          </div>
          <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Kalau nominal barang dikosongin, dianggap 0. Total = jumlah semua nominal barang.</div>

          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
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
          const lines = isiList(x)
          return (
            <div key={x.id} style={{ background: '#fff', padding: '12px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0 }}>
                <b style={{ fontSize: 14, color: '#2563eb' }}>{judulMemo}</b>
                {lines.length > 0 && (
                  <div style={{ marginTop: 4 }}>
                    {lines.map((line, idx) => (
                      <div key={idx} style={{ fontSize: 14, fontWeight: 'bold', color: '#000' }}>• {labelItem(line)}</div>
                    ))}
                  </div>
                )}
                <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>{x.created_at ? new Date(x.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</div>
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
