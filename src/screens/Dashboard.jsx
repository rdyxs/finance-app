"use client"
import { useState, useEffect, useMemo } from 'react'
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
function fmtTglJam(s) { if (!s) return '-'; return new Date(s).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) }
function tglISO(d) { return d.toISOString().slice(0, 10) }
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
function pecahLine(line) {
  if (line.includes('|')) {
    const [nama, nom] = line.split('|')
    const n = parseNominal(nom || '')
    return { nama: (nama || '').trim(), nominal: n > 0 ? `${fmt(n)}` : '' }
  }
  return { nama: line, nominal: '' }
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

export default function Dashboard({ user, tokoId, toko, onPilihToko }) {
  const [akuns, setAkuns] = useState([])
  const [kategoris, setKategoris] = useState([])
  const [saldoPerAkun, setSaldoPerAkun] = useState({})
  const [memos, setMemos] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedAkun, setSelectedAkun] = useState(null)
  const [histori, setHistori] = useState([])
  const [loadingHistori, setLoadingHistori] = useState(false)
  const [showMemoForm, setShowMemoForm] = useState(false)
  const [showMemoEdit, setShowMemoEdit] = useState(false)
  const [selectedMemo, setSelectedMemo] = useState(null)
  const [tambahJudul, setTambahJudul] = useState('')
  const [tambahDue, setTambahDue] = useState('')
  const [tambahIngatkan, setTambahIngatkan] = useState(false)
  const [tambahIngatkanHari, setTambahIngatkanHari] = useState(3)
  const [tambahItems, setTambahItems] = useState([{ nama: '', nominal: '' }])
  const [editJudul, setEditJudul] = useState('')
  const [editDue, setEditDue] = useState('')
  const [editIngatkan, setEditIngatkan] = useState(false)
  const [editIngatkanHari, setEditIngatkanHari] = useState(3)
  const [editItems, setEditItems] = useState([{ nama: '', nominal: '' }])
  const [dragId, setDragId] = useState(null)
  const [dragOverId, setDragOverId] = useState(null)
  const [pressTimer, setPressTimer] = useState(null)
  const [showFormTrx, setShowFormTrx] = useState(false)
  const [editTrxId, setEditTrxId] = useState(null)
  const [formJenis, setFormJenis] = useState('masuk')
  const [formAkun, setFormAkun] = useState('')
  const [formAkunTujuan, setFormAkunTujuan] = useState('')
  const [formKategori, setFormKategori] = useState('')
  const [formJumlah, setFormJumlah] = useState('')
  const [formKet, setFormKet] = useState('')
  const [formTanggal, setFormTanggal] = useState(tglISO(new Date()))
  const [filterJenis, setFilterJenis] = useState('semua')
  const [tglMulai, setTglMulai] = useState('')
  const [tglAkhir, setTglAkhir] = useState('')
  const [cari, setCari] = useState('')

  const tokoIdNum = tokoId ? Number(tokoId) : null
  const namaToko = toko?.nama || toko?.nama_toko || toko?.name || '-'

  // === AKSES: admin full, user biasa cuma toko yang dikasih akses di Kelola User ===
  function isAdminUser(u) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  const isAdmin = isAdminUser(user)
  const bolehAksesToko = isAdmin || (user?.allowed_tokos || []).map(x => String(x)).includes(String(tokoIdNum))
  function akunMilikTokoIni(akunId) {
    return akuns.some(a => String(a.id) === String(akunId))
  }
  function memoMilikTokoIni(x) {
    if (!x) return false
    return String(x.toko_id) === String(tokoIdNum)
  }
  function transaksiMilikTokoIni(t) {
    if (!t) return false
    if (t.toko_id != null) return String(t.toko_id) === String(tokoIdNum)
    return akunMilikTokoIni(t.akun_id)
  }

  function nilai(t) { return Number(t.jumlah ?? t.nominal ?? t.amount ?? 0) || 0 }
  function isPindah(t) { return String(t.keterangan || '').startsWith('[Pindah Dana]') }
  function namaAkun(id) {
    const a = akuns.find(x => String(x.id) === String(id))
    return a ? a.nama : '-'
  }
  function namaKategori(id) {
    if (!id) return '-'
    const k = kategoris.find(x => String(x.id) === String(id))
    return k ? (k.nama || k.name) : '-'
  }
  function isiList(m) {
    const raw = m.keterangan || m.isi || m.deskripsi || m.content || ''
    return String(raw).split('\n').map(s => s.trim()).filter(Boolean)
  }
  function totalMemoItems(items) { return items.reduce((s, it) => s + parseNominal(it.nominal), 0) }

  async function load() {
    if (!tokoIdNum || !bolehAksesToko) { setAkuns([]); setSaldoPerAkun({}); setMemos([]); setSelectedMemo(null); setLoading(false); return }
    setLoading(true)
    const [rAkun, rKat, rMemo] = await Promise.all([
      supabase.from('akuns').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true }),
      supabase.from('kategoris').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true }),
      supabase.from('memos').select('*').eq('toko_id', tokoIdNum).order('urutan', { ascending: true }).order('created_at', { ascending: false })
    ])
    if (!rAkun.error) setAkuns(rAkun.data || [])
    if (!rKat.error) setKategoris(rKat.data || [])
    if (!rMemo.error) setMemos(rMemo.data || [])
    const akunIds = (rAkun.data || []).map(a => a.id)
    if (akunIds.length > 0) {
      const { data: trx } = await supabase.from('transaksis').select('*').in('akun_id', akunIds).eq('toko_id', tokoIdNum)
      const saldo = {}
      akunIds.forEach(id => { saldo[String(id)] = 0 })
      ;(trx || []).forEach(t => {
        const j = nilai(t)
        const k = String(t.akun_id)
        if (saldo[k] == null) saldo[k] = 0
        saldo[k] += String(t.jenis).toLowerCase() === 'masuk' ? j : -j
      })
      setSaldoPerAkun(saldo)
    } else setSaldoPerAkun({})
    setLoading(false)
  }
  useEffect(() => { load() }, [tokoId, user?.id])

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
    setTambahJudul(''); setTambahDue(''); setTambahIngatkan(false); setTambahIngatkanHari(3); setTambahItems([{ nama: '', nominal: '' }])
    setShowMemoForm(true)
  }
  function bukaEditMemo(m) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!memoMilikTokoIni(m)) return alert('Memo ini bukan punya toko ini')
    setSelectedMemo(m)
    setEditJudul(m.judul || m.title || m.nama || '')
    setEditDue(m.jatuh_tempo || m.tanggal_jatuh_tempo || m.due_date || '')
    setEditIngatkan(!!m.ingatkan)
    setEditIngatkanHari(Number(m.ingatkan_hari ?? m.remind_days ?? 3) || 3)
    setEditItems(parseIsiKeItems(m.keterangan || m.isi || m.deskripsi || m.content || ''))
    setShowMemoEdit(true)
  }
  async function simpanTambahMemo() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!tambahJudul.trim()) return alert('Judul memo belum diisi')
    if (!tokoIdNum) return alert('Pilih toko dulu')
    const bersih = tambahItems.map(it => ({ nama: it.nama.trim(), nominal: parseNominal(it.nominal) })).filter(it => it.nama !== '')
    if (bersih.length === 0) return alert('Isi minimal 1 barang')
    const keterangan = bersih.map(it => it.nominal > 0 ? `${it.nama} | ${fmtID(it.nominal)}` : it.nama).join('\n')
    const jumlah = bersih.reduce((s, it) => s + it.nominal, 0)
    const { error } = await supabase.from('memos').insert([{ judul: tambahJudul.trim(), keterangan, jumlah, jatuh_tempo: tambahDue || null, ingatkan: tambahIngatkan, ingatkan_hari: Number(tambahIngatkanHari) || 3, toko_id: tokoIdNum, urutan: (memos.length || 0) + 1 }])
    if (error) return alert(error.message)
    setShowMemoForm(false); load()
  }
  async function simpanEditMemo() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (selectedMemo && !memoMilikTokoIni(selectedMemo)) return alert('Memo ini bukan punya toko ini')
    if (!editJudul.trim()) return alert('Judul memo belum diisi')
    const bersih = editItems.map(it => ({ nama: it.nama.trim(), nominal: parseNominal(it.nominal) })).filter(it => it.nama !== '')
    if (bersih.length === 0) return alert('Isi minimal 1 barang')
    const keterangan = bersih.map(it => it.nominal > 0 ? `${it.nama} | ${fmtID(it.nominal)}` : it.nama).join('\n')
    const jumlah = bersih.reduce((s, it) => s + it.nominal, 0)
    const payload = { judul: editJudul.trim(), keterangan, jumlah, jatuh_tempo: editDue || null, ingatkan: editIngatkan, ingatkan_hari: Number(editIngatkanHari) || 3 }
    const { error } = await supabase.from('memos').update(payload).eq('id', selectedMemo.id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    setShowMemoEdit(false); setSelectedMemo(null); load()
  }
  async function hapusMemo() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (selectedMemo && !memoMilikTokoIni(selectedMemo)) return alert('Memo ini bukan punya toko ini')
    if (!confirm(`Yakin hapus memo "${editJudul}"?`)) return
    const { error } = await supabase.from('memos').delete().eq('id', selectedMemo.id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    setShowMemoEdit(false); setSelectedMemo(null); load()
  }
  function ubahItem(items, setItems, idx, key, val) {
    setItems(prev => prev.map((it, i) => {
      if (i !== idx) return it
      if (key === 'nominal' && !/^[0-9.,]*$/.test(val)) return it
      if (key === 'nominal') return { ...it, nominal: formatKetik(val) }
      return { ...it, [key]: val }
    }))
  }

  async function muatHistoriUntuk(akunAtauSemua) {
    if (!bolehAksesToko) { setHistori([]); setLoadingHistori(false); return }
    setLoadingHistori(true)
    if (!akunAtauSemua || akunAtauSemua === 'semua') {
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
  function bukaAkun(a) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!akunMilikTokoIni(a.id)) return alert('Akun ini bukan punya toko ini')
    setSelectedAkun(a)
    muatHistoriUntuk(a)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function tutupAkun() { setSelectedAkun(null); setHistori([]); setShowFormTrx(false); setEditTrxId(null) }

  function bukaTambahTrx(j) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    setEditTrxId(null)
    setFormJenis(j || 'masuk')
    setFormAkun(selectedAkun ? String(selectedAkun.id) : '')
    setFormAkunTujuan(''); setFormKategori(''); setFormJumlah(''); setFormKet(''); setFormTanggal(tglISO(new Date()))
    setShowFormTrx(true)
  }
  function bukaEditTrx(t) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!transaksiMilikTokoIni(t)) return alert('Transaksi ini bukan punya toko ini')
    setEditTrxId(t.id)
    const j = isPindah(t) ? 'pindah' : String(t.jenis).toLowerCase()
    setFormJenis(j)
    setFormAkun(String(t.akun_id ?? t.akun ?? ''))
    setFormKategori(String(t.kategori_id ?? t.kategori ?? ''))
    setFormJumlah(parseNominal(String(nilai(t))).toLocaleString('id-ID'))
    setFormKet(String(t.keterangan || '').replace('[Pindah Dana] ', ''))
    setFormTanggal(String(t.tanggal || '').slice(0, 10) || tglISO(new Date()))
    if (isPindah(t)) {
      const m = String(t.keterangan || '').match(/ke\s+(.+)$/i)
      if (m) {
        const tujuan = akuns.find(a => a.nama.toLowerCase() === m[1].trim().toLowerCase())
        if (tujuan) setFormAkunTujuan(String(tujuan.id))
      } else setFormAkunTujuan('')
    } else setFormAkunTujuan('')
    setShowFormTrx(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function tutupFormTrx() { setShowFormTrx(false); setEditTrxId(null); setFormJumlah(''); setFormKet('') }

  async function simpanTrx(e) {
    e?.preventDefault()
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    const jumlah = parseNominal(formJumlah)
    if (!formAkun) return alert('Pilih akun dulu')
    if (!jumlah || jumlah <= 0) return alert('Jumlah harus diisi & lebih dari 0')
    if (!tokoIdNum) return alert('Pilih toko dulu')
    if (!akunMilikTokoIni(formAkun)) return alert('Akun ini bukan punya toko ini')
    if (formJenis === 'pindah' && formAkunTujuan && !akunMilikTokoIni(formAkunTujuan)) return alert('Akun tujuan bukan punya toko ini')
    if (editTrxId) {
      const tLama = histori.find(x => String(x.id) === String(editTrxId))
      if (tLama && !transaksiMilikTokoIni(tLama)) return alert('Transaksi ini bukan punya toko ini')
    }
    const userName = user?.nama || user?.username || user?.name || user?.email || 'admin'
    if (formJenis === 'pindah') {
      if (!formAkunTujuan) return alert('Pilih akun tujuan untuk Pindah Dana')
      if (String(formAkun) === String(formAkunTujuan)) return alert('Akun asal & tujuan tidak boleh sama')
      const namaTujuan = namaAkun(formAkunTujuan)
      const ket = `[Pindah Dana] ${formKet.trim() || `Pindah ke ${namaTujuan}`}`
      if (editTrxId) {
        const { error } = await supabase.from('transaksis').update({ akun_id: Number(formAkun), jenis: 'keluar', jumlah, keterangan: ket, tanggal: formTanggal, kategori_id: formKategori ? Number(formKategori) : null, updated_by: userName }).eq('id', editTrxId).eq('toko_id', tokoIdNum)
        if (error) return alert(error.message)
      } else {
        const { error: e1 } = await supabase.from('transaksis').insert([{ akun_id: Number(formAkun), jenis: 'keluar', jumlah, keterangan: ket, tanggal: formTanggal, kategori_id: formKategori ? Number(formKategori) : null, toko_id: tokoIdNum, created_by: userName, updated_by: userName, updated_user: userName }])
        if (e1) return alert(e1.message)
        const { error: e2 } = await supabase.from('transaksis').insert([{ akun_id: Number(formAkunTujuan), jenis: 'masuk', jumlah, keterangan: ket, tanggal: formTanggal, kategori_id: formKategori ? Number(formKategori) : null, toko_id: tokoIdNum, created_by: userName, updated_by: userName, updated_user: userName }])
        if (e2) return alert(e2.message)
      }
    } else {
      const payload = { akun_id: Number(formAkun), jenis: formJenis, jumlah, keterangan: formKet.trim() || '-', tanggal: formTanggal, kategori_id: formKategori ? Number(formKategori) : null, updated_by: userName, updated_user: userName }
      if (editTrxId) {
        const { error } = await supabase.from('transaksis').update(payload).eq('id', editTrxId).eq('toko_id', tokoIdNum)
        if (error) return alert(error.message)
      } else {
        const { error } = await supabase.from('transaksis').insert([{ ...payload, toko_id: tokoIdNum, created_by: userName }])
        if (error) return alert(error.message)
      }
    }
    tutupFormTrx(); load()
    if (selectedAkun) muatHistoriUntuk(selectedAkun)
    else muatHistoriUntuk('semua')
  }
  async function hapusTrx(t) {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    if (!transaksiMilikTokoIni(t)) return alert('Transaksi ini bukan punya toko ini')
    if (!confirm(`Hapus transaksi "${t.keterangan || '-'}" (${fmt(nilai(t))})?`)) return
    const { error } = await supabase.from('transaksis').delete().eq('id', t.id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    load()
    if (selectedAkun) muatHistoriUntuk(selectedAkun)
    else muatHistoriUntuk('semua')
  }
  async function hapusTrxDariFormEdit() {
    if (!bolehAksesToko) return alert('Kamu tidak punya akses ke toko ini')
    const t = histori.find(x => String(x.id) === String(editTrxId))
    if (!t) { tutupFormTrx(); return }
    if (!transaksiMilikTokoIni(t)) return alert('Transaksi ini bukan punya toko ini')
    if (!confirm(`Hapus transaksi "${t.keterangan || '-'}" (${fmt(nilai(t))})?`)) return
    const { error } = await supabase.from('transaksis').delete().eq('id', t.id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    tutupFormTrx(); load()
    if (selectedAkun) muatHistoriUntuk(selectedAkun)
    else muatHistoriUntuk('semua')
  }

  const totalSaldo = Object.values(saldoPerAkun).reduce((s, v) => s + (Number(v) || 0), 0)
  const totalMemo = memos.reduce((s, m) => s + nilai(m), 0)

  const historiFiltered = useMemo(() => {
    let f = histori.filter(t => {
      const tgl = String(t.tanggal || '').slice(0, 10)
      if (tglMulai && tgl < tglMulai) return false
      if (tglAkhir && tgl > tglAkhir) return false
      if (filterJenis !== 'semua') {
        if (filterJenis === 'pindah') { if (!isPindah(t)) return false }
        else if (String(t.jenis).toLowerCase() !== filterJenis || isPindah(t)) return false
      }
      if (cari) {
        const q = cari.toLowerCase()
        const hay = `${t.keterangan || ''} ${namaKategori(t.kategori_id ?? t.kategori)} ${namaAkun(t.akun_id)}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    return [...f].reverse()
  }, [histori, filterJenis, tglMulai, tglAkhir, cari, akuns, kategoris])

  const formMemoItems = showMemoEdit ? editItems : tambahItems
  const setFormMemoItems = showMemoEdit ? setEditItems : setTambahItems
  const formMemoTotal = totalMemoItems(formMemoItems)

  // === AKSES: user biasa nyangkut di toko orang lain -> jangan tampilin apa-apa ===
  if (!bolehAksesToko && tokoIdNum) {
    return (
      <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', textAlign: 'center' }}>
        <b style={{ fontSize: 15 }}>Kamu tidak punya akses ke toko ini</b>
        <div style={{ fontSize: 13, color: '#888', marginTop: 6 }}>Pilih toko yang dikelola kamu di menu 🏪 Toko.</div>
      </div>
    )
  }

  if (selectedAkun) {
    return (
      <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <b style={{ color: '#2563eb', fontSize: 16 }}>💰 {selectedAkun.nama}</b>
          <button onClick={tutupAkun} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#eef2ff', fontWeight: 'bold', cursor: 'pointer' }}>← Kembali</button>
        </div>
        <div style={{ background: '#fff', padding: 16, borderRadius: 12, marginBottom: 12, textAlign: 'center' }}>
          <div style={{ fontSize: 13, color: '#888' }}>Saldo {selectedAkun.nama}</div>
          <b style={{ fontSize: 24, color: '#2563eb' }}>{fmt(saldoPerAkun[String(selectedAkun.id)] || 0)}</b>
          <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
            <button onClick={() => bukaTambahTrx('masuk')} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>+ Masuk</button>
            <button onClick={() => bukaTambahTrx('keluar')} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>- Keluar</button>
            <button onClick={() => bukaTambahTrx('pindah')} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>⇄ Pindah</button>
          </div>
        </div>

        {showFormTrx && (
          <form onSubmit={simpanTrx} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
            <b>{editTrxId ? 'Edit Transaksi' : 'Tambah Transaksi'}</b>
            <div style={{ display: 'flex', gap: 6 }}>
              {['masuk', 'keluar', 'pindah'].map(j => (
                <button key={j} type="button" onClick={() => setFormJenis(j)} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: formJenis === j ? '#2563eb' : '#f3f4f6', color: formJenis === j ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer', textTransform: 'uppercase' }}>{j === 'pindah' ? 'Pindah Dana' : j}</button>
              ))}
            </div>
            <label style={{ fontSize: 13, fontWeight: 'bold' }}>Akun {formJenis === 'pindah' ? 'Asal' : ''}</label>
            <select value={formAkun} onChange={e => setFormAkun(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>
              <option value="">Pilih Akun</option>
              {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
            </select>
            <label style={{ fontSize: 13, fontWeight: 'bold' }}>Tanggal</label>
            <input type="date" value={formTanggal} onChange={e => setFormTanggal(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
            {formJenis === 'pindah' && (
              <>
                <label style={{ fontSize: 13, fontWeight: 'bold' }}>Akun Tujuan</label>
                <select value={formAkunTujuan} onChange={e => setFormAkunTujuan(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>
                  <option value="">Pilih Akun Tujuan</option>
                  {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
                </select>
              </>
            )}
            <label style={{ fontSize: 13, fontWeight: 'bold' }}>Kategori</label>
            <select value={formKategori} onChange={e => setFormKategori(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>
              <option value="">Tanpa Kategori</option>
              {kategoris.map(k => <option key={k.id} value={k.id}>{k.nama || k.name}</option>)}
            </select>
            <label style={{ fontSize: 13, fontWeight: 'bold' }}>Jumlah</label>
            <input value={formJumlah} onChange={e => { if (/^[0-9.,]*$/.test(e.target.value)) setFormJumlah(formatKetik(e.target.value)) }} placeholder="0" inputMode="decimal" style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd', textAlign: 'right', fontWeight: 'bold' }} />
            <label style={{ fontSize: 13, fontWeight: 'bold' }}>Keterangan</label>
            <input value={formKet} onChange={e => setFormKet(e.target.value)} placeholder="Keterangan" style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
            <div style={{ display: 'flex', gap: 8 }}>
              <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
              {editTrxId && <button type="button" onClick={hapusTrxDariFormEdit} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>}
              <button type="button" onClick={tutupFormTrx} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
            </div>
          </form>
        )}

        <b style={{ fontSize: 15 }}>Histori - {selectedAkun.nama}</b>
        <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
          {['semua', 'masuk', 'keluar', 'pindah'].map(f => (
            <button key={f} onClick={() => setFilterJenis(f)} style={{ padding: '8px 12px', borderRadius: 20, border: 'none', background: filterJenis === f ? '#2563eb' : '#eef2ff', color: filterJenis === f ? '#fff' : '#2563eb', fontWeight: 'bold', cursor: 'pointer', textTransform: 'capitalize' }}>{f === 'pindah' ? 'Pindah Dana' : f}</button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <input type="date" value={tglMulai} onChange={e => setTglMulai(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd' }} />
          <span style={{ paddingTop: 8 }}>s/d</span>
          <input type="date" value={tglAkhir} onChange={e => setTglAkhir(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd' }} />
          <input value={cari} onChange={e => setCari(e.target.value)} placeholder="Cari keterangan..." style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid #ddd' }} />
        </div>
        {loadingHistori && <div style={{ textAlign: 'center', color: '#888', marginTop: 12 }}>Loading...</div>}
        {!loadingHistori && historiFiltered.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10, marginTop: 12 }}>Belum ada transaksi.</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {historiFiltered.map(t => {
            const isMasuk = String(t.jenis).toLowerCase() === 'masuk'
            return (
              <div key={t.id} onClick={() => bukaEditTrx(t)} style={{ background: '#fff', padding: '12px 14px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', gap: 8, cursor: 'pointer' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 'bold' }}>{fmtTgl(t.tanggal)} • {namaAkun(t.akun_id)}</div>
                  <div style={{ fontSize: 14, fontWeight: 'bold' }}>{isPindah(t) ? '---' : namaKategori(t.kategori_id ?? t.kategori)} • {String(t.keterangan || '-').replace('[Pindah Dana] ', '')}</div>
                  <div style={{ fontSize: 12, color: '#888' }}>{t.updated_by || t.updated_user || t.created_by || '-'} • {fmtTglJam(t.updated_at || t.created_at)}</div>
                </div>
                <b style={{ fontSize: 15, color: isMasuk ? '#16a34a' : '#dc2626' }}>{isMasuk ? '+ ' : '- '}{fmt(nilai(t))}</b>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>📊 Dashboard - {namaToko}</b>
        <button onClick={() => { if (onPilihToko) onPilihToko(null); load() }} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#eef2ff', fontWeight: 'bold', cursor: 'pointer' }}>↻ Refresh</button>
      </div>

      <div style={{ background: '#2563eb', padding: 16, borderRadius: 12, color: '#fff', marginBottom: 16 }}>
        <div style={{ fontSize: 13, opacity: 0.9 }}>Total Saldo Semua Akun - {namaToko}</div>
        <b style={{ fontSize: 26 }}>{fmt(totalSaldo)}</b>
        <div style={{ fontSize: 12, opacity: 0.9, marginTop: 4 }}>{akuns.length} akun • {memos.length} memo • Total memo: {fmt(totalMemo)}</div>
      </div>

      <b style={{ fontSize: 15 }}>Saldo Per Akun</b>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
        {loading && <div style={{ textAlign: 'center', color: '#888' }}>Loading...</div>}
        {!loading && akuns.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada akun untuk toko ini.</div>}
        {akuns.map(a => (
          <div key={a.id} onClick={() => bukaAkun(a)} style={{ background: '#fff', padding: '12px 14px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
            <div>
              <b style={{ fontSize: 15, color: '#2563eb' }}>{a.nama}</b>
              {a.keterangan && <div style={{ fontSize: 13, color: '#888' }}>{a.keterangan}</div>}
            </div>
            <b style={{ fontSize: 16 }}>{fmt(saldoPerAkun[String(a.id)] || 0)}</b>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, marginBottom: 10 }}>
        <b style={{ fontSize: 15 }}>Memo - {namaToko}</b>
        <button onClick={bukaTambahMemo} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>+ Tambah Memo</button>
      </div>

      {(showMemoForm || showMemoEdit) && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{showMemoEdit ? 'Edit Memo' : 'Tambah Memo'}</b>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Judul Memo</label>
          <input autoFocus value={showMemoEdit ? editJudul : tambahJudul} onChange={e => showMemoEdit ? setEditJudul(e.target.value) : setTambahJudul(e.target.value)} placeholder="Judul memo" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Tanggal Jatuh Tempo</label>
          <input type="date" value={showMemoEdit ? editDue : tambahDue} onChange={e => showMemoEdit ? setEditDue(e.target.value) : setTambahDue(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: 'bold', cursor: 'pointer' }}>
            <input type="checkbox" checked={showMemoEdit ? editIngatkan : tambahIngatkan} onChange={e => showMemoEdit ? setEditIngatkan(e.target.checked) : setTambahIngatkan(e.target.checked)} /> Diingatkan sebelum jatuh tempo
          </label>
          {(showMemoEdit ? editIngatkan : tambahIngatkan) && (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', background: '#fef9c3', padding: '8px 10px', borderRadius: 8, marginTop: 8 }}>
              <span style={{ fontSize: 13 }}>Ingatkan</span>
              <input type="number" min="1" max="365" value={showMemoEdit ? editIngatkanHari : tambahIngatkanHari} onChange={e => showMemoEdit ? setEditIngatkanHari(e.target.value) : setTambahIngatkanHari(e.target.value)} style={{ width: 64, padding: 8, borderRadius: 6, border: '1px solid #ddd', textAlign: 'center', fontWeight: 'bold' }} />
              <span style={{ fontSize: 13 }}>hari sebelumnya</span>
            </div>
          )}
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 10 }}>Isi Memo</label>
          {formMemoItems.map((it, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <input value={it.nama} onChange={e => ubahItem(formMemoItems, setFormMemoItems, idx, 'nama', e.target.value)} placeholder={`Barang ${idx + 1}`} style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
              <input value={it.nominal} onChange={e => ubahItem(formMemoItems, setFormMemoItems, idx, 'nominal', e.target.value)} placeholder="0" style={{ width: 110, padding: 10, borderRadius: 8, border: '1px solid #ddd', textAlign: 'right' }} />
              <button onClick={() => { if (formMemoItems.length <= 1) { setFormMemoItems([{ nama: '', nominal: '' }]); return } setFormMemoItems(prev => prev.filter((_, i) => i !== idx)) }} style={{ width: 32, borderRadius: 8, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕</button>
            </div>
          ))}
          <button onClick={() => setFormMemoItems(prev => [...prev, { nama: '', nominal: '' }])} style={{ marginTop: 8, padding: '8px 12px', borderRadius: 8, border: '1px dashed #2563eb', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer' }}>+ Tambah Barang</button>
          <div style={{ display: 'flex', justifyContent: 'space-between', background: '#fef9c3', padding: '10px 12px', borderRadius: 8, marginTop: 12 }}>
            <b style={{ fontSize: 14 }}>Total Nominal</b><b>{fmt(formMemoTotal)}</b>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button onClick={showMemoEdit ? simpanEditMemo : simpanTambahMemo} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            {showMemoEdit && <button onClick={hapusMemo} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>}
            <button onClick={() => { setShowMemoForm(false); setShowMemoEdit(false); setSelectedMemo(null) }} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {memos.map(x => {
          const judulMemo = x.judul || x.title || x.nama || '-'
          const lines = isiList(x)
          const dueX = x.jatuh_tempo || x.tanggal_jatuh_tempo || x.due_date
          const merah = isMerah(x)
          const sisa = sisaHari(x)
          const isDrag = dragId === x.id
          const isOver = dragOverId === x.id
          return (
            <div key={x.id}
              draggable
              onDragStart={() => mulaiDrag(x.id)}
              onDragOver={e => dragLewat(x.id, e)}
              onDragEnd={selesaiDrag}
              onTouchStart={() => tekanTahanMulai(x)}
              onTouchEnd={tekanTahanSelesai}
              onTouchMove={tekanTahanSelesai}
              style={{ background: '#fff', padding: '12px 14px', borderRadius: 10, border: isOver ? '2px dashed #2563eb' : '1px solid #ddd', cursor: 'grab', opacity: isDrag ? 0.5 : 1, touchAction: 'pan-y' }}>
              <div onClick={() => bukaEditMemo(x)}>
                <b style={{ fontSize: 16, color: '#2563eb', textTransform: 'uppercase' }}>{judulMemo}</b>
                {lines.length > 0 && <div style={{ marginTop: 4 }}>
                  {lines.map((line, idx) => {
                    const p = pecahLine(line)
                    return (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 15, fontWeight: '600' }}>
                        <span style={{ flex: 1 }}>• {p.nama}</span>
                        {p.nominal && <span style={{ minWidth: 150, textAlign: 'right' }}>{p.nominal}</span>}
                      </div>
                    )
                  })}
                </div>}
                {nilai(x) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 'bold', marginTop: 4, borderTop: '1px dashed #ccc', paddingTop: 4 }}>
                    <span>Total:</span><span>{fmt(nilai(x))}</span>
                  </div>
                )}
                {dueX && <div style={{ fontSize: 13, fontWeight: 'bold', color: merah ? '#dc2626' : '#666', marginTop: 4 }}>📅 Jatuh tempo: {fmtTgl(dueX)}{sisa !== null && (sisa < 0 ? ` • Lewat ${Math.abs(sisa)} hari` : sisa === 0 ? ' • Hari ini!' : ` • ${sisa} hari lagi`)}</div>}
              </div>
              <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 8 }}>
                <button onClick={() => bukaEditMemo(x)} style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: '#eef2ff', fontWeight: 'bold', cursor: 'pointer' }}>Edit</button>
                <button onClick={() => { setSelectedMemo(x); setEditJudul(x.judul || ''); hapusMemo() }} style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>
              </div>
            </div>
          )
        })}
        {memos.length === 0 && !loading && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Belum ada memo untuk toko ini. Klik + Tambah Memo.</div>}
      </div>
      {memos.length > 1 && <div style={{ fontSize: 11, color: '#888', textAlign: 'center', marginTop: 8 }}>Tekan tahan kartu memo lalu geser untuk ubah urutan.</div>}
    </div>
  )
}
