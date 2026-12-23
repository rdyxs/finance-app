"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

function kapital(s) { return String(s || '').toUpperCase() }
function kodeTokoOf(t) {
  if (!t) return '000'
  return String(t.kode_toko || t.id).padStart(3, '0')
}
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
function fmt(n) { return (Number(n) || 0).toLocaleString('id-ID') }
function fmtAngka(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
function fmtTgl(s) { if (!s) return '-'; return new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) }
function parseIsiKeItems(raw) {
  const lines = String(raw || '').split('\n').map(s => s.trim()).filter(Boolean)
  if (lines.length === 0) return [{ nama: '', nominal: '', tanggal: '' }]
  return lines.map(line => {
    if (line.includes('|')) {
      const parts = line.split('|').map(p => (p || '').trim())
      const n = parseNominal(parts[1] || '')
      const tglRaw = (parts[2] || '').trim()
      const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(tglRaw) ? tglRaw : ''
      return { nama: (parts[0] || '').trim(), nominal: n ? n.toLocaleString('id-ID') : '', tanggal }
    }
    const m = line.match(/^(.*)\s+[:\-]\s+([0-9.,]+)\s*$/)
    if (m && parseNominal(m[2]) > 0) return { nama: m[1].trim(), nominal: parseNominal(m[2]).toLocaleString('id-ID'), tanggal: '' }
    return { nama: line, nominal: '', tanggal: '' }
  })
}
function pecahLine(line) {
  if (line.includes('|')) {
    const parts = line.split('|').map(p => (p || '').trim())
    const n = parseNominal(parts[1] || '')
    const tglRaw = (parts[2] || '').trim()
    const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(tglRaw) ? tglRaw : ''
    return { nama: (parts[0] || '').trim(), nominal: n > 0 ? `${(Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '', tanggal }
  }
  return { nama: line, nominal: '', tanggal: '' }
}
function isiList(m) {
  const raw = m.keterangan || m.isi || m.deskripsi || m.content || ''
  return String(raw).split('\n').map(s => s.trim()).filter(Boolean)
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
function itemKeTeks(it) {
  const nama = (it.nama || '').trim()
  const nom = parseNominal(it.nominal)
  const tgl = (it.tanggal || '').trim()
  if (!nama) return ''
  if (tgl) return nom > 0 ? `${nama} | ${nom.toLocaleString('id-ID')} | ${tgl}` : `${nama} |  | ${tgl}`
  return nom > 0 ? `${nama} | ${nom.toLocaleString('id-ID')}` : nama
}
function nilai(m) { return Number(m.jumlah ?? m.nominal ?? m.amount ?? 0) || 0 }

export default function Memo({ user, tokoId, toko, onMenu }) {
  const [memos, setMemos] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedMemo, setSelectedMemo] = useState(null)
  const [editJudul, setEditJudul] = useState('')
  const [editItems, setEditItems] = useState([{ nama: '', nominal: '', tanggal: '' }])
  const [editDue, setEditDue] = useState('')
  const [editIngatkan, setEditIngatkan] = useState(false)
  const [editIngatkanHari, setEditIngatkanHari] = useState(3)
  const [showTambahMemo, setShowTambahMemo] = useState(false)
  const [tambahJudul, setTambahJudul] = useState('')
  const [tambahItems, setTambahItems] = useState([{ nama: '', nominal: '', tanggal: '' }])
  const [tambahDue, setTambahDue] = useState('')
  const [tambahIngatkan, setTambahIngatkan] = useState(false)
  const [tambahIngatkanHari, setTambahIngatkanHari] = useState(3)
  const [dragId, setDragId] = useState(null)
  const [dragOverId, setDragOverId] = useState(null)
  const [pressTimer, setPressTimer] = useState(null)

  const tokoIdNum = tokoId ? Number(tokoId) : null
  const editTotal = editItems.reduce((s, it) => s + parseNominal(it.nominal), 0)
  const tambahTotal = tambahItems.reduce((s, it) => s + parseNominal(it.nominal), 0)
  const kodeTampil = kodeTokoOf(toko)
  const namaTokoKapital = kapital(toko?.nama || '')
  const namaUser = kapital(user?.nama || '')
  const hariTanggal = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })

  function isAdminUser(u) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  const isAdmin = isAdminUser(user)
  const bolehAksesToko = isAdmin ? true : (user?.allowed_tokos || []).map(x => String(x)).includes(String(tokoIdNum))
  function memoMilikTokoIni(m) { return String(m.toko_id) === String(tokoIdNum) }

  async function load() {
    if (!tokoIdNum) { setMemos([]); setLoading(false); return }
    setLoading(true)
    const { data, error } = await supabase.from('memos').select('*').eq('toko_id', tokoIdNum).order('urutan', { ascending: true }).order('created_at', { ascending: false })
    if (!error) setMemos(data || [])
    else { console.log('memo error', error); setMemos([]) }
    setLoading(false)
  }
  useEffect(() => { load() }, [tokoId])

  async function simpanUrutan(arr) {
    if (!bolehAksesToko) return
    const bersih = arr.filter(m => memoMilikTokoIni(m))
    const updates = bersih.map((m, idx) => supabase.from('memos').update({ urutan: idx + 1 }).eq('id', m.id).eq('toko_id', tokoIdNum))
    await Promise.all(updates)
  }
  async function jadikanPertama(m) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!memoMilikTokoIni(m)) return alert('Memo ini bukan punya toko ini')
    const arr = [m, ...memos.filter(x => x.id !== m.id)]
    setMemos(arr)
    simpanUrutan(arr)
  }
  function mulaiDrag(id) { if (!bolehAksesToko) return; setDragId(id) }
  function dragLewat(id, e) {
    e.preventDefault()
    if (!bolehAksesToko) return
    if (dragId == null || dragId === id) return
    setDragOverId(id)
    setMemos(prev => {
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
    if (dragId != null) simpanUrutan(memos)
    setDragId(null); setDragOverId(null)
  }
  function tekanTahanMulai(m) {
    if (!bolehAksesToko) return
    if (!memoMilikTokoIni(m)) return
    const t = setTimeout(() => { jadikanPertama(m) }, 500)
    setPressTimer(t)
  }
  function tekanTahanSelesai() {
    if (pressTimer) { clearTimeout(pressTimer); setPressTimer(null) }
  }

  // ===== TAMBAH — SUDAH DIBETULIN, ISI TIDAK DIBUANG LAGI =====
  function bukaTambahMemo() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    setSelectedMemo(null)
    setTambahJudul(''); setTambahItems([{ nama: '', nominal: '', tanggal: '' }]); setTambahDue(''); setTambahIngatkan(false); setTambahIngatkanHari(3)
    setShowTambahMemo(true)
  }
  function ubahTambahItem(idx, key, val) {
    setTambahItems(prev => prev.map((it, i) => {
      if (i !== idx) return it
      if (key === 'nominal' && !/^[0-9.,]*$/.test(val)) return it
      if (key === 'nominal') return { ...it, nominal: formatKetik(val) }
      return { ...it, [key]: val }
    }))
  }
  async function simpanTambahMemo() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!tambahJudul.trim()) return alert('Judul memo belum diisi')
    if (!tokoIdNum) return alert('Pilih toko dulu')
    const bersih = tambahItems.map(it => {
      const nama = it.nama.trim() || (parseNominal(it.nominal) > 0 || (it.tanggal || '').trim() ? 'Barang' : '')
      return { nama, nominal: parseNominal(it.nominal), tanggal: (it.tanggal || '').trim() }
    }).filter(it => it.nama !== '' || it.nominal > 0 || it.tanggal !== '')
    const keterangan = bersih.map(itemKeTeks).join('\n')
    const jumlah = bersih.reduce((s, it) => s + it.nominal, 0)
    const { error } = await supabase.from('memos').insert([{ judul: tambahJudul.trim(), keterangan, jumlah, toko_id: tokoIdNum, jatuh_tempo: tambahDue || null, ingatkan: tambahIngatkan, ingatkan_hari: Number(tambahIngatkanHari) || 3, urutan: (memos.length || 0) + 1 }])
    if (error) return alert(error.message)
    setShowTambahMemo(false); setTambahJudul(''); setTambahItems([{ nama: '', nominal: '', tanggal: '' }]); setTambahDue(''); setTambahIngatkan(false); setTambahIngatkanHari(3)
    load()
  }

  // ===== EDIT / HAPUS — SUDAH DIBETULIN, ISI TIDAK DIBUANG LAGI =====
  function bukaEditMemo(m) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!memoMilikTokoIni(m)) return alert('Memo ini bukan punya toko ini')
    if (selectedMemo?.id === m.id) { setSelectedMemo(null); return }
    setShowTambahMemo(false)
    setSelectedMemo(m)
    setEditJudul(m.judul || m.title || m.nama || '')
    setEditItems(parseIsiKeItems(m.keterangan || m.isi || m.deskripsi || m.content || ''))
    setEditDue(m.jatuh_tempo || m.tanggal_jatuh_tempo || m.due_date || '')
    setEditIngatkan(!!m.ingatkan)
    setEditIngatkanHari(Number(m.ingatkan_hari ?? m.remind_days ?? 3) || 3)
  }
  function ubahEditItem(idx, key, val) {
    setEditItems(prev => prev.map((it, i) => {
      if (i !== idx) return it
      if (key === 'nominal' && !/^[0-9.,]*$/.test(val)) return it
      if (key === 'nominal') return { ...it, nominal: formatKetik(val) }
      return { ...it, [key]: val }
    }))
  }
  async function simpanEditMemo() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (selectedMemo && !memoMilikTokoIni(selectedMemo)) return alert('Memo ini bukan punya toko ini')
    if (!editJudul.trim()) return alert('Judul memo belum diisi')
    const bersih = editItems.map(it => {
      const nama = it.nama.trim() || (parseNominal(it.nominal) > 0 || (it.tanggal || '').trim() ? 'Barang' : '')
      return { nama, nominal: parseNominal(it.nominal), tanggal: (it.tanggal || '').trim() }
    }).filter(it => it.nama !== '' || it.nominal > 0 || it.tanggal !== '')
    const keterangan = bersih.map(itemKeTeks).join('\n')
    const jumlah = bersih.reduce((s, it) => s + it.nominal, 0)
    const { error } = await supabase.from('memos').update({ judul: editJudul.trim(), keterangan, jumlah, jatuh_tempo: editDue || null, ingatkan: editIngatkan, ingatkan_hari: Number(editIngatkanHari) || 3 }).eq('id', selectedMemo.id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    setSelectedMemo(null); load()
  }
  async function hapusMemo() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (selectedMemo && !memoMilikTokoIni(selectedMemo)) return alert('Memo ini bukan punya toko ini')
    if (!confirm(`Yakin hapus memo "${editJudul}"?`)) return
    const { error } = await supabase.from('memos').delete().eq('id', selectedMemo.id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    setSelectedMemo(null); load()
  }

  if (!bolehAksesToko && tokoIdNum) {
    return (
      <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', textAlign: 'center' }}>
        <b style={{ fontSize: 15 }}>Kamu tidak punya akses ke toko ini</b>
        <div style={{ fontSize: 13, color: '#888', marginTop: 6 }}>Silakan pilih toko lain atau hubungi Admin.</div>
      </div>
    )
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ background: '#fff', borderRadius: 8, border: '1px solid #000', padding: '12px 14px', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 20, fontWeight: '900', color: '#2563eb', letterSpacing: 2, lineHeight: 1, border: '2px solid #2563eb', borderRadius: 8, padding: '4px 10px', background: '#eef2ff' }}>{kodeTampil}</span>
          <div style={{ fontSize: 19, fontWeight: '900', color: '#000', textTransform: 'uppercase', lineHeight: 1.2 }}>{namaTokoKapital}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 16, fontWeight: 'bold', color: '#2563eb', textTransform: 'uppercase' }}>{namaUser}</span>
          <span style={{ fontSize: 16, color: '#bbb', fontWeight: 'bold' }}>•</span>
          <span style={{ fontSize: 15, fontWeight: 'bold', color: '#333' }}>{hariTanggal}</span>
        </div>
        <div style={{ fontSize: 14, fontWeight: 'bold', marginTop: 6 }}>MEMO</div>
      </div>

      <button onClick={bukaTambahMemo} style={{ width: '100%', padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer', marginBottom: 12 }}>+ Tambah Memo</button>

      {/* ===== TAMBAH ===== */}
      {showTambahMemo && (
        <div style={{ background: '#fff', padding: 14, borderRadius: 10, marginBottom: 12, border: '2px solid #2563eb' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <b style={{ fontSize: 15, color: '#2563eb' }}>Tambah Memo</b>
            <button onClick={() => setShowTambahMemo(false)} style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕ Tutup</button>
          </div>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 10 }}>Judul Memo</label>
          <input autoFocus value={tambahJudul} onChange={e => setTambahJudul(e.target.value)} placeholder="Judul memo baru" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', fontSize: 14 }} />
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Tanggal Jatuh Tempo</label>
          <input type="date" value={tambahDue} onChange={e => setTambahDue(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', fontSize: 14 }} />
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: 'bold', cursor: 'pointer', marginBottom: 4 }}>
            <input type="checkbox" checked={tambahIngatkan} onChange={e => setTambahIngatkan(e.target.checked)} style={{ width: 18, height: 18 }} /> Diingatkan sebelum jatuh tempo
          </label>
          {tambahIngatkan && (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', background: '#fef9c3', padding: '8px 10px', borderRadius: 8, marginBottom: 8 }}>
              <span style={{ fontSize: 13 }}>Ingatkan</span>
              <input type="number" min="1" max="365" value={tambahIngatkanHari} onChange={e => setTambahIngatkanHari(e.target.value)} style={{ width: 64, padding: 8, borderRadius: 6, border: '1px solid #ddd', textAlign: 'center', fontWeight: 'bold' }} />
              <span style={{ fontSize: 13 }}>hari sebelumnya</span>
            </div>
          )}
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 8 }}>Isi Memo - per barang ada nominal-nya (boleh kosong, hanya judul saja juga bisa disimpan)</label>
          <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Geser ke kanan untuk lihat Nominal ▶</div>
          <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: 4 }}>
            <div style={{ minWidth: 520 }}>
              <div style={{ display: 'flex', gap: 6, fontSize: 11, fontWeight: 'bold', color: '#888', marginTop: 6 }}>
                <div style={{ width: 130, flexShrink: 0 }}>Tanggal</div><div style={{ width: 110, flexShrink: 0 }}>Nominal</div><div style={{ flex: 1, minWidth: 160 }}>Barang</div><div style={{ width: 32, flexShrink: 0 }}></div>
              </div>
              {tambahItems.map((it, idx) => (
                <div key={idx} style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                  <input type="date" value={it.tanggal || ''} onChange={e => ubahTambahItem(idx, 'tanggal', e.target.value)} style={{ width: 130, flexShrink: 0, padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box', fontSize: 13 }} />
                  <input value={it.nominal} onChange={e => ubahTambahItem(idx, 'nominal', e.target.value)} placeholder="0" inputMode="decimal" style={{ width: 110, flexShrink: 0, padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box', fontSize: 14, textAlign: 'right' }} />
                  <input value={it.nama} onChange={e => ubahTambahItem(idx, 'nama', e.target.value)} placeholder={`Barang ${idx + 1} - cth: Shopping`} style={{ flex: 1, minWidth: 160, padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box', fontSize: 14 }} />
                  <button onClick={() => { if (tambahItems.length <= 1) { setTambahItems([{ nama: '', nominal: '', tanggal: '' }]); return } setTambahItems(prev => prev.filter((_, i) => i !== idx)) }} style={{ width: 32, flexShrink: 0, borderRadius: 8, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕</button>
                </div>
              ))}
            </div>
          </div>
          <button onClick={() => setTambahItems(prev => [...prev, { nama: '', nominal: '', tanggal: '' }])} style={{ marginTop: 8, padding: '8px 12px', borderRadius: 8, border: '1px dashed #2563eb', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer' }}>+ Tambah Barang</button>
          <div style={{ display: 'flex', justifyContent: 'space-between', background: '#fef9c3', padding: '10px 12px', borderRadius: 8, marginTop: 12 }}>
            <b style={{ fontSize: 14 }}>Total Nominal (otomatis)</b><b style={{ fontSize: 15 }}>{fmt(tambahTotal)}</b>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button onClick={simpanTambahMemo} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            <button onClick={() => setShowTambahMemo(false)} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      {/* ===== EDIT ===== */}
      {selectedMemo && (
        <div style={{ background: '#fff', padding: 14, borderRadius: 10, marginBottom: 12, border: '2px solid #2563eb' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <b style={{ fontSize: 15, color: '#2563eb' }}>Edit Memo</b>
            <button onClick={() => setSelectedMemo(null)} style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕ Tutup</button>
          </div>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 10 }}>Judul Memo</label>
          <input value={editJudul} onChange={e => setEditJudul(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', fontSize: 14 }} />
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Tanggal Jatuh Tempo</label>
          <input type="date" value={editDue} onChange={e => setEditDue(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', fontSize: 14 }} />
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: 'bold', cursor: 'pointer', marginBottom: 4 }}>
            <input type="checkbox" checked={editIngatkan} onChange={e => setEditIngatkan(e.target.checked)} style={{ width: 18, height: 18 }} /> Diingatkan sebelum jatuh tempo
          </label>
          {editIngatkan && (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', background: '#fef9c3', padding: '8px 10px', borderRadius: 8, marginBottom: 8 }}>
              <span style={{ fontSize: 13 }}>Ingatkan</span>
              <input type="number" min="1" max="365" value={editIngatkanHari} onChange={e => setEditIngatkanHari(e.target.value)} style={{ width: 64, padding: 8, borderRadius: 6, border: '1px solid #ddd', textAlign: 'center', fontWeight: 'bold' }} />
              <span style={{ fontSize: 13 }}>hari sebelumnya</span>
            </div>
          )}
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 8 }}>Isi Memo - per barang ada nominal-nya (boleh kosong, hanya judul saja juga bisa disimpan)</label>
          <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Geser ke kanan untuk lihat Nominal ▶</div>
          <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: 4 }}>
            <div style={{ minWidth: 520 }}>
              <div style={{ display: 'flex', gap: 6, fontSize: 11, fontWeight: 'bold', color: '#888', marginTop: 6 }}>
                <div style={{ width: 130, flexShrink: 0 }}>Tanggal</div><div style={{ width: 110, flexShrink: 0 }}>Nominal</div><div style={{ flex: 1, minWidth: 160 }}>Barang</div><div style={{ width: 32, flexShrink: 0 }}></div>
              </div>
              {editItems.map((it, idx) => (
                <div key={idx} style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                  <input type="date" value={it.tanggal || ''} onChange={e => ubahEditItem(idx, 'tanggal', e.target.value)} style={{ width: 130, flexShrink: 0, padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box', fontSize: 13 }} />
                  <input value={it.nominal} onChange={e => ubahEditItem(idx, 'nominal', e.target.value)} placeholder="0" inputMode="decimal" style={{ width: 110, flexShrink: 0, padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box', fontSize: 14, textAlign: 'right' }} />
                  <input value={it.nama} onChange={e => ubahEditItem(idx, 'nama', e.target.value)} placeholder={`Barang ${idx + 1}`} style={{ flex: 1, minWidth: 160, padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box', fontSize: 14 }} />
                  <button onClick={() => { if (editItems.length <= 1) { setEditItems([{ nama: '', nominal: '', tanggal: '' }]); return } setEditItems(prev => prev.filter((_, i) => i !== idx)) }} style={{ width: 32, flexShrink: 0, borderRadius: 8, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕</button>
                </div>
              ))}
            </div>
          </div>
          <button onClick={() => setEditItems(prev => [...prev, { nama: '', nominal: '', tanggal: '' }])} style={{ marginTop: 8, padding: '8px 12px', borderRadius: 8, border: '1px dashed #2563eb', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer' }}>+ Tambah Barang</button>
          <div style={{ display: 'flex', justifyContent: 'space-between', background: '#fef9c3', padding: '10px 12px', borderRadius: 8, marginTop: 12 }}>
            <b style={{ fontSize: 14 }}>Total Nominal (otomatis)</b><b style={{ fontSize: 15 }}>{fmt(editTotal)}</b>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button onClick={simpanEditMemo} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            <button onClick={hapusMemo} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>
            <button onClick={() => setSelectedMemo(null)} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      {/* ===== DAFTAR KARTU ===== */}
      {loading && <div style={{ padding: 12, textAlign: 'center', color: '#888', fontSize: 13 }}>Loading...</div>}
      {!loading && memos.length === 0 && <div style={{ padding: 12, textAlign: 'center', color: '#888', fontSize: 13, background: '#fff', borderRadius: 8, border: '1px solid #000' }}>Belum ada memo untuk toko ini.</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {memos.map((m, i) => {
          const due = m.jatuh_tempo || m.tanggal_jatuh_tempo || m.due_date
          const merah = isMerah(m)
          const sisa = sisaHari(m)
          const lines = isiList(m)
          const isDrag = dragId === m.id
          const isOver = dragOverId === m.id
          const adaNominal = nilai(m) > 0
          return (
            <div key={m.id}
              draggable
              onDragStart={() => mulaiDrag(m.id)}
              onDragOver={e => dragLewat(m.id, e)}
              onDragEnd={selesaiDrag}
              onTouchStart={() => tekanTahanMulai(m)}
              onTouchEnd={tekanTahanSelesai}
              onTouchMove={tekanTahanSelesai}
              style={{ background: selectedMemo?.id === m.id ? '#bfdbfe' : (i % 2 === 0 ? '#ffffff' : '#d9eefb'), border: isOver ? '2px dashed #2563eb' : '1px solid #000', borderRadius: 8, padding: '12px 14px', cursor: 'grab', opacity: isDrag ? 0.5 : 1, touchAction: 'pan-y' }}>
              <div onClick={() => bukaEditMemo(m)}>
                <div style={{ fontWeight: 'bold', fontSize: 16, color: '#2563eb', textTransform: 'uppercase', lineHeight: 1.3 }}>{m.judul || m.title || m.nama || '-'}</div>
                <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: 2 }}>
                  <div style={{ minWidth: 460 }}>
                    {lines.map((line, idx) => {
                      const p = pecahLine(line)
                      return (
                        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, fontSize: 15, lineHeight: 1.5, color: '#111', fontWeight: '600' }}>
                          {p.tanggal && <span style={{ width: 88, flexShrink: 0, fontSize: 13, color: '#2563eb', fontWeight: 'bold', whiteSpace: 'nowrap' }}>{fmtTgl(p.tanggal)}</span>}
                          {p.nominal && <span style={{ width: 110, flexShrink: 0, textAlign: 'right', whiteSpace: 'nowrap' }}>{p.nominal}</span>}
                          <span style={{ flex: 1, minWidth: 160 }}>• {p.nama}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
                {adaNominal && (
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 15, fontWeight: 'bold', marginTop: 4, borderTop: '1px dashed #ccc', paddingTop: 4 }}>
                    <span style={{ width: 88, flexShrink: 0, whiteSpace: 'nowrap' }}>Total:</span>
                    <span style={{ width: 110, flexShrink: 0, textAlign: 'right', whiteSpace: 'nowrap' }}>{fmtAngka(nilai(m))}</span>
                    <span style={{ flex: 1 }}></span>
                  </div>
                )}
                {due && <div style={{ fontSize: 13, fontWeight: 'bold', color: merah ? '#dc2626' : '#666', marginTop: 4 }}>📅 Jatuh tempo: {fmtTgl(due)}{sisa !== null && (sisa < 0 ? ` • Lewat ${Math.abs(sisa)} hari` : sisa === 0 ? ' • Hari ini!' : ` • ${sisa} hari lagi`)}</div>}
              </div>
            </div>
          )
        })}
      </div>
      {memos.length > 1 && <div style={{ fontSize: 11, color: '#888', textAlign: 'center', marginTop: 6 }}>Tekan tahan kartu memo lalu geser untuk ubah urutan.</div>}
    </div>
  )
}
