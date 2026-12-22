"use client"
import { useState, useEffect, useRef } from 'react'
import { supabase } from '../supabase'

const ALL_MENUS = [
  { id: 'transaksi', label: 'Transaksi' },
  { id: 'memo', label: 'Memo' },
  { id: 'akun', label: 'Akun' },
  { id: 'kategori', label: 'Kategori' },
  { id: 'toko', label: 'Kelola Toko' },
]
const ALL_PERMS = [
  { id: 'read', label: 'Lihat' },
  { id: 'add', label: 'Tambah' },
  { id: 'edit', label: 'Edit' },
  { id: 'delete', label: 'Hapus' },
]
const GRID_COLS = '1fr 38px 48px 30px 40px'
// REVISI: Kolom Pengguna DIHAPUS. Grid baru: Nama Toko | Kode | Aktif | Max.User | Hapus
const GRID_TOKO = '1fr 52px 58px 62px 56px'

function normalizeMenus(raw) {
  if (!raw) return {}
  if (Array.isArray(raw)) {
    const o = {}
    raw.forEach(m => { o[m] = ['read'] })
    return o
  }
  return raw || {}
}
function kodeTokoOf(t) {
  if (!t) return '000'
  return String(t.kode_toko || t.id).padStart(3, '0')
}
function kapital(s) { return String(s || '').toUpperCase() }
function labelToko(t) {
  return kodeTokoOf(t) + ' - ' + kapital(t.nama || t.name || `Toko ${t.id}`)
}
function sortByKode(list) {
  return [...(list || [])].sort((a, b) => {
    const ka = kodeTokoOf(a)
    const kb = kodeTokoOf(b)
    if (ka === kb) return String(a.id).localeCompare(String(b.id))
    return ka.localeCompare(kb)
  })
}

const KETERANGAN_TOKO = {
  read: 'Dapat melihat Daftar Toko',
  add: 'Dapat membuat pengguna baru untuk toko (tidak dapat menambah toko)',
  edit: 'Dapat mengubah nama toko dan mengubah nama / kata sandi pengguna',
  delete: 'Dapat menghapus pengguna (tidak dapat menghapus toko, hanya Admin)',
}

