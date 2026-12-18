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
function fmtTgl(s) { if (!s) return '-'; return new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) }
function parseIsiKeItems(raw) {
  const lines = String(raw || '').split('\n').map(s => s.trim()).filter(Boolean)
  if (lines.length === 0) return [{ nama: '', nominal: '' }]
  return lines.map(line => {
    if (line.includes('|')) {
      const [nama, nom] = line.split('|')
      const n = parseNominal(nom || '')
      return { nama: (nama || '').trim(), nominal: n ? fmtID(n) : '' }
    }
    const m = line.match(/^(.*)\s+[:\-]\s+([0-9.,]+)\s*$/)
    if (m && parseNominal(m[2]) > 0) return { nama: m[1].trim(), nominal: fmtID(parseNominal(m[2])) }
    return { nama: line, nominal: '' }
  })
}
function isMerah(m) {
  const due = m.jatuh_tempo || m.tanggal_jatuh_tempo || m.due_date
  if (!due) return false
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const d = new Date(due + 'T00:00:00')
  if (today.getTime() > d.getTime()) return true
  if (m.ingatkan) {
    const hari = Number(m.ingatkan_hari ?? m.remind_days ?? 3) || 3
    const mulai = new Date(d); mulai.setDate(mulai.getDate() - hari)
    if (today.getTime() >= mulai.getTime()) return true
  }
  return false
}
function sisaHari(m) {
  const due = m.jatuh_tempo || m.tanggal_jatuh_tempo || m.due_date
  if (!due) return null
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const d = new Date(due + 'T00:00:00')
  return Math.round((d.getTime() - today.getTime()) / 86400000)
}

