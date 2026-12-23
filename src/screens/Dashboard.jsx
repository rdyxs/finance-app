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
function fmtTgl(s) { if (!s) return '-'; return new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) }
function fmtTglJam(s) { if (!s) return '-'; const d = new Date(s); if (isNaN(d)) return '-'; return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) }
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
function errorKolomTidakAda(error) {
  if (!error) return false
  const m = String(error.message || error || '').toLowerCase()
  return m.includes('could not find') && m.includes('column')
}

export default function Dashboard({ user, tokoId, toko, onMenu }) {
  const [akuns, setAkuns] = useState([])
  const [saldoPerAkun, setSaldoPerAkun] = useState({})
  const [loading, setLoading] = useState(true)
  const [selectedAkun, setSelectedAkun] = useState(null)
  const [histori, setHistori] = useState([])
  const [kategoris, setKategoris] = useState({})
  const [kategorisList, setKategorisList] = useState([])
  const [loadingHistori, setLoadingHistori] = useState(false)
  const [filterHistori, setFilterHistori] = useState('semua')
  const [tampilanHistori, setTampilanHistori] = useState('daftar')
  const [periodeKategori, setPeriodeKategori] = useState('harian')
  const [kategoriFilter, setKategoriFilter] = useState([])
  const [memos, setMemos] = useState([])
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
  const [showFormTrx, setShowFormTrx] = useState(false)
  const [formJenis, setFormJenis] = useState('masuk')
  const [formAkun, setFormAkun] = useState('')
  const [formAkunTujuan, setFormAkunTujuan] = useState('')
  const [formKategori, setFormKategori] = useState('')
  const [formJumlah, setFormJumlah] = useState('')
  const [formKet, setFormKet] = useState('')
  const [formTanggal, setFormTanggal] = useState(() => new Date().toISOString().slice(0, 10))
  const [editTrxId, setEditTrxId] = useState(null)
  const [pemakaianBytes, setPemakaianBytes] = useState(0)
  const [cetakPilihan, setCetakPilihan] = useState('')
  const [showPeringatanBack, setShowPeringatanBack] = useState(false)
  const [mauKeluarBeneran, setMauKeluarBeneran] = useState(false)

  const tokoIdNum = tokoId ? Number(tokoId) : null
  const hariIni = new Date().toISOString().slice(0, 10)
  const semingguLalu = (() => { const d = new Date(); d.setDate(d.getDate() - 6); return d.toISOString().slice(0, 10) })()
  const [tglMulai, setTglMulai] = useState(semingguLalu)
  const [tglAkhir, setTglAkhir] = useState(hariIni)
  function fmtAngka(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
  function isAdminUser(u) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  const isAdmin = isAdminUser(user)
  const bolehAksesToko = isAdmin ? true : (user?.allowed_tokos || []).map(x => String(x)).includes(String(tokoIdNum))
  function memoMilikTokoIni(m) { return String(m.toko_id) === String(tokoIdNum) }
  function akunMilikTokoIni(id) { return akuns.some(a => String(a.id) === String(id)) }
  function transaksiMilikTokoIni(t) { return String(t.toko_id) === String(tokoIdNum) }
  function isPindah(t) { return String(t.keterangan || '').includes('[Pindah Dana]') }
  function namaAkun(id) { const a = akuns.find(x => String(x.id) === String(id)); return a ? kapital(a.nama || a.name || '') : '-' }
  const editTotal = editItems.reduce((s, it) => s + parseNominal(it.nominal), 0)
  const tambahTotal = tambahItems.reduce((s, it) => s + parseNominal(it.nominal), 0)
  const totalSaldo = akuns.reduce((s, a) => s + (saldoPerAkun[a.id] || 0), 0)
  const kodeTampil = kodeTokoOf(toko)
  const namaTokoKapital = kapital(toko?.nama || '')
  const namaUser = kapital(user?.nama || '')
  const hariTanggal = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
  const limitRaw = toko?.batas_mb ?? toko?.limit_mb ?? toko?.kapasitas_mb ?? toko?.batas_pemakaian_mb ?? toko?.max_storage_mb ?? null
  const tanpaBatas = !limitRaw || Number(limitRaw) <= 0 || toko?.tanpa_batas === true || toko?.unlimited === true
  const teksBatas = tanpaBatas ? '∞ (Tanpa Batas)' : `${Number(limitRaw)} MB`
  const pemakaianMB = (pemakaianBytes / (1024 * 1024)).toFixed(1)

  // ===== PERINGATAN BACK HP — SELALU AKTIF, TERMASUK SETELAH REFRESH =====
  useEffect(() => {
    function kunciBack() { window.history.pushState({ blokBack: true }, '', window.location.href) }
    kunciBack()
    const t = setTimeout(kunciBack, 300)
    window.addEventListener('load', kunciBack)
    window.addEventListener('focus', kunciBack)
    function tahanBack() {
      if (mauKeluarBeneran) return
      setShowPeringatanBack(true)
      window.history.pushState({ blokBack: true }, '', window.location.href)
    }
    window.addEventListener('popstate', tahanBack)
    return () => {
      clearTimeout(t)
      window.removeEventListener('load', kunciBack)
      window.removeEventListener('focus', kunciBack)
      window.removeEventListener('popstate', tahanBack)
    }
  }, [mauKeluarBeneran])
  useEffect(() => {
    function tanyaKeluar(e) { e.preventDefault(); e.returnValue = ''; return '' }
    window.addEventListener('beforeunload', tanyaKeluar)
    return () => window.removeEventListener('beforeunload', tanyaKeluar)
  }, [])
  function batalKeluar() {
    setShowPeringatanBack(false)
    window.history.pushState({ blokBack: true }, '', window.location.href)
  }
  function yakinKeluar() {
    setShowPeringatanBack(false)
    setShowFormTrx(false); setEditTrxId(null)
    setShowTambahMemo(false); setSelectedMemo(null)
    setSelectedAkun(null); setHistori([])
    setMauKeluarBeneran(true)
    setTimeout(() => { window.history.back() }, 80)
  }

  function namaAkunForm(id) { const a = akuns.find(x => String(x.id) === String(id)); return a ? kapital(a.nama) : '-' }
  function saldoAkunForm(akunId) { if (!akunId) return 0; return Number(saldoPerAkun[akunId]) || 0 }
  const saldoAsalForm = saldoAkunForm(formAkun)
  const saldoTujuanForm = saldoAkunForm(formAkunTujuan)
  const jumlahInputForm = parseNominal(formJumlah)
  const saldoTidakCukupForm = (formJenis === 'keluar' || formJenis === 'pindah') && formAkun && jumlahInputForm > 0 && jumlahInputForm > saldoAsalForm
  const ketPindahOtomatis = formJenis === 'pindah' && formAkun && formAkunTujuan ? `DARI ${namaAkunForm(formAkun)} KE ${namaAkunForm(formAkunTujuan)}` : ''
  function toggleKategoriFilter(kat) { setKategoriFilter(prev => prev.includes(kat) ? prev.filter(k => k !== kat) : [...prev, kat]) }

  async function load() {
    if (!tokoIdNum) { setAkuns([]); setMemos([]); setHistori([]); setLoading(false); return }
    setLoading(true)
    const [rAkun, rKat] = await Promise.all([
      supabase.from('akuns').select('*').eq('toko_id', tokoIdNum).order('created_at', { ascending: true }),
      supabase.from('kategoris').select('*').eq('toko_id', tokoIdNum).order('created_at', { ascending: true }),
    ])
    let akunData = rAkun.data || []
    if (rAkun.error) {
      const r2 = await supabase.from('akun').select('*').eq('toko_id', tokoIdNum).order('created_at', { ascending: true })
      akunData = r2.data || []
    }
    let katData = rKat.data || []
    if (rKat.error) {
      const r2 = await supabase.from('kategori').select('*').eq('toko_id', tokoIdNum).order('created_at', { ascending: true })
      katData = r2.data || []
    }
    setAkuns(akunData)
    setKategorisList(katData)
    const katMap = {}
    katData.forEach(k => { katMap[k.id] = k.nama || k.name || '' })
    setKategoris(katMap)
    const { data: trx } = await supabase.from('transaksis').select('*').eq('toko_id', tokoIdNum).order('tanggal', { ascending: true })
    let trxData = trx || []
    if (!trx) {
      const r2 = await supabase.from('transaksi').select('*').eq('toko_id', tokoIdNum).order('tanggal', { ascending: true })
      trxData = r2.data || []
    }
    const saldoMap = {}
    akunData.forEach(a => { saldoMap[a.id] = 0 })
    ;(trxData || []).forEach(t => {
      const akunId = t.akun_id
      const jumlah = parseNominal(t.nominal ?? t.jumlah ?? 0)
      const jenis = String(t.jenis || t.tipe || '').toLowerCase()
      if (jenis === 'masuk' || jenis === 'in' || jenis === 'pemasukan') saldoMap[akunId] += jumlah
      else if (jenis === 'keluar' || jenis === 'out' || jenis === 'pengeluaran') saldoMap[akunId] -= jumlah
    })
    setSaldoPerAkun(saldoMap)
    const { data: listMemo, error: eMemo } = await supabase.from('memos').select('*').eq('toko_id', tokoIdNum).order('urutan', { ascending: true }).order('created_at', { ascending: false })
    if (!eMemo) setMemos(listMemo || [])
    else { console.log('memo error', eMemo); setMemos([]) }
    const bytesPemakaian = JSON.stringify(trxData || []).length + JSON.stringify(listMemo || []).length + JSON.stringify(akunData || []).length + JSON.stringify(katData || []).length
    setPemakaianBytes(bytesPemakaian)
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
  async function muatHistoriUntuk(akunAtauSemua) {
    if (!bolehAksesToko) { setHistori([]); setLoadingHistori(false); return }
    setLoadingHistori(true)
    if (akunAtauSemua === 'semua') {
      const akunIds = akuns.map(a => a.id)
      if (akunIds.length === 0) { setHistori([]); setLoadingHistori(false); return }
      const { data } = await supabase.from('transaksis').select('*').in('akun_id', akunIds).eq('toko_id', tokoIdNum).order('tanggal', { ascending: true }).order('created_at', { ascending: true })
      setHistori(data || [])
    } else {
      if (!akunMilikTokoIni(akunAtauSemua.id)) { setHistori([]); setLoadingHistori(false); return }
      const { data } = await supabase.from('transaksis').select('*').eq('akun_id', akunAtauSemua.id).eq('toko_id', tokoIdNum).order('tanggal', { ascending: true }).order('created_at', { ascending: true })
      setHistori(data || [])
    }
    setLoadingHistori(false)
  }
  function bukaHistori(akun) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!akunMilikTokoIni(akun.id)) return alert('Akun ini bukan punya toko ini')
    setSelectedAkun(akun); setFilterHistori('semua'); setShowFormTrx(false); setEditTrxId(null)
    setFormJenis('masuk'); setFormAkun(''); setFormAkunTujuan(''); setFormKategori(''); setFormJumlah(''); setFormKet(''); setFormTanggal(hariIni)
    setTglMulai(semingguLalu); setTglAkhir(hariIni)
    muatHistoriUntuk(akun)
  }
  function bukaHistoriSemua() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    setSelectedAkun('semua'); setFilterHistori('semua'); setShowFormTrx(false); setEditTrxId(null)
    setFormJenis('masuk'); setFormAkun(''); setFormAkunTujuan(''); setFormKategori(''); setFormJumlah(''); setFormKet(''); setFormTanggal(hariIni)
    setTglMulai(semingguLalu); setTglAkhir(hariIni)
    muatHistoriUntuk('semua')
  }
  function gantiHistoriAkun(val) {
    if (val === 'semua') { bukaHistoriSemua(); return }
    const akun = akuns.find(a => String(a.id) === String(val))
    if (akun) bukaHistori(akun)
  }
  function bukaTransaksiSemua() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    setSelectedAkun('semua')
    setFilterHistori('semua')
    setTglMulai(semingguLalu)
    setTglAkhir(hariIni)
    muatHistoriUntuk('semua')
    setEditTrxId(null)
    setFormJenis('masuk')
    setFormAkun('')
    setFormAkunTujuan(''); setFormKategori(''); setFormJumlah(''); setFormKet(''); setFormTanggal(hariIni)
    setShowFormTrx(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function tutupHistori() { setSelectedAkun(null); setHistori([]) }

  // ===== FUNGSI TRANSAKSI — MASUK / KELUAR / PINDAH DANA (SUDAH DIKUNCI toko_id) =====
  function bukaTambahTrx() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    setEditTrxId(null)
    setFormJenis('masuk')
    setFormAkun('')
    setFormAkunTujuan(''); setFormKategori(''); setFormJumlah(''); setFormKet(''); setFormTanggal(hariIni)
    setShowFormTrx(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  useEffect(() => {
    function onHeaderTambah() { bukaTransaksiSemua() }
    window.addEventListener('dashboard-tambah-transaksi', onHeaderTambah)
    return () => window.removeEventListener('dashboard-tambah-transaksi', onHeaderTambah)
  }, [selectedAkun, akuns])
  function bukaEditTrx(t) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!transaksiMilikTokoIni(t)) return alert('Transaksi ini bukan punya toko ini')
    setEditTrxId(t.id)
    const j = isPindah(t) ? 'pindah' : String(t.jenis).toLowerCase()
    setFormJenis(j)
    setFormAkun(String(t.akun_id ?? t.akun ?? ''))
    setFormKategori(String(t.kategori_id ?? t.kategori ?? ''))
    setFormJumlah(parseNominal(String(nilai(t))).toLocaleString('id-ID'))
    setFormKet(isPindah(t) ? '' : kapital(String(t.keterangan || '').replace('[Pindah Dana] ', '')))
    setFormTanggal(String(t.tanggal || '').slice(0, 10) || hariIni)
    if (isPindah(t)) {
      const m = String(t.keterangan || '').match(/ke\s+(.+)$/i)
      if (m) {
        const tujuan = akuns.find(a => a.nama.toLowerCase() === m[1].trim().toLowerCase())
        if (tujuan) setFormAkunTujuan(String(tujuan.id))
      }
    } else setFormAkunTujuan('')
    setShowFormTrx(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function tutupFormTrx() { setShowFormTrx(false); setEditTrxId(null); setFormJumlah(''); setFormKet('') }
  async function simpanTransaksiDashboard(payload, isUpdate, idUpdate) {
    const payloadAman = { ...payload, toko_id: tokoIdNum }
    if (isUpdate) delete payloadAman.toko_id
    let res
    if (isUpdate) res = await supabase.from('transaksis').update(payloadAman).eq('id', idUpdate).eq('toko_id', tokoIdNum)
    else res = await supabase.from('transaksis').insert([payloadAman])
    if (!res.error) return res
    if (errorKolomTidakAda(res.error)) {
      const bersih = { ...payloadAman }
      delete bersih.created_by
      delete bersih.updated_by
      delete bersih.updated_user
      if (isUpdate) return await supabase.from('transaksis').update(bersih).eq('id', idUpdate).eq('toko_id', tokoIdNum)
      return await supabase.from('transaksis').insert([bersih])
    }
    return res
  }
  async function simpanTrx(e) {
    e?.preventDefault()
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    const jumlah = parseNominal(formJumlah)
    if (!formAkun) return alert('Pilih akun dulu')
    if (!jumlah || jumlah <= 0) return alert('Jumlah harus diisi & lebih dari 0')
    if (!tokoIdNum) return alert('Pilih toko dulu')
    if (!akunMilikTokoIni(formAkun)) return alert('Akun ini bukan punya toko ini')
    if (formJenis === 'pindah' && formAkunTujuan && !akunMilikTokoIni(formAkunTujuan)) return alert('Akun tujuan bukan punya toko ini')
    if (formJenis === 'keluar' || formJenis === 'pindah') {
      let saldoTersedia = saldoAkunForm(formAkun)
      if (editTrxId) {
        const tLama = histori.find(x => String(x.id) === String(editTrxId))
        if (tLama && String(tLama.akun_id) === String(formAkun) && String(tLama.jenis).toLowerCase() === 'keluar') saldoTersedia += nilai(tLama)
      }
      if (jumlah > saldoTersedia) return alert(`Saldo ${namaAkunForm(formAkun)} tidak cukup.\nSisa Saldo: ${fmt(saldoTersedia)}\nJumlah yang mau ${formJenis === 'pindah' ? 'dipindah' : 'dikeluarkan'}: ${fmt(jumlah)}`)
    }
    if (editTrxId) {
      const tLama = histori.find(x => String(x.id) === String(editTrxId))
      if (tLama && !transaksiMilikTokoIni(tLama)) return alert('Transaksi ini bukan punya toko ini')
    }
    const userName = kapital(user?.nama || user?.username || user?.name || user?.email || 'ADMIN')
    if (formJenis === 'pindah') {
      if (!formAkunTujuan) return alert('Pilih akun tujuan untuk Pindah Dana')
      if (String(formAkun) === String(formAkunTujuan)) return alert('Akun asal & tujuan tidak boleh sama')
      const ketPindah = `DARI ${namaAkunForm(formAkun)} KE ${namaAkunForm(formAkunTujuan)}`
      const ket = `[Pindah Dana] ${ketPindah}`
      if (editTrxId) {
        const { error } = await simpanTransaksiDashboard({ akun_id: Number(formAkun), jenis: 'keluar', jumlah, keterangan: ket, tanggal: formTanggal, kategori_id: null, updated_by: userName }, true, editTrxId)
        if (error) return alert(error.message)
        const adaPasangan = histori.some(x => String(x.keterangan || '') === ket && String(x.jenis).toLowerCase() === 'masuk' && String(x.akun_id) === String(formAkunTujuan) && Number(nilai(x)) === Number(jumlah) && String(x.id) !== String(editTrxId))
        if (!adaPasangan) {
          const { error: e2 } = await simpanTransaksiDashboard({ akun_id: Number(formAkunTujuan), jenis: 'masuk', jumlah, keterangan: ket, tanggal: formTanggal, kategori_id: null, toko_id: tokoIdNum, created_by: userName, updated_by: userName }, false)
          if (e2) return alert('Pasangan masuk gagal: ' + e2.message)
        }
      } else {
        const { error: e1 } = await simpanTransaksiDashboard({ akun_id: Number(formAkun), jenis: 'keluar', jumlah, keterangan: ket, tanggal: formTanggal, kategori_id: null, toko_id: tokoIdNum, created_by: userName, updated_by: userName }, false)
        if (e1) return alert(e1.message)
        const { error: e2 } = await simpanTransaksiDashboard({ akun_id: Number(formAkunTujuan), jenis: 'masuk', jumlah, keterangan: ket, tanggal: formTanggal, kategori_id: null, toko_id: tokoIdNum, created_by: userName, updated_by: userName }, false)
        if (e2) return alert('Pindah Dana TIDAK LENGKAP — uang keluar sudah ke-save, tapi masuk gagal: ' + e2.message + '\nJangan tutup, screenshot error ini.')
      }
    } else {
      const payload = { akun_id: Number(formAkun), jenis: formJenis, jumlah, keterangan: kapital(formKet.trim() || '-'), tanggal: formTanggal, kategori_id: formKategori ? Number(formKategori) : null, updated_by: userName }
      if (editTrxId) {
        const { error } = await simpanTransaksiDashboard(payload, true, editTrxId)
        if (error) return alert(error.message)
      } else {
        const { error } = await simpanTransaksiDashboard({ ...payload, toko_id: tokoIdNum, created_by: userName }, false)
        if (error) return alert(error.message)
      }
    }
    tutupFormTrx()
    if (selectedAkun === 'semua') muatHistoriUntuk('semua')
    else if (selectedAkun) muatHistoriUntuk(selectedAkun)
    load()
  }
  async function hapusTrxDariFormEdit() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    const t = histori.find(x => String(x.id) === String(editTrxId))
    if (!t) { tutupFormTrx(); return }
    if (!transaksiMilikTokoIni(t)) return alert('Transaksi ini bukan punya toko ini')
    if (!confirm(`Hapus transaksi "${t.keterangan || '-'}" (${fmt(nilai(t))})?`)) return
    const { error } = await supabase.from('transaksis').delete().eq('id', t.id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    tutupFormTrx()
    if (selectedAkun === 'semua') muatHistoriUntuk('semua')
    else if (selectedAkun) muatHistoriUntuk(selectedAkun)
    load()
  }

  // ===== PERHITUNGAN HISTORI =====
  const isSemua = selectedAkun === 'semua'
  const saldoAwalHistori = histori.filter(t => String(t.tanggal || '').slice(0, 10) < tglMulai).reduce((s, t) => {
    const j = nilai(t)
    return s + (String(t.jenis).toLowerCase() === 'masuk' ? j : -j)
  }, 0)
  const historiFilter = histori.filter(t => {
    const tgl = String(t.tanggal || '').slice(0, 10)
    if (tglMulai && tgl < tglMulai) return false
    if (tglAkhir && tgl > tglAkhir) return false
    if (filterHistori === 'masuk') return String(t.jenis).toLowerCase() === 'masuk' && !isPindah(t)
    if (filterHistori === 'keluar') return String(t.jenis).toLowerCase() === 'keluar' && !isPindah(t)
    if (filterHistori === 'pindah') return isPindah(t)
    return true
  })
  let saldoJalan = saldoAwalHistori
  const historiDenganSaldo = historiFilter.map(t => {
    const jumlah = nilai(t)
    const jenis = String(t.jenis ?? t.tipe ?? t.type ?? '').toLowerCase()
    const masuk = (jenis === 'masuk' || jenis === 'in' || jenis === 'pemasukan') ? jumlah : 0
    const keluar = (jenis === 'keluar' || jenis === 'out' || jenis === 'pengeluaran') ? jumlah : 0
    saldoJalan += masuk - keluar
    return { ...t, masuk, keluar, saldoJalan }
  })
  const historiDenganSaldoDesc = [...historiDenganSaldo].reverse()

  function namaKategoriById(id) { if (!id) return '-'; return kategoris[id] || '-' }
  function labelPeriodeKategori(tanggalStr) {
    if (!tanggalStr) return '-'
    const d = new Date(String(tanggalStr).slice(0, 10) + 'T00:00:00')
    if (periodeKategori === 'harian') return d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })
    if (periodeKategori === 'mingguan') {
      const senin = new Date(d)
      const day = d.getDay() === 0 ? 7 : d.getDay()
      senin.setDate(d.getDate() - (day - 1))
      const minggu = new Date(senin); minggu.setDate(senin.getDate() + 6)
      const f = (x) => x.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })
      return `${f(senin)} - ${f(minggu)} ${d.getFullYear()}`
    }
    if (periodeKategori === 'bulanan') return d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })
    return String(d.getFullYear())
  }
  function kunciPeriodeKategori(tanggalStr) {
    if (!tanggalStr) return ''
    const d = new Date(String(tanggalStr).slice(0, 10) + 'T00:00:00')
    if (periodeKategori === 'harian') return String(tanggalStr).slice(0, 10)
    if (periodeKategori === 'mingguan') {
      const senin = new Date(d)
      const day = d.getDay() === 0 ? 7 : d.getDay()
      senin.setDate(d.getDate() - (day - 1))
      return senin.toISOString().slice(0, 10)
    }
    if (periodeKategori === 'bulanan') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    return String(d.getFullYear())
  }
  const pivot = (() => {
    const periodeMap = new Map()
    const katMasukSet = new Set()
    const katKeluarSet = new Set()
    const data = {}
    historiFilter.forEach(t => {
      if (isPindah(t)) return
      const kat = namaKategoriById(t.kategori_id ?? t.kategori)
      const tgl = String(t.tanggal || '').slice(0, 10)
      const pk = kunciPeriodeKategori(tgl)
      if (!periodeMap.has(pk)) periodeMap.set(pk, labelPeriodeKategori(tgl))
      const jenis = String(t.jenis).toLowerCase()
      const j = nilai(t)
      if (jenis === 'masuk') katMasukSet.add(kat)
      else katKeluarSet.add(kat)
      const key = kat + '||' + pk + '||' + jenis
      data[key] = (data[key] || 0) + j
    })
    const periodes = Array.from(periodeMap.entries()).sort((a, b) => String(a[0]).localeCompare(String(b[0])))
    const semuaKat = Array.from(new Set([...katMasukSet, ...katKeluarSet])).sort()
    const katMasuk = Array.from(katMasukSet).sort().filter(k => kategoriFilter.length === 0 || kategoriFilter.includes(k))
    const katKeluar = Array.from(katKeluarSet).sort().filter(k => kategoriFilter.length === 0 || kategoriFilter.includes(k))
    const get = (kat, pk, jenis) => data[kat + '||' + pk + '||' + jenis] || 0
    const totalMasukPer = periodes.map(([pk]) => katMasuk.reduce((s, k) => s + get(k, pk, 'masuk'), 0))
    const totalKeluarPer = periodes.map(([pk]) => katKeluar.reduce((s, k) => s + get(k, pk, 'keluar'), 0))
    const selisihPer = totalMasukPer.map((v, i) => v - totalKeluarPer[i])
    const totalMasukAll = totalMasukPer.reduce((s, v) => s + v, 0)
    const totalKeluarAll = totalKeluarPer.reduce((s, v) => s + v, 0)
    return { periodes, katMasuk, katKeluar, semuaKat, get, totalMasukPer, totalKeluarPer, selisihPer, totalMasukAll, totalKeluarAll }
  })()

  function judulCetak() {
    if (tampilanHistori === 'daftar') return 'Daftar Transaksi'
    if (tampilanHistori === 'kategori') return 'Kategori'
    return 'Rekening Koran'
  }
  function barisRekening() {
    return historiDenganSaldo.map(t => {
      const kat = isPindah(t) ? '---' : (kategoris[t.kategori_id ?? t.kategori] || t.kategori_nama || t.kategori || '-')
      return { tanggal: fmtTgl(t.tanggal), masuk: t.masuk ? fmtAngka(t.masuk) : '-', keluar: t.keluar ? fmtAngka(t.keluar) : '-', saldo: fmtAngka(t.saldoJalan), keterangan: String(t.keterangan || '-').replace('[Pindah Dana] ', ''), akun: namaAkun(t.akun_id), kategori: kat, dibuat: fmtTglJam(t.updated_at || t.created_at), user: t.updated_by || t.created_by || '-' }
    })
  }
  function barisDaftar() {
    return historiDenganSaldoDesc.map(t => {
      const isMasuk = String(t.jenis).toLowerCase() === 'masuk'
      const kat = isPindah(t) ? '---' : (kategoris[t.kategori_id ?? t.kategori] || t.kategori_nama || t.kategori || '-')
      return { tanggal: fmtTgl(t.tanggal), akun: namaAkun(t.akun_id), kategori: kat, keterangan: String(t.keterangan || '-').replace('[Pindah Dana] ', ''), user: t.updated_by || t.created_by || '-', waktu: fmtTglJam(t.updated_at || t.created_at), jumlah: (isMasuk ? '+ ' : '- ') + fmtAngka(nilai(t)), saldo: fmtAngka(t.saldoJalan) }
    })
  }
  function cetakPDF() {
    let head = '', rows = ''
    if (tampilanHistori === 'daftar') {
      head = '<th>Tanggal</th><th>Akun</th><th>Kategori</th><th>Keterangan</th><th>User</th><th>Waktu</th><th>Jumlah</th><th>Saldo</th>'
      rows = barisDaftar().map(r => `<tr><td>${r.tanggal}</td><td>${r.akun}</td><td>${r.kategori}</td><td>${r.keterangan}</td><td>${r.user}</td><td>${r.waktu}</td><td style="text-align:right">${r.jumlah}</td><td style="text-align:right"><b>${r.saldo}</b></td></tr>`).join('')
    } else if (tampilanHistori === 'kategori') {
      head = `<th>Kategori</th>${pivot.periodes.map(([, label]) => `<th>${label}</th>`).join('')}<th>Total</th>`
      const rowKat = (kat, jenis, warna) => `<tr><td><b>${kat}</b></td>${pivot.periodes.map(([pk]) => { const v = pivot.get(kat, pk, jenis); return `<td style="text-align:right;color:${warna}">${v ? fmtAngka(v) : '-'}</td>` }).join('')}<td style="text-align:right"><b>${fmtAngka(pivot.periodes.reduce((s, [pk]) => s + pivot.get(kat, pk, jenis), 0))}</b></td></tr>`
      const rowTotal = (label, arr, bg) => `<tr style="background:${bg}"><td><b>${label}</b></td>${arr.map(v => `<td style="text-align:right">${v ? fmtAngka(v) : '-'}</td>`).join('')}<td style="text-align:right"><b>${fmtAngka(arr.reduce((s, v) => s + v, 0))}</b></td></tr>`
      rows = pivot.katMasuk.map(k => rowKat(k, 'masuk', '#16a34a')).join('') + rowTotal('Total Masuk', pivot.totalMasukPer, '#dcfce7') + pivot.katKeluar.map(k => rowKat(k, 'keluar', '#dc2626')).join('') + rowTotal('Total Keluar', pivot.totalKeluarPer, '#fee2e2') + rowTotal('Selisih', pivot.selisihPer, '#fef9c3')
    } else {
      head = '<th>Tanggal</th><th>Masuk</th><th>Keluar</th><th>Saldo</th><th>Keterangan</th><th>Akun</th><th>Kategori</th><th>Tanggal Dibuat</th><th>User</th>'
      rows = barisRekening().map(r => `<tr><td>${r.tanggal}</td><td style="text-align:right">${r.masuk}</td><td style="text-align:right">${r.keluar}</td><td style="text-align:right"><b>${r.saldo}</b></td><td>${r.keterangan}</td><td>${r.akun}</td><td>${r.kategori}</td><td>${r.dibuat}</td><td>${r.user}</td></tr>`).join('')
    }
    const w = window.open('', '_blank')
    w.document.write(`<html><head><title>${judulCetak()} - ${namaTokoKapital}</title><style>body{font-family:sans-serif;padding:16px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #000;padding:6px 8px}th{background:#ffff00}h3{margin:0}p{font-size:12px;color:#555}</style></head><body><h3>${kodeTampil} ${namaTokoKapital} — ${judulCetak()}</h3><p>Periode: ${fmtTgl(tglMulai)} s/d ${fmtTgl(tglAkhir)} • Pemakaian: ${pemakaianMB} MB / ${teksBatas} • Dicetak: ${new Date().toLocaleString('id-ID')}</p><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table><script>window.onload=()=>window.print()</script></body></html>`)
    w.document.close()
  }
  function downloadExcel() {
    let header = [], lines = []
    if (tampilanHistori === 'daftar') {
      header = ['Tanggal', 'Akun', 'Kategori', 'Keterangan', 'User', 'Waktu', 'Jumlah', 'Saldo']
      lines = barisDaftar().map(r => [r.tanggal, r.akun, r.kategori, `"${String(r.keterangan).replace(/"/g, '""')}"`, r.user, r.waktu, r.jumlah, r.saldo].join(','))
    } else if (tampilanHistori === 'kategori') {
      header = ['Kategori', ...pivot.periodes.map(([, label]) => label), 'Total']
      const rowKat = (kat, jenis) => [kat, ...pivot.periodes.map(([pk]) => { const v = pivot.get(kat, pk, jenis); return v ? fmtAngka(v) : '-' }), fmtAngka(pivot.periodes.reduce((s, [pk]) => s + pivot.get(kat, pk, jenis), 0))].join(',')
      const rowTotal = (label, arr) => [label, ...arr.map(v => v ? fmtAngka(v) : '-'), fmtAngka(arr.reduce((s, v) => s + v, 0))].join(',')
      lines = [...pivot.katMasuk.map(k => rowKat(k, 'masuk')), rowTotal('Total Masuk', pivot.totalMasukPer), ...pivot.katKeluar.map(k => rowKat(k, 'keluar')), rowTotal('Total Keluar', pivot.totalKeluarPer), rowTotal('Selisih', pivot.selisihPer)]
    } else {
      header = ['Tanggal', 'Masuk', 'Keluar', 'Saldo', 'Keterangan', 'Akun', 'Kategori', 'Tanggal Dibuat', 'User']
      lines = barisRekening().map(r => [r.tanggal, r.masuk, r.keluar, r.saldo, `"${String(r.keterangan).replace(/"/g, '""')}"`, r.akun, r.kategori, r.dibuat, r.user].join(','))
    }
    const csv = '\ufeff' + [header.join(','), ...lines].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${judulCetak()}-${namaTokoKapital}-${tglMulai}-sd-${tglAkhir}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  function downloadGambar() {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    const W = 1100
    const judul = `${kodeTampil} ${namaTokoKapital} — ${judulCetak()}`
    const sub = `Periode: ${fmtTgl(tglMulai)} s/d ${fmtTgl(tglAkhir)} • Dicetak: ${new Date().toLocaleString('id-ID')}`
    let cols = [], rows = []
    if (tampilanHistori === 'daftar') {
      cols = ['Tanggal', 'Akun', 'Kategori', 'Keterangan', 'Jumlah', 'Saldo']
      rows = barisDaftar().map(r => [r.tanggal, r.akun, r.kategori, r.keterangan, r.jumlah, r.saldo])
    } else if (tampilanHistori === 'kategori') {
      cols = ['Kategori', ...pivot.periodes.map(([, l]) => l), 'Total']
      const rowKat = (kat, jenis) => [kat, ...pivot.periodes.map(([pk]) => { const v = pivot.get(kat, pk, jenis); return v ? fmtAngka(v) : '-' }), fmtAngka(pivot.periodes.reduce((s, [pk]) => s + pivot.get(kat, pk, jenis), 0))]
      const rowTotal = (label, arr) => [label, ...arr.map(v => v ? fmtAngka(v) : '-'), fmtAngka(arr.reduce((s, v) => s + v, 0))]
      rows = [...pivot.katMasuk.map(k => rowKat(k, 'masuk')), rowTotal('Total Masuk', pivot.totalMasukPer), ...pivot.katKeluar.map(k => rowKat(k, 'keluar')), rowTotal('Total Keluar', pivot.totalKeluarPer), rowTotal('Selisih', pivot.selisihPer)]
    } else {
      cols = ['Tanggal', 'Masuk', 'Keluar', 'Saldo', 'Keterangan', 'Akun', 'Kategori']
      rows = barisRekening().map(r => [r.tanggal, r.masuk, r.keluar, r.saldo, r.keterangan, r.akun, r.kategori])
    }
    const rowH = 34, headH = 70
    canvas.width = W
    canvas.height = headH + rowH * (rows.length + 1) + 20
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, canvas.height)
    ctx.fillStyle = '#000'; ctx.font = 'bold 22px sans-serif'; ctx.fillText(judul, 16, 32)
    ctx.font = '14px sans-serif'; ctx.fillStyle = '#555'; ctx.fillText(sub, 16, 56)
    const colW = W / cols.length
    ctx.fillStyle = '#ffff00'; ctx.fillRect(0, headH, W, rowH)
    ctx.fillStyle = '#000'; ctx.font = 'bold 14px sans-serif'
    cols.forEach((c, i) => ctx.fillText(String(c).slice(0, 22), 8 + i * colW, headH + 22))
    ctx.font = '14px sans-serif'
    rows.forEach((row, ri) => {
      const y = headH + rowH * (ri + 1)
      if (ri % 2 === 1) { ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, y, W, rowH) }
      ctx.fillStyle = '#000'
      row.forEach((cell, ci) => ctx.fillText(String(cell ?? '-').slice(0, 28), 8 + ci * colW, y + 22))
      ctx.strokeStyle = '#ddd'; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke()
    })
    const a = document.createElement('a')
    a.href = canvas.toDataURL('image/png')
    a.download = `${judulCetak()}-${namaTokoKapital}-${tglMulai}-sd-${tglAkhir}.png`
    a.click()
  }
  function pilihCetak(val) {
    setCetakPilihan('')
    if (val === 'pdf') cetakPDF()
    if (val === 'excel') downloadExcel()
    if (val === 'gambar') downloadGambar()
  }

  const modalBack = showPeringatanBack ? (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: '#fff', borderRadius: 14, padding: 20, maxWidth: 360, width: '100%', textAlign: 'center' }}>
        <div style={{ fontSize: 36 }}>⚠️</div>
        <b style={{ fontSize: 17, display: 'block', marginTop: 6 }}>Apakah Anda yakin ingin keluar?</b>
        <div style={{ fontSize: 14, color: '#555', marginTop: 6, lineHeight: 1.5 }}>Data yang belum disimpan akan hilang.</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button onClick={batalKeluar} style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          <button onClick={yakinKeluar} style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', background: '#fee2e2', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Keluar</button>
        </div>
      </div>
    </div>
  ) : null

  if (!bolehAksesToko && tokoIdNum) {
    return (
      <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', textAlign: 'center' }}>
        {modalBack}
        <b style={{ fontSize: 15 }}>Kamu tidak punya akses ke toko ini</b>
        <div style={{ fontSize: 13, color: '#888', marginTop: 6 }}>Silakan pilih toko lain atau hubungi Admin.</div>
      </div>
    )
  }
  if (loading) return <div style={{ padding: 16, textAlign: 'center', color: '#888' }}>Memuat...{modalBack}</div>

  if (selectedAkun) {
    return (
      <div style={{ padding: 16, maxWidth: 960, margin: '0 auto' }}>
        {modalBack}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <span style={{ fontSize: 20, fontWeight: '900', color: '#2563eb', letterSpacing: 2, lineHeight: 1, border: '2px solid #2563eb', borderRadius: 8, padding: '4px 10px', background: '#eef2ff' }}>{kodeTampil}</span>
          <span style={{ fontSize: 13, fontWeight: 'bold', textTransform: 'uppercase' }}>{namaTokoKapital}</span>
          <span style={{ fontSize: 12, color: '#888' }}>Pemakaian: {pemakaianMB} MB / {teksBatas}</span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginBottom: 10, flexWrap: 'wrap' }}>
          <div><label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Tanggal Mulai</label><input type="date" value={tglMulai} onChange={e => setTglMulai(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }} /></div>
          <div style={{ paddingBottom: 8, fontWeight: 'bold' }}>s/d</div>
          <div><label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Tanggal Akhir</label><input type="date" value={tglAkhir} onChange={e => setTglAkhir(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }} /></div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
          <select value={isSemua ? 'semua' : String(selectedAkun.id)} onChange={e => gantiHistoriAkun(e.target.value)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>
            <option value="semua">Semua Akun</option>
            {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
          </select>
          <select value={tampilanHistori} onChange={e => setTampilanHistori(e.target.value)} title="Pilih tampilan tabel" style={{ padding: '8px 10px', borderRadius: 8, border: '2px solid #2563eb', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer' }}>
            <option value="daftar">Daftar Transaksi</option>
            <option value="rekening">Rekening Koran</option>
            <option value="kategori">Kategori</option>
          </select>
          <select value={cetakPilihan} onChange={e => pilihCetak(e.target.value)} title="Cetak / Download tampilan yang sedang dipilih" style={{ padding: '8px 10px', borderRadius: 8, border: '2px solid #dc2626', background: '#fef2f2', color: '#dc2626', fontWeight: 'bold', cursor: 'pointer' }}>
            <option value="">🖨️ Cetak / Download</option>
            <option value="pdf">🖨️ Cetak PDF</option>
            <option value="excel">📊 Download Excel</option>
            <option value="gambar">🖼️ Download Gambar</option>
          </select>
          <span style={{ fontSize: 12, color: '#888' }}>{historiDenganSaldo.length} transaksi</span>
        </div>
        <button onClick={bukaTambahTrx} style={{ width: '100%', padding: 12, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer', marginBottom: 12 }}>+ Tambah Transaksi</button>
        {showFormTrx && (
          <form onSubmit={simpanTrx} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
            <b>{editTrxId ? 'Edit Transaksi' : 'Tambah Transaksi'}</b>
            <div style={{ display: 'flex', gap: 6 }}>
              {['masuk', 'keluar', 'pindah'].map(j => (
                <button key={j} type="button" onClick={() => { setFormJenis(j); setFormKet('') }} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: formJenis === j ? '#2563eb' : '#f3f4f6', color: formJenis === j ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer', textTransform: 'uppercase' }}>{j === 'pindah' ? 'Pindah Dana' : j}</button>
              ))}
            </div>
            <b style={{ fontSize: 14 }}>Akun{formJenis === 'pindah' ? ' Asal' : ''}</b>
            <select value={formAkun} onChange={e => setFormAkun(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>
              <option value="">Pilih Akun</option>
              {akuns.map(a => <option key={a.id} value={a.id}>{kapital(a.nama)} — Sisa Saldo: {fmtAngka(Number(saldoPerAkun[a.id]) || 0)}</option>)}
            </select>
            {formAkun && <div style={{ fontSize: 13, fontWeight: 'bold', color: saldoAsalForm < 0 ? '#dc2626' : '#16a34a', marginTop: -6 }}>Sisa Saldo {namaAkunForm(formAkun)}: {fmtAngka(saldoAsalForm)}</div>}
            <b style={{ fontSize: 14 }}>Tanggal</b>
            <input type="date" value={formTanggal} onChange={e => setFormTanggal(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
            {formJenis === 'pindah' && (
              <>
                <b style={{ fontSize: 14 }}>Akun Tujuan</b>
                <select value={formAkunTujuan} onChange={e => setFormAkunTujuan(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>
                  <option value="">Pilih Akun Tujuan</option>
                  {akuns.map(a => <option key={a.id} value={a.id}>{kapital(a.nama)} — Sisa Saldo: {fmtAngka(Number(saldoPerAkun[a.id]) || 0)}</option>)}
                </select>
                {formAkunTujuan && <div style={{ fontSize: 13, fontWeight: 'bold', color: saldoTujuanForm < 0 ? '#dc2626' : '#16a34a', marginTop: -6 }}>Sisa Saldo {namaAkunForm(formAkunTujuan)}: {fmtAngka(saldoTujuanForm)}</div>}
              </>
            )}
            <b style={{ fontSize: 14 }}>Jumlah</b>
            <input value={formJumlah} onChange={e => { if (/^[0-9.,]*$/.test(e.target.value)) setFormJumlah(formatKetik(e.target.value)) }} placeholder="0" inputMode="decimal" style={{ padding: 12, borderRadius: 8, border: saldoTidakCukupForm ? '2px solid #dc2626' : '1px solid #ddd', textAlign: 'right' }} />
            {saldoTidakCukupForm && <div style={{ fontSize: 12, fontWeight: 'bold', color: '#dc2626', marginTop: -6 }}>⚠️ Jumlah melebihi Sisa Saldo {namaAkunForm(formAkun)} ({fmtAngka(saldoAsalForm)}). {formJenis === 'pindah' ? 'Pindah Dana' : 'Pengeluaran'} tidak bisa melebihi saldo.</div>}
            <b style={{ fontSize: 14 }}>Keterangan</b>
            {formJenis === 'pindah' ? (
              <input value={ketPindahOtomatis || 'PILIH AKUN ASAL & AKUN TUJUAN DULU'} disabled style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', background: '#f3f4f6', fontWeight: 'bold', textTransform: 'uppercase' }} />
            ) : (
              <input value={formKet} onChange={e => setFormKet(kapital(e.target.value))} placeholder="Keterangan" style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', textTransform: 'uppercase' }} />
            )}
            <b style={{ fontSize: 14 }}>Kategori</b>
            {formJenis === 'pindah' ? (
              <input value="----" disabled style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', background: '#f3f4f6', fontWeight: 'bold', textAlign: 'center' }} />
            ) : (
              <select value={formKategori} onChange={e => setFormKategori(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>
                <option value="">Tanpa Kategori</option>
                {kategorisList.map(k => <option key={k.id} value={k.id}>{kapital(k.nama || k.name)}</option>)}
              </select>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: saldoTidakCukupForm ? '#94a3b8' : '#16a34a', color: '#fff', fontWeight: 'bold', cursor: saldoTidakCukupForm ? 'not-allowed' : 'pointer' }}>Simpan</button>
              {editTrxId && <button type="button" onClick={hapusTrxDariFormEdit} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>}
              <button type="button" onClick={tutupFormTrx} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
            </div>
          </form>
        )}
        {tampilanHistori === 'daftar' && (
          <div id="tabel-daftar" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {loadingHistori && <div style={{ textAlign: 'center', color: '#888', padding: 12 }}>Loading...</div>}
            {!loadingHistori && historiDenganSaldoDesc.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada transaksi di rentang tanggal ini.</div>}
            {historiDenganSaldoDesc.map(t => {
              const isMasuk = String(t.jenis).toLowerCase() === 'masuk'
              const kat = isPindah(t) ? '---' : (kategoris[t.kategori_id ?? t.kategori] || t.kategori_nama || t.kategori || '-')
              const ket = String(t.keterangan || '-').replace('[Pindah Dana] ', '')
              const userUpdate = t.updated_by || t.created_by || '-'
              const tglUpdate = fmtTglJam(t.updated_at || t.created_at)
              return (
                <div key={t.id} onClick={() => bukaEditTrx(t)} style={{ background: '#fff', padding: '12px 14px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, cursor: 'pointer', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 'bold' }}>{fmtTgl(t.tanggal)} • {namaAkun(t.akun_id)}</div>
                    <div style={{ fontSize: 14, fontWeight: 'bold', marginTop: 2 }}>{kat} • {ket}</div>
                    <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>{userUpdate} • {tglUpdate}</div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <b style={{ fontSize: 15, color: isMasuk ? '#16a34a' : '#dc2626' }}>{isMasuk ? '+ ' : '- '}{fmtAngka(nilai(t))}</b>
                    <div style={{ fontSize: 15, fontWeight: 'bold', color: '#2563eb', marginTop: 2, whiteSpace: 'nowrap' }}>Saldo: {fmtAngka(t.saldoJalan)}</div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        {tampilanHistori === 'rekening' && (
          <div id="tabel-rekening" style={{ background: '#fff', borderRadius: 8, overflow: 'auto', border: '2px solid #000' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 860 }}>
              <thead><tr style={{ background: '#ffff00' }}>
                <th style={{ padding: '6px 8px', border: '2px solid #000', textAlign: 'left', whiteSpace: 'nowrap' }}>Tanggal</th>
                <th style={{ padding: '6px 8px', border: '2px solid #000', textAlign: 'right', whiteSpace: 'nowrap' }}>Masuk</th>
                <th style={{ padding: '6px 8px', border: '2px solid #000', textAlign: 'right', whiteSpace: 'nowrap' }}>Keluar</th>
                <th style={{ padding: '6px 8px', border: '2px solid #000', textAlign: 'right', whiteSpace: 'nowrap' }}>Saldo</th>
                <th style={{ padding: '6px 8px', border: '2px solid #000', textAlign: 'left' }}>Keterangan</th>
                <th style={{ padding: '6px 8px', border: '2px solid #000', textAlign: 'left' }}>Akun</th>
                <th style={{ padding: '6px 8px', border: '2px solid #000', textAlign: 'left' }}>Kategori</th>
                <th style={{ padding: '6px 8px', border: '2px solid #000', textAlign: 'left', whiteSpace: 'nowrap' }}>Tanggal Dibuat</th>
                <th style={{ padding: '6px 8px', border: '2px solid #000', textAlign: 'left', whiteSpace: 'nowrap' }}>User</th>
              </tr></thead>
              <tbody>
                {historiDenganSaldo.map((t, i) => {
                  const kat = isPindah(t) ? '---' : (kategoris[t.kategori_id ?? t.kategori] || t.kategori_nama || t.kategori || '-')
                  return (
                    <tr key={t.id} onClick={() => bukaEditTrx(t)} style={{ background: i % 2 === 0 ? '#fff' : '#f8fafc', cursor: 'pointer' }}>
                      <td style={{ padding: '6px 8px', border: '1px solid #000', whiteSpace: 'nowrap' }}>{fmtTgl(t.tanggal ?? t.tgl ?? t.created_at)}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'right' }}>{t.masuk ? fmtAngka(t.masuk) : '-'}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'right' }}>{t.keluar ? fmtAngka(t.keluar) : '-'}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #000', textAlign: 'right', fontWeight: 'bold' }}>{fmtAngka(t.saldoJalan)}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #000' }}>{String(t.keterangan || '-').replace('[Pindah Dana] ', '')}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #000', fontWeight: 'bold' }}>{namaAkun(t.akun_id)}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #000' }}>{kat}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #000', whiteSpace: 'nowrap' }}>{fmtTglJam(t.updated_at || t.created_at)}</td>
                      <td style={{ padding: '6px 8px', border: '1px solid #000', whiteSpace: 'nowrap' }}>{t.updated_by || t.created_by || '-'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {tampilanHistori === 'kategori' && (
          <>
            <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
              {[
                { v: 'harian', label: '📅 Hari' },
                { v: 'mingguan', label: '📆 Minggu' },
                { v: 'bulanan', label: '🗓️ Bulan' },
                { v: 'tahunan', label: '📊 Tahun' },
              ].map(p => (
                <button key={p.v} onClick={() => setPeriodeKategori(p.v)} style={{ flex: 1, padding: '10px 4px', borderRadius: 8, border: 'none', background: periodeKategori === p.v ? '#2563eb' : '#f3f4f6', color: periodeKategori === p.v ? '#fff' : '#000', fontWeight: 'bold', fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap' }}>{p.label}</button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 10, overflowX: 'auto', paddingBottom: 4, WebkitOverflowScrolling: 'touch' }}>
              <button onClick={() => setKategoriFilter([])} style={{ flexShrink: 0, padding: '7px 12px', borderRadius: 999, border: kategoriFilter.length === 0 ? '2px solid #2563eb' : '1px solid #ddd', background: kategoriFilter.length === 0 ? '#2563eb' : '#fff', color: kategoriFilter.length === 0 ? '#fff' : '#000', fontWeight: 'bold', fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap' }}>Semua Kategori</button>
              {pivot.semuaKat.map(kat => {
                const aktif = kategoriFilter.includes(kat)
                return (
                  <button key={kat} onClick={() => toggleKategoriFilter(kat)} style={{ flexShrink: 0, padding: '7px 12px', borderRadius: 999, border: aktif ? '2px solid #2563eb' : '1px solid #ddd', background: aktif ? '#dbeafe' : '#fff', color: aktif ? '#1e40af' : '#000', fontWeight: aktif ? 'bold' : 'normal', fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap' }}>{aktif ? '✓ ' : ''}{kat}</button>
                )
              })}
            </div>
            <div id="tabel-kategori" style={{ background: '#fff', borderRadius: 8, overflowX: 'auto', overflowY: 'hidden', border: '2px solid #000', WebkitOverflowScrolling: 'touch' }}>
              <table style={{ width: 'max-content', minWidth: '100%', borderCollapse: 'separate', borderSpacing: 0, fontSize: 12, tableLayout: 'auto' }}>
                <thead><tr style={{ background: '#ffff00' }}>
                  <th style={{ padding: '7px 6px', borderRight: '2px solid #000', borderBottom: '2px solid #000', textAlign: 'left', whiteSpace: 'nowrap', position: 'sticky', left: 0, zIndex: 3, background: '#ffff00', minWidth: 90, maxWidth: 110 }}>Kategori</th>
                  {pivot.periodes.map(([pk, label]) => (
                    <th key={pk} style={{ padding: '7px 4px', borderRight: '2px solid #000', borderBottom: '2px solid #000', textAlign: 'center', whiteSpace: 'nowrap', minWidth: 118 }}>{label}</th>
                  ))}
                  <th style={{ padding: '7px 4px', borderBottom: '2px solid #000', textAlign: 'center', whiteSpace: 'nowrap', minWidth: 130, background: '#ffff00' }}>Total</th>
                </tr></thead>
                <tbody>
                  {loadingHistori && <tr><td colSpan={pivot.periodes.length + 2} style={{ padding: 12, textAlign: 'center', color: '#888', borderBottom: '1px solid #000' }}>Loading...</td></tr>}
                  {!loadingHistori && pivot.periodes.length === 0 && <tr><td colSpan={2} style={{ padding: 12, textAlign: 'center', color: '#888', borderBottom: '1px solid #000' }}>Belum ada transaksi di rentang tanggal ini.</td></tr>}
                  {!loadingHistori && pivot.periodes.length > 0 && (
                    <>
                      {pivot.katMasuk.map((kat, idx) => {
                        const total = pivot.periodes.reduce((s, [pk]) => s + pivot.get(kat, pk, 'masuk'), 0)
                        const bg = idx % 2 === 0 ? '#fff' : '#f8fafc'
                        return (
                          <tr key={'m-' + kat}>
                            <td style={{ padding: '6px 6px', borderRight: '2px solid #000', borderBottom: '1px solid #000', fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', position: 'sticky', left: 0, zIndex: 2, background: bg, minWidth: 90, maxWidth: 110 }}>{kat}</td>
                            {pivot.periodes.map(([pk]) => {
                              const v = pivot.get(kat, pk, 'masuk')
                              return <td key={pk} style={{ padding: '6px 4px', borderRight: '1px solid #000', borderBottom: '1px solid #000', textAlign: 'right', color: '#16a34a', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{v ? fmtAngka(v) : '-'}</td>
                            })}
                            <td style={{ padding: '6px 4px', borderBottom: '1px solid #000', textAlign: 'right', fontWeight: 'bold', color: '#16a34a', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', background: bg, minWidth: 130 }}>{total ? fmtAngka(total) : '-'}</td>
                          </tr>
                        )
                      })}
                      <tr style={{ background: '#dcfce7', fontWeight: 'bold' }}>
                        <td style={{ padding: '6px 6px', borderRight: '2px solid #000', borderBottom: '2px solid #000', whiteSpace: 'nowrap', position: 'sticky', left: 0, zIndex: 2, background: '#dcfce7', minWidth: 90, maxWidth: 110 }}>Total Masuk</td>
                        {pivot.totalMasukPer.map((v, i) => <td key={i} style={{ padding: '6px 4px', borderRight: '1px solid #000', borderBottom: '2px solid #000', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{v ? fmtAngka(v) : '-'}</td>)}
                        <td style={{ padding: '6px 4px', borderBottom: '2px solid #000', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', background: '#dcfce7', minWidth: 130 }}>{pivot.totalMasukAll ? fmtAngka(pivot.totalMasukAll) : '-'}</td>
                      </tr>
                      {pivot.katKeluar.map((kat, idx) => {
                        const total = pivot.periodes.reduce((s, [pk]) => s + pivot.get(kat, pk, 'keluar'), 0)
                        const bg = idx % 2 === 0 ? '#fff' : '#f8fafc'
                        return (
                          <tr key={'k-' + kat}>
                            <td style={{ padding: '6px 6px', borderRight: '2px solid #000', borderBottom: '1px solid #000', fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', position: 'sticky', left: 0, zIndex: 2, background: bg, minWidth: 90, maxWidth: 110 }}>{kat}</td>
                            {pivot.periodes.map(([pk]) => {
                              const v = pivot.get(kat, pk, 'keluar')
                              return <td key={pk} style={{ padding: '6px 4px', borderRight: '1px solid #000', borderBottom: '1px solid #000', textAlign: 'right', color: '#dc2626', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{v ? fmtAngka(v) : '-'}</td>
                            })}
                            <td style={{ padding: '6px 4px', borderBottom: '1px solid #000', textAlign: 'right', fontWeight: 'bold', color: '#dc2626', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', background: bg, minWidth: 130 }}>{total ? fmtAngka(total) : '-'}</td>
                          </tr>
                        )
                      })}
                      <tr style={{ background: '#fee2e2', fontWeight: 'bold' }}>
                        <td style={{ padding: '6px 6px', borderRight: '2px solid #000', borderBottom: '2px solid #000', whiteSpace: 'nowrap', position: 'sticky', left: 0, zIndex: 2, background: '#fee2e2', minWidth: 90, maxWidth: 110 }}>Total Keluar</td>
                        {pivot.totalKeluarPer.map((v, i) => <td key={i} style={{ padding: '6px 4px', borderRight: '1px solid #000', borderBottom: '2px solid #000', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{v ? fmtAngka(v) : '-'}</td>)}
                        <td style={{ padding: '6px 4px', borderBottom: '2px solid #000', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', background: '#fee2e2', minWidth: 130 }}>{pivot.totalKeluarAll ? fmtAngka(pivot.totalKeluarAll) : '-'}</td>
                      </tr>
                      <tr style={{ background: '#fef9c3', fontWeight: 'bold' }}>
                        <td style={{ padding: '6px 6px', borderRight: '2px solid #000', borderBottom: '2px solid #000', whiteSpace: 'nowrap', position: 'sticky', left: 0, zIndex: 2, background: '#fef9c3', minWidth: 90, maxWidth: 110 }}>Selisih</td>
                        {pivot.selisihPer.map((v, i) => <td key={i} style={{ padding: '6px 4px', borderRight: '1px solid #000', borderBottom: '2px solid #000', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{v ? fmtAngka(v) : '-'}</td>)}
                        <td style={{ padding: '6px 4px', borderBottom: '2px solid #000', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', background: '#fef9c3', minWidth: 130 }}>{fmtAngka(pivot.totalMasukAll - pivot.totalKeluarAll)}</td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
        <div style={{ fontSize: 12, color: '#888', marginTop: 8 }}>Geser tabel ke kanan sampai Total muncul. Pilih kategori di atas untuk filter. Klik kartu / baris untuk Edit & Hapus.</div>
      </div>
    )
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      {modalBack}
      <div style={{ background: '#fff', borderRadius: 8, border: '1px solid #000', padding: '12px 14px', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 20, fontWeight: '900', color: '#2563eb', letterSpacing: 2, lineHeight: 1, border: '2px solid #2563eb', borderRadius: 8, padding: '4px 10px', background: '#eef2ff' }}>{kodeTampil}</span>
          <div style={{ fontSize: 19, fontWeight: '900', color: '#000', textTransform: 'uppercase', lineHeight: 1.2 }}>{namaTokoKapital}</div>
          <span style={{ fontSize: 12, color: '#888' }}>Pemakaian: {pemakaianMB} MB / {teksBatas}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 16, fontWeight: 'bold', color: '#2563eb', textTransform: 'uppercase' }}>{namaUser}</span>
          <span style={{ fontSize: 16, color: '#bbb', fontWeight: 'bold' }}>•</span>
          <span style={{ fontSize: 15, fontWeight: 'bold', color: '#333' }}>{hariTanggal}</span>
        </div>
      </div>

      <div style={{ background: '#fff', borderRadius: 8, overflow: 'hidden', border: '1px solid #000', marginBottom: 16 }}>
        <div style={{ display: 'flex', background: '#ffff00', borderBottom: '1px solid #000', fontWeight: 'bold', fontSize: 15 }}>
          <div style={{ flex: 1, padding: '7px 10px', borderRight: '1px solid #000' }}>Daftar Akun</div>
          <div style={{ width: 150, padding: '7px 10px', textAlign: 'right' }}>Saldo</div>
        </div>
        {loading && <div style={{ padding: 12, textAlign: 'center', color: '#888', fontSize: 13 }}>Loading...</div>}
        {!loading && akuns.length === 0 && <div style={{ padding: 12, textAlign: 'center', color: '#888', fontSize: 13 }}>Belum ada akun untuk toko ini.</div>}
        {akuns.map((a, i) => (
          <div key={a.id} onClick={() => bukaHistori(a)} style={{ display: 'flex', background: i % 2 === 0 ? '#ffffff' : '#d9eefb', borderBottom: '1px solid #ddd', fontSize: 15, cursor: 'pointer' }}>
            <div style={{ flex: 1, padding: '7px 10px', borderRight: '1px solid #ddd', fontWeight: 'bold', color: '#2563eb', textTransform: 'uppercase' }}>{a.nama}</div>
            <div style={{ width: 150, padding: '7px 10px', textAlign: 'right', fontWeight: 'bold', color: (Number(saldoPerAkun[a.id]) || 0) < 0 ? '#dc2626' : '#000' }}>{fmt(saldoPerAkun[a.id])}</div>
          </div>
        ))}
        <div style={{ display: 'flex', background: '#ffff00', borderTop: '1px solid #000', fontWeight: 'bold', fontSize: 15 }}>
          <div style={{ flex: 1, padding: '7px 10px', borderRight: '1px solid #000', textAlign: 'right' }}>Jumlah Saldo</div>
          <div style={{ width: 150, padding: '7px 10px', textAlign: 'right' }}>{fmt(totalSaldo)}</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
        <button onClick={bukaTransaksiSemua} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Transaksi</button>
        <button onClick={bukaTambahMemo} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Memo</button>
      </div>

      {/* ===== MEMO — TAMBAH ===== */}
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

      {/* ===== MEMO — EDIT ===== */}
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

      {/* ===== MEMO — DAFTAR KARTU ===== */}
      {memos.length === 0 && <div style={{ padding: 12, textAlign: 'center', color: '#888', fontSize: 13, background: '#fff', borderRadius: 8, border: '1px solid #000' }}>Belum ada memo untuk toko ini.</div>}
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