export default function KelolaUser(props) {
  const [users, setUsers] = useState([])
  const [tokos, setTokos] = useState([])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [menus, setMenus] = useState({})
  const [allowedTokos, setAllowedTokos] = useState([])
  const [editId, setEditId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [showTambahToko, setShowTambahToko] = useState(false)
  const [namaTokoBaru, setNamaTokoBaru] = useState('')
  const [tokoBaruAktif, setTokoBaruAktif] = useState(true)
  const [editKode, setEditKode] = useState({})
  const [savingKodeId, setSavingKodeId] = useState(null)
  const [maxUserPerToko, setMaxUserPerToko] = useState({})
  const [menghapusTokoId, setMenghapusTokoId] = useState(null)

  // BARU: Pengaturan Logo - khusus Admin, pindahan dari Sidebar
  const [editLogoImg, setEditLogoImg] = useState(() => { try { return JSON.parse(localStorage.getItem('app_branding') || '{}').logoImg || '' } catch { return '' } })
  const [editJudul, setEditJudul] = useState(() => { try { return JSON.parse(localStorage.getItem('app_branding') || '{}').judul || 'APK KUG' } catch { return 'APK KUG' } })
  const [editKet, setEditKet] = useState(() => { try { return JSON.parse(localStorage.getItem('app_branding') || '{}').keterangan || 'Kelola keuangan dengan gampang' } catch { return 'Kelola keuangan dengan gampang' } })
  const fileLogoRef = useRef(null)

  async function load() {
    const { data } = await supabase.from('app_users').select('*').order('created_at', { ascending: false })
    if (data) setUsers(data)
    let t = await supabase.from('tokos').select('*').order('created_at', { ascending: false })
    if (t.error) {
      const t2 = await supabase.from('toko').select('*').order('created_at', { ascending: false })
      t = t2
    }
    if (t.data) {
      const sorted = sortByKode(t.data)
      setTokos(sorted)
      const m = {}
      sorted.forEach(x => { m[x.id] = kodeTokoOf(x) })
      setEditKode(m)
      const mu = {}
      sorted.forEach(x => {
        const v = x.max_users ?? x.limit_user ?? null
        if (v != null) mu[x.id] = String(v)
      })
      setMaxUserPerToko(mu)
    }
  }
  useEffect(() => { load() }, [])

  function isAdminUser(u) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  const editUser = users.find(u => String(u.id) === String(editId))
  const editIsAdmin = isAdminUser(editUser)

  // Masih dipakai untuk peringatan Hapus Toko (jumlah pengguna), tetapi TIDAK lagi ditampilkan di tabel
  function jumlahUserToko(tokoId) {
    return users.filter(u => !isAdminUser(u) && Array.isArray(u.allowed_tokos) && u.allowed_tokos.map(x => String(x)).includes(String(tokoId))).length
  }

  function toggleMenu(menuId) {
    setMenus(prev => {
      const next = { ...prev }
      if (next[menuId]) delete next[menuId]
      else next[menuId] = ['read']
      return next
    })
  }
  function togglePerm(menuId, permId) {
    setMenus(prev => {
      const cur = prev[menuId] || []
      let nextPerms = cur.includes(permId) ? cur.filter(x => x !== permId) : [...cur, permId]
      if (nextPerms.length === 0) {
        const next = { ...prev }
        delete next[menuId]
        return next
      }
      return { ...prev, [menuId]: nextPerms }
    })
  }
  function toggleToko(tokoId) {
    const idStr = String(tokoId)
    if (allowedTokos.map(x => String(x)).includes(idStr)) setAllowedTokos(allowedTokos.filter(x => String(x) !== idStr))
    else setAllowedTokos([...allowedTokos, tokoId])
  }
  async function toggleAktifToko(t, e) {
    e.stopPropagation()
    const baru = t.is_active === false ? true : false
    setTokos(prev => sortByKode(prev.map(x => x.id === t.id ? { ...x, is_active: baru } : x)))
    const { error } = await supabase.from('tokos').update({ is_active: baru }).eq('id', t.id)
    if (error) { alert(error.message); setTokos(prev => sortByKode(prev.map(x => x.id === t.id ? { ...x, is_active: !baru } : x))) }
  }

  async function simpanKodeToko(toko, e, diam = false) {
    if (e) { e.preventDefault(); e.stopPropagation() }
    const kodeBaru = String(editKode[toko.id] || '').trim()
    if (!kodeBaru) {
      if (!diam) return alert('Kode toko tidak boleh kosong.')
      return false
    }
    if (kodeBaru === '000') {
      if (!diam) alert('000 khusus untuk ADMIN / SEMUA TOKO. Gunakan 001 ke atas.')
      return false
    }
    const kodeFix = kodeBaru.padStart(3, '0')
    if (kodeFix === kodeTokoOf(toko)) return true
    const kembar = tokos.find(t => String(t.id) !== String(toko.id) && kodeTokoOf(t) === kodeFix)
    if (kembar) {
      if (!diam) alert('Kode ' + kodeFix + ' sudah digunakan oleh ' + kapital(kembar.nama || '') + '. Silakan gunakan kode lain.')
      return false
    }
    setSavingKodeId(toko.id)
    const { error } = await supabase.from('tokos').update({ kode_toko: kodeFix }).eq('id', toko.id)
    setSavingKodeId(null)
    if (error) {
      if (String(error.message || '').includes('kode_toko')) {
        if (!diam) alert('Kolom kode_toko belum tersedia. Jalankan perintah berikut di Supabase SQL terlebih dahulu:\n\nALTER TABLE tokos ADD COLUMN IF NOT EXISTS kode_toko TEXT UNIQUE;\nUPDATE tokos SET kode_toko = LPAD(id::text, 3, \'0\') WHERE kode_toko IS NULL;')
        return false
      }
      if (!diam) alert('Gagal menyimpan kode: ' + error.message)
      return false
    }
    const tokoUpdate = { ...toko, kode_toko: kodeFix }
    setTokos(prev => sortByKode(prev.map(x => String(x.id) === String(toko.id) ? tokoUpdate : x)))
    setEditKode(prev => ({ ...prev, [toko.id]: kodeFix }))
    return true
  }

  async function simpanMaxUserToko(toko) {
    const raw = String(maxUserPerToko[toko.id] || '').trim()
    const nilai = raw === '' ? null : parseInt(raw, 10)
    if (raw !== '' && (isNaN(nilai) || nilai < 0)) return alert('Max.User harus berupa angka 0 ke atas, atau dikosongkan untuk Tanpa Batas.')
    const nilaiLama = toko.max_users ?? toko.limit_user ?? null
    if (nilai === nilaiLama || (nilai == null && nilaiLama == null)) return
    const { error } = await supabase.from('tokos').update({ max_users: nilai }).eq('id', toko.id)
    if (error) {
      if (String(error.message || '').includes('max_users') || String(error.message || '').includes('column')) {
        alert('Kolom max_users belum ada di tabel tokos.\nJalankan perintah berikut di Supabase SQL terlebih dahulu:\n\nALTER TABLE tokos ADD COLUMN IF NOT EXISTS max_users INT;')
        return
      }
      return alert('Gagal menyimpan Max.User: ' + error.message)
    }
    setTokos(prev => prev.map(x => String(x.id) === String(toko.id) ? { ...x, max_users: nilai } : x))
  }

  async function hapusToko(toko, e) {
    if (e) { e.preventDefault(); e.stopPropagation() }
    const namaToko = labelToko(toko)
    const jumlahUser = jumlahUserToko(toko.id)
    if (!confirm(`Peringatan 1 dari 3\n\nApakah Anda yakin ingin menghapus toko "${namaToko}"?\n\nPengguna yang dapat mengakses toko ini: ${jumlahUser} pengguna.`)) return
    if (!confirm(`Peringatan 2 dari 3 - PERHATIAN\n\nToko "${namaToko}" akan dihapus secara permanen beserta seluruh datanya.\nTindakan ini TIDAK DAPAT DIBATALKAN.\n\nApakah Anda tetap ingin melanjutkan penghapusan?`)) return
    if (!confirm(`Peringatan Terakhir (3 dari 3)\n\nIni adalah konfirmasi terakhir.\nSetelah dihapus, toko "${namaToko}" TIDAK DAPAT dikembalikan.\n\nYakin ingin menghapus toko ini sekarang?`)) return
    setMenghapusTokoId(toko.id)
    const { error } = await supabase.from('tokos').delete().eq('id', toko.id)
    setMenghapusTokoId(null)
    if (error) return alert('Gagal menghapus toko: ' + error.message)
    setTokos(prev => prev.filter(x => String(x.id) !== String(toko.id)))
    setAllowedTokos(prev => prev.filter(x => String(x) !== String(toko.id)))
    setEditKode(prev => { const next = { ...prev }; delete next[toko.id]; return next })
    setMaxUserPerToko(prev => { const next = { ...prev }; delete next[toko.id]; return next })
    alert('Toko "' + namaToko + '" berhasil dihapus.')
    setTimeout(() => { load() }, 300)
  }

  async function simpanTokoBaru() {
    const namaBaru = kapital(namaTokoBaru.trim())
    if (!namaBaru) return alert('Nama toko belum diisi.')
    let kodeBaru = '001'
    try {
      const nums = tokos.map(t => parseInt(kodeTokoOf(t), 10)).filter(n => !isNaN(n))
      const max = nums.length ? Math.max(...nums) : 0
      kodeBaru = String(max + 1).padStart(3, '0')
    } catch {}
    const payloadBaru = { nama: namaBaru, is_active: tokoBaruAktif, kode_toko: kodeBaru }
    const { data, error } = await supabase.from('tokos').insert([payloadBaru]).select().single()
    if (error) {
      if (String(error.message || '').includes('kode_toko')) {
        const r2 = await supabase.from('tokos').insert([{ nama: namaBaru, is_active: tokoBaruAktif }]).select().single()
        if (r2.error) return alert(r2.error.message)
        setTokos(prev => sortByKode([r2.data, ...prev]))
        setEditKode(prev => ({ ...prev, [r2.data.id]: kodeTokoOf(r2.data) }))
        setAllowedTokos(prev => [...prev, r2.data.id])
        setNamaTokoBaru(''); setTokoBaruAktif(true); setShowTambahToko(false)
        return
      }
      return alert(error.message)
    }
    setTokos(prev => sortByKode([data, ...prev]))
    setEditKode(prev => ({ ...prev, [data.id]: kodeTokoOf(data) }))
    setAllowedTokos(prev => [...prev, data.id])
    setNamaTokoBaru(''); setTokoBaruAktif(true); setShowTambahToko(false)
  }

  function bukaTambah() {
    setEditId(null); setEmail(''); setPassword(''); setMenus({}); setAllowedTokos([]); setShowForm(true); setShowTambahToko(false)
  }
  function bukaEdit(u) {
    setEditId(u.id)
    setEmail(kapital(u.email || u.nama || ''))
    setPassword('')
    setMenus(normalizeMenus(u.allowed_menus))
    setAllowedTokos(Array.isArray(u.allowed_tokos) ? u.allowed_tokos : [])
    setShowForm(true); setShowTambahToko(false)
  }
  function tutupForm() {
    setShowForm(false); setEditId(null); setEmail(''); setPassword(''); setMenus({}); setAllowedTokos([]); setShowTambahToko(false); setNamaTokoBaru(''); setTokoBaruAktif(true)
  }

  async function simpan() {
    const namaBersih = kapital(email.trim())
    if (!namaBersih) return alert('Nama Pengguna belum diisi.')
    if (!editId && !password.trim()) return alert('Kata sandi belum diisi.')
    if (!editIsAdmin) {
      if (Object.keys(menus).length === 0) return alert('Pilih minimal 1 menu.')
      if (allowedTokos.length === 0) return alert('Pilih minimal 1 toko.')
    }
    if (!editId || kapital(editUser?.nama || editUser?.email || '') !== namaBersih) {
      const { data: cek } = await supabase.from('app_users').select('id').or(`nama.ilike.${namaBersih},email.ilike.${namaBersih}`).limit(1)
      if (cek && cek.length > 0) {
        const duplikat = cek.find(x => String(x.id) !== String(editId))
        if (duplikat) return alert('Nama "' + namaBersih + '" sudah digunakan oleh pengguna lain. Nama harus berbeda, tidak boleh sama dengan pengguna lain.')
      }
    }
    for (const t of tokos) {
      const kodeEdit = String(editKode[t.id] || '').trim()
      if (kodeEdit && kodeEdit.padStart(3, '0') !== kodeTokoOf(t)) {
        const ok = await simpanKodeToko(t, null, true)
        if (!ok) return
      }
    }
    for (const t of tokos) {
      await simpanMaxUserToko(t)
    }
    const payload = { nama: namaBersih, email: namaBersih }
    if (password.trim()) payload.password = password.trim()
    if (!editIsAdmin) {
      payload.allowed_menus = menus
      payload.allowed_tokos = allowedTokos.map(x => Number(x))
    }
    if (editId) {
      const { error } = await supabase.from('app_users').update(payload).eq('id', editId)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('app_users').insert([payload])
      if (error) return alert(error.message)
    }
    tutupForm(); load()
  }

  async function hapusUser() {
    if (editIsAdmin) return alert('Pengguna admin tidak dapat dihapus.')
    if (!editId) return
    if (!confirm(`Apakah Anda yakin ingin menghapus pengguna "${kapital(email)}"?`)) return
    const { error } = await supabase.from('app_users').delete().eq('id', editId)
    if (error) return alert(error.message)
    tutupForm(); load()
  }

  // BARU: Fungsi Pengaturan Logo - pindahan dari Sidebar
  function uploadLogo(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) return alert('Silakan pilih file gambar (JPG / PNG).')
    if (file.size > 2 * 1024 * 1024) return alert('Ukuran gambar terlalu besar. Maksimal 2MB.')
    const reader = new FileReader()
    reader.onload = () => setEditLogoImg(String(reader.result || ''))
    reader.readAsDataURL(file)
  }
  function hapusLogoImg() { setEditLogoImg('') }
  function simpanBranding() {
    const baru = { logo: '', logoImg: editLogoImg, judul: editJudul, keterangan: editKet }
    try { localStorage.setItem('app_branding', JSON.stringify(baru)) } catch {}
    window.dispatchEvent(new Event('branding-updated'))
    alert('Branding berhasil disimpan.')
  }
  // BARU: Kalau tidak ada logo, tampil gambar Profil default [ 👤 ], bukan kotak biru huruf K
  function TampilLogoEdit({ size }) {
    if (editLogoImg) return <img src={editLogoImg} alt="Logo" style={{ width: size, height: size, objectFit: 'contain', borderRadius: 8 }} />
    return (
      <div style={{ width: size, height: size, borderRadius: '50%', background: '#e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.55, lineHeight: 1 }}>
        👤
      </div>
    )
  }

  const tokoPermsDipilih = menus['toko'] || []

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>Kelola Pengguna</b>
        <button onClick={showForm && !editId ? tutupForm : bukaTambah} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{showForm && !editId ? 'Tutup' : '+ Tambah Pengguna'}</button>
      </div>

      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? 'Ubah Pengguna' : 'Tambah Pengguna'}</b>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Nama Pengguna</label>
          <input value={email} onChange={e => setEmail(kapital(e.target.value))} placeholder="NAMA PENGGUNA" disabled={editIsAdmin} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', textTransform: 'uppercase' }} />
          {editIsAdmin && <div style={{ fontSize: 12, color: '#888', marginBottom: 6 }}>Pengguna admin: nama pengguna tidak dapat diubah, hanya kata sandi yang dapat diubah.</div>}
          <div style={{ fontSize: 11, color: '#888' }}>Nama pengguna otomatis menggunakan huruf kapital. Nama harus berbeda, tidak boleh sama dengan pengguna lain.</div>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 10 }}>Kata Sandi</label>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder={editId ? 'Kosongkan apabila tidak mengubah kata sandi' : 'Kata Sandi'} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />

          {!editIsAdmin && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: GRID_COLS, gap: 8, alignItems: 'center', marginTop: 12, padding: '0 10px' }}>
                <b style={{ fontSize: 13 }}>Akses Menu</b>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 'bold', textAlign: 'center' }}>Lihat</span>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 'bold', textAlign: 'center' }}>Tambah</span>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 'bold', textAlign: 'center' }}>Edit</span>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 'bold', textAlign: 'center' }}>Hapus</span>
              </div>
              <div style={{ border: '1px solid #eee', borderRadius: 8, marginTop: 6, overflow: 'hidden' }}>
                {ALL_MENUS.map((m, idx) => {
                  const aktif = !!menus[m.id]
                  const perms = menus[m.id] || []
                  return (
                    <div key={m.id} style={{ borderTop: idx === 0 ? 'none' : '1px solid #f0f0f0', background: aktif ? '#f0f7ff' : '#fff' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: GRID_COLS, gap: 8, alignItems: 'center', padding: '10px' }}>
                        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: aktif ? 'bold' : 'normal', cursor: 'pointer' }}>
                          <input type="checkbox" checked={aktif} onChange={() => toggleMenu(m.id)} /> {m.label}
                        </label>
                        {ALL_PERMS.map(p => (
                          <div key={p.id} style={{ display: 'flex', justifyContent: 'center' }}>
                            <input type="checkbox" disabled={!aktif} checked={perms.includes(p.id)} onChange={() => togglePerm(m.id, p.id)} title={p.label} style={{ width: 16, height: 16, cursor: aktif ? 'pointer' : 'not-allowed', margin: 0 }} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                <b style={{ fontSize: 13 }}>Akses Toko</b>
                <button onClick={() => setShowTambahToko(!showTambahToko)} style={{ padding: '4px 10px', borderRadius: 20, border: 'none', background: '#2563eb', color: '#fff', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>
                  {showTambahToko ? 'Tutup' : '+ Tambah Toko'}
                </button>
              </div>
              {showTambahToko && (
                <div style={{ background: '#f0f7ff', padding: 12, borderRadius: 8, marginTop: 8 }}>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Nama Toko Baru</label>
                  <input value={namaTokoBaru} onChange={e => setNamaTokoBaru(kapital(e.target.value))} placeholder="NAMA TOKO BARU" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', textTransform: 'uppercase' }} />
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, cursor: 'pointer' }}>
                    <input type="checkbox" checked={tokoBaruAktif} onChange={e => setTokoBaruAktif(e.target.checked)} /> Toko Aktif
                  </label>
                  <button onClick={simpanTokoBaru} style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer', marginTop: 8 }}>Simpan</button>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: GRID_TOKO, gap: 4, alignItems: 'center', marginTop: 8, padding: '0 10px' }}>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 'bold' }}>Nama Toko</span>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 'bold', textAlign: 'center' }}>Kode</span>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 'bold', textAlign: 'center' }}>Aktif</span>
                <span style={{ fontSize: 11, color: '#b45309', fontWeight: 'bold', textAlign: 'center' }}>Max.User</span>
                <span style={{ fontSize: 11, color: '#dc2626', fontWeight: 'bold', textAlign: 'center' }}>Hapus</span>
              </div>
              <div style={{ border: '1px solid #eee', borderRadius: 8, marginTop: 4, overflow: 'hidden' }}>
                {tokos.map((t, idx) => {
                  const aktif = t.is_active !== false
                  const dicentang = allowedTokos.map(x => String(x)).includes(String(t.id))
                  const lagiSimpan = savingKodeId === t.id
                  const lagiHapus = menghapusTokoId === t.id
                  return (
                    <div key={t.id} style={{ display: 'grid', gridTemplateColumns: GRID_TOKO, gap: 4, alignItems: 'center', padding: '10px', borderTop: idx === 0 ? 'none' : '1px solid #f0f0f0', opacity: aktif ? 1 : 0.5, background: dicentang ? '#f0f7ff' : '#fff' }}>
                      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, cursor: 'pointer', minWidth: 0 }}>
                        <input type="checkbox" checked={dicentang} onChange={() => toggleToko(t.id)} style={{ flexShrink: 0 }} /> <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textTransform: 'uppercase', fontWeight: dicentang ? 'bold' : 'normal' }}>{labelToko(t)}</span>
                      </label>
                      <input value={editKode[t.id] || ''} onChange={e => setEditKode(prev => ({ ...prev, [t.id]: e.target.value.replace(/[^0-9]/g, '').slice(0, 3) }))} onBlur={() => simpanKodeToko(t, null, true)} inputMode="numeric" title="Ubah kode toko" style={{ width: '100%', padding: '6px 2px', borderRadius: 6, border: lagiSimpan ? '1px solid #2563eb' : '1px solid #ddd', textAlign: 'center', fontWeight: '900', fontSize: 13, boxSizing: 'border-box' }} />
                      <label onClick={e => e.stopPropagation()} style={{ display: 'flex', gap: 4, alignItems: 'center', justifyContent: 'center', fontSize: 12, cursor: 'pointer' }} title="Centang = Aktif, lepas = Nonaktif">
                        <input type="checkbox" checked={aktif} onChange={(e) => toggleAktifToko(t, e)} style={{ width: 16, height: 16, cursor: 'pointer', margin: 0 }} />
                        <span style={{ fontSize: 10, fontWeight: 'bold', color: '#fff', background: aktif ? '#16a34a' : '#888', padding: '2px 6px', borderRadius: 20 }}>Aktif</span>
                      </label>
                      <input value={maxUserPerToko[t.id] || ''} onChange={e => setMaxUserPerToko(prev => ({ ...prev, [t.id]: e.target.value.replace(/[^0-9]/g, '').slice(0, 3) }))} onBlur={() => simpanMaxUserToko(t)} inputMode="numeric" placeholder="—" title="Max.User per Toko - Kosong = Tanpa Batas" style={{ width: '100%', padding: '6px 2px', borderRadius: 6, border: '1px solid #f59e0b', textAlign: 'center', fontWeight: '900', fontSize: 13, boxSizing: 'border-box', background: '#fffbeb' }} />
                      <button type="button" onClick={(e) => hapusToko(t, e)} disabled={lagiHapus} title="Hapus toko ini - Akan ada 3x peringatan" style={{ width: '100%', padding: '6px 2px', borderRadius: 6, border: 'none', background: lagiHapus ? '#fca5a5' : '#dc2626', color: '#fff', fontWeight: 'bold', fontSize: 11, cursor: 'pointer' }}>{lagiHapus ? '...' : 'Hapus'}</button>
                    </div>
                  )
                })}
                {tokos.length === 0 && <div style={{ padding: 10, fontSize: 13, color: '#888' }}>Belum ada toko.</div>}
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button onClick={simpan} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            {editId && !editIsAdmin && (
              <button onClick={hapusUser} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>
            )}
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fda4af', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {users.map(u => {
          const isAdmin = isAdminUser(u)
          const menuList = Object.keys(normalizeMenus(u.allowed_menus))
          const tokoLabelList = (u.allowed_tokos || []).map(tid => {
            const t = tokos.find(x => String(x.id) === String(tid))
            return t ? labelToko(t) : String(tid)
          })
          const tokoLabelSorted = [...tokoLabelList].sort((a, b) => a.localeCompare(b))
          const tokoPerms = normalizeMenus(u.allowed_menus)['toko'] || []
          return (
            <div key={u.id} onClick={() => bukaEdit(u)} style={{ background: '#fff', padding: 12, borderRadius: 10, boxShadow: '0 2px 8px rgba(0,0,0,0.06)', cursor: 'pointer' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <b style={{ fontSize: 14, textTransform: 'uppercase' }}>{kapital(u.email || u.nama)}</b>
                {isAdmin && <span style={{ fontSize: 11, background: '#2563eb', color: '#fff', padding: '2px 8px', borderRadius: 20 }}>ADMIN - AKSES PENUH</span>}
              </div>
              <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>
                {isAdmin ? 'Semua menu dan semua toko • Hanya dapat mengubah kata sandi' : `Menu: ${menuList.length > 0 ? menuList.join(', ') : '-'} • Toko: ${tokoLabelSorted.length > 0 ? tokoLabelSorted.join(', ') : '-'}`}
              </div>
              {!isAdmin && tokoPerms.length > 0 && (
                <div style={{ fontSize: 11, color: '#2563eb', marginTop: 4, lineHeight: 1.6 }}>
                  Kelola Toko: {tokoPerms.map(p => p === 'read' ? 'Lihat' : p === 'add' ? 'Tambah' : p === 'edit' ? 'Edit' : 'Hapus').join(', ')} — {tokoPerms.map(p => KETERANGAN_TOKO[p]).join(' • ')}
                </div>
              )}
            </div>
          )
        })}
        {users.length === 0 && <div style={{ textAlign: 'center', color: '#888', fontSize: 13 }}>Belum ada pengguna.</div>}
      </div>

      {/* BARU: Pengaturan Logo - khusus Admin, pindahan dari Sidebar */}
      <div style={{ marginTop: 16, borderTop: '1px solid #eee', paddingTop: 12, background: '#fff', borderRadius: 10, padding: 14, border: '1px solid #000' }}>
        <b style={{ fontSize: 15 }}>Pengaturan Logo</b>
        <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>Hanya Admin - tampil di layar Login & Sidebar</div>
        <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
          <label style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px dashed #2563eb', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer', textAlign: 'center' }}>📷 {editLogoImg ? 'Ganti Gambar Logo' : 'Upload Gambar Logo'}
            <input ref={fileLogoRef} type="file" accept="image/*" onChange={uploadLogo} style={{ display: 'none' }} />
          </label>
          {editLogoImg && (
            <button onClick={hapusLogoImg} style={{ padding: 10, borderRadius: 8, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕ Hapus Gambar</button>
          )}
        </div>
        <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>JPG / PNG, maksimal 2MB.</div>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 8 }}>Judul Logo</label>
        <input value={editJudul} onChange={e => setEditJudul(e.target.value)} placeholder="APK KUG" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '4px 0', boxSizing: 'border-box', fontSize: 14 }} />
        <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Keterangan di bawahnya</label>
        <textarea value={editKet} onChange={e => setEditKet(e.target.value)} placeholder="Kelola keuangan dengan gampang" rows={2} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '4px 0', boxSizing: 'border-box', fontSize: 14 }} />
        <div style={{ background: '#f3f4f6', borderRadius: 8, padding: 10, textAlign: 'center', marginTop: 8 }}>
          <TampilLogoEdit size={48} />
          <div style={{ fontWeight: 'bold', textTransform: 'uppercase', color: '#2563eb' }}>{editJudul}</div>
          <div style={{ fontSize: 12, color: '#666' }}>{editKet}</div>
          <div style={{ fontSize: 11, color: '#888' }}>↑ Pratinjau di layar login</div>
        </div>
        <button onClick={simpanBranding} style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer', marginTop: 8 }}>Simpan Branding</button>
      </div>
    </div>
  )
}