export default function Memo({ user, tokoId, toko }) {
  const [list, setList] = useState([])
  const [judul, setJudul] = useState('')
  const [due, setDue] = useState('')
  const [ingatkan, setIngatkan] = useState(false)
  const [ingatkanHari, setIngatkanHari] = useState(3)
  const [items, setItems] = useState([{ nama: '', nominal: '' }])
  const [editId, setEditId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [dragId, setDragId] = useState(null)
  const [dragOverId, setDragOverId] = useState(null)
  const [pressTimer, setPressTimer] = useState(null)

  const tokoIdNum = tokoId ? Number(tokoId) : null
  const total = items.reduce((s, it) => s + parseNominal(it.nominal), 0)
  function nilai(m) { return Number(m.jumlah ?? m.nominal ?? m.amount ?? 0) || 0 }
  function isiList(m) {
    const raw = m.keterangan || m.isi || m.deskripsi || m.content || ''
    return String(raw).split('\n').map(s => s.trim()).filter(Boolean)
  }
  function labelItem(line) {
    if (line.includes('|')) {
      const [nama, nom] = line.split('|')
      const n = parseNominal(nom || '')
      return n > 0 ? `${(nama || '').trim()} : Rp ${fmt(n)}` : (nama || '').trim()
    }
    return line
  }

  async function load() {
    if (!tokoIdNum) { setList([]); setLoading(false); return }
    setLoading(true)
    const { data, error } = await supabase.from('memos').select('*').eq('toko_id', tokoIdNum).order('urutan', { ascending: true }).order('created_at', { ascending: false })
    if (error) { console.log(error); setList([]) } else { setList(data || []) }
    setLoading(false)
  }
  useEffect(() => { load() }, [tokoId])

  async function simpanUrutan(arr) {
    const updates = arr.map((m, idx) => supabase.from('memos').update({ urutan: idx + 1 }).eq('id', m.id))
    await Promise.all(updates)
  }
  async function jadikanPertama(m) {
    const arr = [m, ...list.filter(x => x.id !== m.id)]
    setList(arr)
    simpanUrutan(arr)
  }
  // GESER NAIK / TURUN
  function geserMemo(m, arah) {
    const idx = list.findIndex(x => x.id === m.id)
    const target = idx + arah
    if (idx < 0 || target < 0 || target >= list.length) return
    const arr = [...list]
    const [pindah] = arr.splice(idx, 1)
    arr.splice(target, 0, pindah)
    setList(arr)
    simpanUrutan(arr)
  }
  function mulaiDrag(id) { setDragId(id) }
  function dragLewat(id, e) {
    e.preventDefault()
    if (dragId == null || dragId === id) return
    setDragOverId(id)
    setList(prev => {
      const from = prev.findIndex(x => x.id === dragId)
      const to = prev.findIndex(x => x.id === id)
      if (from < 0 || to < 0) return prev
      const arr = [...prev]
      const [pindah] = arr.splice(from, 1)
      arr.splice(to, 0, pindah)
      return arr
    })
  }
  function selesaiDrag() {
    if (dragId != null) simpanUrutan(list)
    setDragId(null); setDragOverId(null)
  }
  function tekanTahanMulai(m) {
    const t = setTimeout(() => { jadikanPertama(m) }, 500)
    setPressTimer(t)
  }
  function tekanTahanSelesai() {
    if (pressTimer) { clearTimeout(pressTimer); setPressTimer(null) }
  }

  function bukaTambah() { setEditId(null); setJudul(''); setDue(''); setIngatkan(false); setIngatkanHari(3); setItems([{ nama: '', nominal: '' }]); setShowForm(true) }
  function bukaEdit(x) {
    setEditId(x.id)
    setJudul(x.judul || x.title || x.nama || '')
    setDue(x.jatuh_tempo || x.tanggal_jatuh_tempo || x.due_date || '')
    setIngatkan(!!x.ingatkan)
    setIngatkanHari(Number(x.ingatkan_hari ?? x.remind_days ?? 3) || 3)
    setItems(parseIsiKeItems(x.keterangan || x.isi || x.deskripsi || x.content || ''))
    setShowForm(true)
  }
  function tutupForm() { setShowForm(false); setEditId(null); setJudul(''); setDue(''); setIngatkan(false); setIngatkanHari(3); setItems([{ nama: '', nominal: '' }]) }
  function ubahItem(idx, key, val) {
    setItems(prev => prev.map((it, i) => {
      if (i !== idx) return it
      if (key === 'nominal' && !/^[0-9.,]*$/.test(val)) return it
      if (key === 'nominal') return { ...it, nominal: formatKetik(val) }
      return { ...it, [key]: val }
    }))
  }

  async function simpan() {
    if (!judul.trim()) return alert('Judul memo belum diisi')
    if (!tokoIdNum) return alert('Pilih toko dulu')
    const bersih = items.map(it => ({ nama: it.nama.trim(), nominal: parseNominal(it.nominal) })).filter(it => it.nama !== '')
    if (bersih.length === 0) return alert('Isi minimal 1 barang')
    const keterangan = bersih.map(it => it.nominal > 0 ? `${it.nama} | ${fmtID(it.nominal)}` : it.nama).join('\n')
    const jumlah = bersih.reduce((s, it) => s + it.nominal, 0)
    const payload = { judul: judul.trim(), keterangan, jumlah, jatuh_tempo: due || null, ingatkan, ingatkan_hari: Number(ingatkanHari) || 3 }
    if (editId) {
      const { error } = await supabase.from('memos').update(payload).eq('id', editId).eq('toko_id', tokoIdNum)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('memos').insert([{ ...payload, toko_id: tokoIdNum, urutan: (list.length || 0) + 1 }])
      if (error) return alert(error.message)
    }
    tutupForm(); load()
  }
  async function hapus(x) {
    if (!confirm(`Yakin hapus memo "${x.judul || x.title || x.nama}"?`)) return
    const { error } = await supabase.from('memos').delete().eq('id', x.id).eq('toko_id', tokoIdNum)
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
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Tanggal Jatuh Tempo</label>
          <input type="date" value={due} onChange={e => setDue(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', fontSize: 14 }} />
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: 'bold', cursor: 'pointer', marginBottom: 4 }}>
            <input type="checkbox" checked={ingatkan} onChange={e => setIngatkan(e.target.checked)} style={{ width: 18, height: 18 }} /> Diingatkan sebelum jatuh tempo
          </label>
          {ingatkan && (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', background: '#fef9c3', padding: '8px 10px', borderRadius: 8, marginBottom: 8 }}>
              <span style={{ fontSize: 13 }}>Ingatkan</span>
              <input type="number" min="1" max="365" value={ingatkanHari} onChange={e => setIngatkanHari(e.target.value)} style={{ width: 64, padding: 8, borderRadius: 6, border: '1px solid #ddd', textAlign: 'center', fontWeight: 'bold' }} />
              <span style={{ fontSize: 13 }}>hari sebelumnya</span>
            </div>
          )}
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 8 }}>Isi Memo - per barang ada nominal-nya</label>
          <div style={{ display: 'flex', gap: 6, fontSize: 11, fontWeight: 'bold', color: '#888', marginTop: 6 }}>
            <div style={{ flex: 1 }}>Barang</div><div style={{ width: 110 }}>Nominal</div><div style={{ width: 32 }}></div>
          </div>
          {items.map((it, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <input value={it.nama} onChange={e => ubahItem(idx, 'nama', e.target.value)} placeholder={`Barang ${idx + 1} - cth: Shopping`} style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box', fontSize: 14 }} />
              <input value={it.nominal} onChange={e => ubahItem(idx, 'nominal', e.target.value)} placeholder="0" inputMode="decimal" style={{ width: 110, padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box', fontSize: 14, textAlign: 'right' }} />
              <button onClick={() => { if (items.length <= 1) { setItems([{ nama: '', nominal: '' }]); return } setItems(prev => prev.filter((_, i) => i !== idx)) }} style={{ width: 32, borderRadius: 8, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕</button>
            </div>
          ))}
          <button onClick={() => setItems(prev => [...prev, { nama: '', nominal: '' }])} style={{ marginTop: 8, padding: '8px 12px', borderRadius: 8, border: '1px dashed #2563eb', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer' }}>+ Tambah Barang</button>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fef9c3', padding: '10px 12px', borderRadius: 8, marginTop: 12 }}>
            <b style={{ fontSize: 14 }}>Total Nominal (otomatis)</b><b style={{ fontSize: 15 }}>Rp {fmt(total)}</b>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button onClick={simpan} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      {loading && <div style={{ textAlign: 'center', color: '#888' }}>Loading...</div>}
      {!loading && list.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada memo untuk toko ini. Klik + Tambah Memo.</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {list.map((x, i) => {
          const judulMemo = x.judul || x.title || x.nama || '-'
          const lines = isiList(x)
          const dueX = x.jatuh_tempo || x.tanggal_jatuh_tempo || x.due_date
          const merah = isMerah(x)
          const sisa = sisaHari(x)
          const isDrag = dragId === x.id
          const isOver = dragOverId === x.id
          const isFirst = i === 0
          const isLast = i === list.length - 1
          return (
            <div key={x.id}
              draggable
              onDragStart={() => mulaiDrag(x.id)}
              onDragOver={e => dragLewat(x.id, e)}
              onDragEnd={selesaiDrag}
              onTouchStart={() => tekanTahanMulai(x)}
              onTouchEnd={tekanTahanSelesai}
              onTouchMove={tekanTahanSelesai}
              style={{ background: '#fff', padding: '12px', borderRadius: 10, border: isOver ? '2px dashed #2563eb' : '1px solid #ddd', cursor: 'grab', opacity: isDrag ? 0.5 : 1, touchAction: 'pan-y', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ minWidth: 0, flex: 1 }} onClick={() => bukaEdit(x)}>
                  <b style={{ fontSize: 16, color: '#2563eb', textTransform: 'uppercase', lineHeight: 1.3 }}>{judulMemo}</b>
                  {lines.length > 0 && <div style={{ marginTop: 4 }}>{lines.map((line, idx) => <div key={idx} style={{ fontSize: 15, lineHeight: 1.5, fontWeight: '500', color: '#111' }}>• {labelItem(line)}</div>)}</div>}
                  {nilai(x) > 0 && <div style={{ fontSize: 15, fontWeight: 'bold', marginTop: 4 }}>Total: Rp {fmt(nilai(x))}</div>}
                  {dueX && <div style={{ fontSize: 13, fontWeight: 'bold', color: merah ? '#dc2626' : '#666', marginTop: 4 }}>📅 Jatuh tempo: {fmtTgl(dueX)}{sisa !== null && (sisa < 0 ? ` • Lewat ${Math.abs(sisa)} hari` : sisa === 0 ? ' • Hari ini!' : ` • ${sisa} hari lagi`)}</div>}
                  <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>{x.created_at ? new Date(x.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0, alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: '#888' }}>⋮⋮</span>
                  {/* TIAP MEMO ADA ↑ & ↓ */}
                  <button onClick={e => { e.stopPropagation(); geserMemo(x, -1) }} disabled={isFirst} title="Geser naik" style={{ width: 36, height: 36, borderRadius: 8, border: 'none', background: isFirst ? '#e5e7eb' : '#2563eb', color: isFirst ? '#9ca3af' : '#fff', fontSize: 22, fontWeight: '900', lineHeight: 1, cursor: isFirst ? 'not-allowed' : 'pointer' }}>↑</button>
                  <button onClick={e => { e.stopPropagation(); geserMemo(x, 1) }} disabled={isLast} title="Geser turun" style={{ width: 36, height: 36, borderRadius: 8, border: 'none', background: isLast ? '#e5e7eb' : '#2563eb', color: isLast ? '#9ca3af' : '#fff', fontSize: 22, fontWeight: '900', lineHeight: 1, cursor: isLast ? 'not-allowed' : 'pointer' }}>↓</button>
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 4 }}>
                    <button onClick={() => bukaEdit(x)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#eef2ff', cursor: 'pointer' }}>Edit</button>
                    <button onClick={() => hapus(x)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', cursor: 'pointer' }}>Hapus</button>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
      {list.length > 1 && <div style={{ fontSize: 11, color: '#888', textAlign: 'center', marginTop: 8 }}>Tekan tahan kartu memo lalu geser, atau pencet ↑ untuk naik / ↓ untuk turun.</div>}
    </div>
  )
}
