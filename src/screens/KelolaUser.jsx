"use client"
import { useState, useEffect, useRef } from 'react'
import { supabase } from '../supabase'

function kapital(s) { return String(s || '').toUpperCase() }
function parseMenus(raw) {
  if (!raw) return {}
  if (Array.isArray(raw)) { const o = {}; raw.forEach(m => { o[m] = ['read'] }); return o }
  if (typeof raw === 'string') { try { return JSON.parse(raw) } catch { return {} } }
  return raw || {}
}
function parseTokos(raw) {
  if (!raw) return []
  if (Array.isArray(raw)) return raw.map(x => String(x))
  if (typeof raw === 'string') { try { const p = JSON.parse(raw); return Array.isArray(p) ? p.map(x => String(x)) : [String(raw)] } catch { return [raw] } }
  return []
}
function formatLoginTerakhir(iso) {
  if (!iso) return 'Belum pernah login'
  try {
    const d = new Date(iso)
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  } catch { return '-' }
}
async function ambilTabel(namaJamak, namaTunggal) {
  let res = await supabase.from(namaJamak).select('*')
  if (!res.error) return res.data || []
  if (namaTunggal) {
    res = await supabase.from(namaTunggal).select('*')
    if (!res.error) return res.data || []
  }
  throw new Error(namaJamak + ': ' + (res.error?.message || 'tidak ditemukan'))
}
async function hapusDariTabel(namaJamak, namaTunggal, kolom, nilai) {
  let res = await supabase.from(namaJamak).delete().eq(kolom, nilai)
  if (!res.error) return res
  if (namaTunggal) return await supabase.from(namaTunggal).delete().eq(kolom, nilai)
  return res
}

const DAFTAR_MENU = [
  { id: 'transaksi', label: '💸 Transaksi' },
  { id: 'memo', label: '📝 Memo' },
  { id: 'akun', label: '🏦 Akun' },
  { id: 'kategori', label: '📂 Kategori' },
  { id: 'toko', label: '🏪 Kelola Toko' },
]
const DAFTAR_PERM = [
  { id: 'read', label: 'Lihat' },
  { id: 'add', label: 'Tambah' },
  { id: 'edit', label: 'Edit' },
  { id: 'delete', label: 'Hapus' },
]

export default function KelolaUser(props) {
  const { user } = props || {}
  const [list, setList] = useState([])
  const [tokos, setTokos] = useState([])
  const [loading, setLoading] = useState(true)

  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [editIsAdmin, setEditIsAdmin] = useState(false)
  const [editNama, setEditNama] = useState('')
  const [editPass, setEditPass] = useState('')
  const [editMenus, setEditMenus] = useState({})
  const [editTokos, setEditTokos] = useState([])
  const [userTerbukaId, setUserTerbukaId] = useState(null)

  const [maxUserPerToko, setMaxUserPerToko] = useState({})
  const [maxStoragePerToko, setMaxStoragePerToko] = useState({})
  const [pemakaianMB, setPemakaianMB] = useState({})
  const [showFormToko, setShowFormToko] = useState(false)
  const [tokoEditId, setTokoEditId] = useState(null)
  const [tokoNamaBaru, setTokoNamaBaru] = useState('')
  const [tokoKodeBaru, setTokoKodeBaru] = useState('')
  const [tokoTerbukaId, setTokoTerbukaId] = useState(null)
  const [tokoNamaEdit, setTokoNamaEdit] = useState('')

  const [lagiBackup, setLagiBackup] = useState(false)
  const fileBackupRef = useRef(null)

  const [hapusTokoId, setHapusTokoId] = useState('SEMUA')
  const [hapusSebelumTanggal, setHapusSebelumTanggal] = useState('')
  const [lagiHapusLama, setLagiHapusLama] = useState(false)

  const [editLogoImg, setEditLogoImg] = useState(() => { try { return JSON.parse(localStorage.getItem('app_branding') || '{}').logoImg || '' } catch { return '' } })
  const [editJudul, setEditJudul] = useState(() => { try { const b = JSON.parse(localStorage.getItem('app_branding') || '{}'); return b.judul === 'APK KUG' ? 'FINANCE' : (b.judul || 'FINANCE') } catch { return 'FINANCE' } })
  const [editKet, setEditKet] = useState(() => { try { const b = JSON.parse(localStorage.getItem('app_branding') || '{}'); return b.keterangan === 'Kelola keuangan dengan gampang' ? 'Aplikasi Management Keuangan' : (b.keterangan || 'Aplikasi Management Keuangan') } catch { return 'Aplikasi Management Keuangan' } })
  const fileLogoRef = useRef(null)

  function isAdminUser(u) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  function confirmHapus3x(judul) {
    if (!confirm(`Peringatan 1 dari 3\n\n${judul}\n\nLanjut?`)) return false
    if (!confirm(`Peringatan 2 dari 3\n\n${judul}\nData yang dihapus TIDAK BISA dikembalikan kalau belum di-backup.\n\nYakin tetap lanjut?`)) return false
    if (!confirm(`Peringatan Terakhir (3 dari 3)\n\n${judul}\n\nHapus sekarang?`)) return false
    return true
  }

  async function load() {
    setLoading(true)
    const { data: users } = await supabase.from('app_users').select('*').order('created_at', { ascending: false })
    setList(users || [])
    const { data: tokoList } = await supabase.from('tokos').select('*').order('created_at', { ascending: false })
    const daftar = tokoList || []
    setTokos(daftar)
    const mUser = {}, mMB = {}
    daftar.forEach(t => {
      if (t.max_users ?? t.limit_user ?? null) mUser[t.id] = String(t.max_users ?? t.limit_user)
      if (t.max_storage_mb ?? t.limit_mb ?? null) mMB[t.id] = String(t.max_storage_mb ?? t.limit_mb)
    })
    setMaxUserPerToko(mUser)
    setMaxStoragePerToko(mMB)
    setLoading(false)
    hitungPemakaianMB()
  }
  useEffect(() => { load() }, [])

  function jumlahUserToko(tokoId) {
    return list.filter(u => {
      if (isAdminUser(u)) return false
      return parseTokos(u.allowed_tokos || u.toko_ids).includes(String(tokoId))
    }).length
  }
  async function hitungPemakaianMB() {
    try {
      const hasil = {}
      const daftar = [['transaksis', 'transaksi'], ['memos', 'memo'], ['akuns', 'akun'], ['kategoris', 'kategori']]
      for (const [jamak, tunggal] of daftar) {
        let data = []
        try { data = await ambilTabel(jamak, tunggal) } catch { continue }
        data.forEach(row => {
          const tokoId = row.toko_id ?? row.toko ?? row.id_toko ?? null
          if (tokoId == null) return
          hasil[String(tokoId)] = (hasil[String(tokoId)] || 0) + JSON.stringify(row).length
        })
      }
      const dalamMB = {}
      Object.keys(hasil).forEach(k => { dalamMB[k] = Math.round((hasil[k] / (1024 * 1024)) * 10) / 10 })
      setPemakaianMB(dalamMB)
    } catch {}
  }

  function bukaTambahToko() {
    setTokoEditId(null)
    let maxKode = 0
    tokos.forEach(t => { const n = parseInt(t.kode_toko || t.id || 0); if (!isNaN(n) && n > maxKode) maxKode = n })
    setTokoKodeBaru(String(maxKode + 1).padStart(3, '0'))
    setTokoNamaBaru('')
    setShowFormToko(true)
  }
  function klikNamaToko(t) {
    if (tokoTerbukaId === t.id) { setTokoTerbukaId(null); return }
    setTokoTerbukaId(t.id)
    setTokoNamaEdit(t.nama || t.nama_toko || '')
    setTokoEditId(t.id)
  }
  async function simpanNamaToko(t) {
    if (!tokoNamaEdit.trim()) return alert('Nama Toko belum diisi')
    const { error } = await supabase.from('tokos').update({ nama: kapital(tokoNamaEdit.trim()) }).eq('id', t.id)
    if (error) return alert('Gagal simpan nama toko: ' + error.message)
    setTokoTerbukaId(null); load()
  }
  async function simpanTokoBaru() {
    if (!tokoNamaBaru.trim()) return alert('Nama Toko belum diisi')
    const kode = String(tokoKodeBaru || '').padStart(3, '0')
    if (kode === '000') return alert('Kode Toko tidak boleh 000')
    const kembar = tokos.find(tt => String(tt.kode_toko || tt.id).padStart(3, '0') === kode)
    if (kembar) return alert('Kode Toko ' + kode + ' sudah dipakai toko lain')
    const { error } = await supabase.from('tokos').insert([{ nama: kapital(tokoNamaBaru.trim()), kode_toko: kode }])
    if (error) return alert('Gagal simpan toko: ' + error.message)
    setShowFormToko(false); load()
  }
  async function hapusToko(t) {
    const jml = jumlahUserToko(t.id)
    const pakai = pemakaianMB[String(t.id)] || 0
    if (!confirmHapus3x(`Hapus toko "${kapital(t.nama)}"?\nUser di toko ini: ${jml} user\nPemakaian data: ${pakai} MB\nTransaksi + Akun + Memo toko ini ikut terhapus.`)) return
    for (const [jamak, tunggal] of [['transaksis', 'transaksi'], ['memos', 'memo'], ['kategoris', 'kategori'], ['akuns', 'akun']]) {
      await hapusDariTabel(jamak, tunggal, 'toko_id', t.id)
    }
    const { error } = await supabase.from('tokos').delete().eq('id', t.id)
    if (error) return alert('Gagal hapus toko: ' + error.message)
    setTokoTerbukaId(null); load()
  }
  async function simpanMaxUserToko(t) {
    const raw = String(maxUserPerToko[t.id] || '').trim()
    const nilai = raw === '' ? null : parseInt(raw)
    if (raw !== '' && (isNaN(nilai) || nilai < 0)) return alert('Max.User harus angka 0 ke atas, atau dikosongkan untuk Tanpa Batas.')
    const { error } = await supabase.from('tokos').update({ max_users: nilai }).eq('id', t.id)
    if (error) return alert('Gagal simpan Max.User: ' + error.message)
    setTokos(prev => prev.map(x => String(x.id) === String(t.id) ? { ...x, max_users: nilai } : x))
  }
  async function simpanMaxStorageToko(t) {
    const raw = String(maxStoragePerToko[t.id] || '').trim()
    const nilai = raw === '' ? null : parseFloat(raw)
    if (raw !== '' && (isNaN(nilai) || nilai < 0)) return alert('Limit MB harus angka 0 ke atas, atau dikosongkan untuk Tanpa Batas.')
    const { error } = await supabase.from('tokos').update({ max_storage_mb: nilai }).eq('id', t.id)
    if (error) return alert('Gagal simpan Limit MB: ' + error.message)
    setTokos(prev => prev.map(x => String(x.id) === String(t.id) ? { ...x, max_storage_mb: nilai } : x))
  }

  function bukaTambahUser() {
    setEditId(null); setEditIsAdmin(false); setEditNama(''); setEditPass('')
    setEditMenus({}); setEditTokos([]); setShowForm(true); setUserTerbukaId(null)
  }
  function klikNamaUser(u) {
    if (userTerbukaId === u.id) { setUserTerbukaId(null); setShowForm(false); return }
    setUserTerbukaId(u.id)
    const admin = isAdminUser(u)
    setEditId(u.id); setEditIsAdmin(admin)
    setEditNama(u.nama || ''); setEditPass('')
    setEditMenus(parseMenus(u.allowed_menus))
    setEditTokos(parseTokos(u.allowed_tokos || u.toko_ids))
    setShowForm(true)
  }
  function toggleMenu(menuId, perm) {
    setEditMenus(prev => {
      const next = { ...prev }
      const cur = [...(next[menuId] || [])]
      if (perm === 'read' && cur.includes('read')) { delete next[menuId]; return next }
      if (cur.includes(perm)) next[menuId] = cur.filter(p => p !== perm)
      else next[menuId] = [...cur, perm]
      if (perm !== 'read' && !next[menuId].includes('read')) next[menuId] = [...next[menuId], 'read']
      if (next[menuId].length === 0) delete next[menuId]
      return next
    })
  }
  function toggleToko(id) {
    const s = String(id)
    setEditTokos(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s])
  }
  async function simpanUser() {
    if (!editNama.trim()) return alert('Nama Pengguna belum diisi')
    if (!editId && !editPass.trim()) return alert('Kata Sandi belum diisi')
    for (const tokoIdStr of editTokos) {
      const t = tokos.find(x => String(x.id) === String(tokoIdStr))
      if (!t) continue
      const max = t.max_users ?? t.limit_user ?? null
      if (max == null) continue
      const terpakai = jumlahUserToko(tokoIdStr)
      const sudahPunya = editId ? list.find(u => String(u.id) === String(editId) && parseTokos(u.allowed_tokos || u.toko_ids).includes(String(tokoIdStr))) : false
      if (!sudahPunya && terpakai >= max) return alert(`Toko ${kapital(t.nama)} sudah penuh (${terpakai} / ${max} user). Naikkan Max.User dulu di Daftar Toko.`)
    }
    const payload = { nama: kapital(editNama.trim()), allowed_menus: editMenus, allowed_tokos: editTokos }
    if (editPass.trim()) { payload.password = editPass.trim(); payload.pass = editPass.trim() }
    let res
    if (editId) res = await supabase.from('app_users').update(payload).eq('id', editId)
    else res = await supabase.from('app_users').insert([payload])
    if (res.error) return alert('Gagal simpan user: ' + res.error.message)
    setShowForm(false); setUserTerbukaId(null); load()
  }
  async function hapusUser(u) {
    if (isAdminUser(u)) return alert('Admin tidak bisa dihapus!')
    if (!confirmHapus3x(`Hapus user "${u.nama}"?\nUser ini tidak bisa login lagi.\nTransaksi yang pernah dibuat user ini tetap ada.`)) return
    const { error } = await supabase.from('app_users').delete().eq('id', u.id)
    if (error) return alert(error.message)
    setUserTerbukaId(null); setShowForm(false); load()
  }

  async function downloadBackup() {
    setLagiBackup(true)
    try {
      const backup = { versi: 1, tanggal_backup: new Date().toISOString(), toko_nama: 'SEMUA TOKO', data: {} }
      backup.data.tokos = await ambilTabel('tokos', null)
      backup.data.akuns = await ambilTabel('akuns', 'akun')
      backup.data.kategoris = await ambilTabel('kategoris', 'kategori')
      backup.data.transaksis = await ambilTabel('transaksis', 'transaksi')
      backup.data.memos = await ambilTabel('memos', 'memo')
      backup.data.transaksi = backup.data.transaksis
      backup.data.memo = backup.data.memos
      backup.data.akun = backup.data.akuns
      backup.data.kategori = backup.data.kategoris
      try { backup.branding = JSON.parse(localStorage.getItem('app_branding') || '{}') } catch {}
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `backup-SEMUA-TOKO-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      alert(`Backup berhasil di-download.\nIsi: ${backup.data.transaksis?.length || 0} transaksi, ${backup.data.akuns?.length || 0} akun, ${backup.data.memos?.length || 0} memo.`)
    } catch (e) { alert('Backup gagal: ' + (e.message || e)) }
    setLagiBackup(false)
  }

  async function importBackup(e) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const backup = JSON.parse(await file.text())
      const dataTrx = backup.data.transaksis || backup.data.transaksi || []
      const dataMemo = backup.data.memos || backup.data.memo || []
      const dataAkun = backup.data.akuns || backup.data.akun || []
      const dataKategori = backup.data.kategoris || backup.data.kategori || []
      const dataTokoRaw = backup.data.tokos || []
      if (!backup.data || (!backup.data.transaksis && !backup.data.transaksi)) return alert('File ini bukan file backup aplikasi ini.')
      const lihatKode = new Set()
      const dataToko = []
      for (const t of dataTokoRaw) {
        const kode = String(t.kode_toko || t.id || '').padStart(3, '0')
        if (lihatKode.has(kode)) continue
        lihatKode.add(kode)
        dataToko.push(t)
      }
      if (!confirmHapus3x(`Import Backup - REPLACE (Ganti Semua)\n\nSemua data yang sekarang akan DIHAPUS, diganti dengan isi backup:\nToko: ${dataToko.length}, Akun: ${dataAkun.length}, Transaksi: ${dataTrx.length}, Memo: ${dataMemo.length}\n\nData lama TIDAK BISA dikembalikan kalau belum di-backup.`)) return
      setLagiBackup(true)
      for (const [jamak, tunggal] of [['transaksis', 'transaksi'], ['memos', 'memo'], ['kategoris', 'kategori'], ['akuns', 'akun'], ['tokos', null]]) {
        try {
          const resDel = await supabase.from(jamak).delete().not('id', 'is', null)
          if (resDel.error) console.warn('Hapus ' + jamak + ' gagal:', resDel.error.message)
        } catch (err) { if (tunggal) await supabase.from(tunggal).delete().not('id', 'is', null) }
      }
      try {
        const { data: sisaToko } = await supabase.from('tokos').select('id')
        if (sisaToko && sisaToko.length > 0) {
          for (const s of sisaToko) { await supabase.from('tokos').delete().eq('id', s.id) }
        }
      } catch {}
      async function insertTanpaId(jamak, tunggal, isi) {
        if (!isi || isi.length === 0) return {}
        const mapping = {}
        for (let i = 0; i < isi.length; i += 100) {
          const potong = isi.slice(i, i + 100)
          const bersih = potong.map(({ id, created_at, updated_at, ...rest }) => rest)
          let res = await supabase.from(jamak).insert(bersih).select('id')
          if (res.error && tunggal) res = await supabase.from(tunggal).insert(bersih).select('id')
          if (res.error) throw new Error(jamak + ': ' + res.error.message)
          const hasilBaru = res.data || []
          hasilBaru.forEach((rowBaru, idx) => {
            const idLama = potong[idx]?.id
            if (idLama != null) mapping[String(idLama)] = String(rowBaru.id)
          })
        }
        return mapping
      }
      let mapToko = {}
      if (dataToko.length > 0) {
        for (let i = 0; i < dataToko.length; i += 100) {
          const potong = dataToko.slice(i, i + 100)
          const bersih = potong.map(({ id, created_at, updated_at, ...rest }) => rest)
          let res = await supabase.from('tokos').upsert(bersih, { onConflict: 'kode_toko' }).select('id,kode_toko')
          if (res.error) {
            console.warn('Upsert toko gagal, coba insert biasa:', res.error.message)
            res = await supabase.from('tokos').insert(bersih).select('id,kode_toko')
          }
          if (res.error) throw new Error('tokos: ' + res.error.message)
          const hasilBaru = res.data || []
          hasilBaru.forEach(rowBaru => {
            const cocok = potong.find(p => String(p.kode_toko || p.id || '').padStart(3, '0') === String(rowBaru.kode_toko || '').padStart(3, '0'))
            if (cocok?.id != null) mapToko[String(cocok.id)] = String(rowBaru.id)
          })
          if (Object.keys(mapToko).length === 0) {
            hasilBaru.forEach((rowBaru, idx) => {
              const idLama = potong[idx]?.id
              if (idLama != null) mapToko[String(idLama)] = String(rowBaru.id)
            })
          }
        }
      }
      const dataAkunBaru = dataAkun.map(a => ({ ...a, toko_id: mapToko[String(a.toko_id)] ?? a.toko_id }))
      const mapAkun = await insertTanpaId('akuns', 'akun', dataAkunBaru)
      const dataKategoriBaru = dataKategori.map(k => ({ ...k, toko_id: mapToko[String(k.toko_id)] ?? k.toko_id }))
      const mapKategori = await insertTanpaId('kategoris', 'kategori', dataKategoriBaru)
      const dataTrxBaru = dataTrx.map(t => {
        const { id, created_at, updated_at, ...rest } = t
        return {
          ...rest,
          toko_id: mapToko[String(t.toko_id)] ?? t.toko_id,
          akun_id: t.akun_id != null ? (mapAkun[String(t.akun_id)] ?? t.akun_id) : t.akun_id,
          kategori_id: t.kategori_id != null ? (mapKategori[String(t.kategori_id)] ?? t.kategori_id) : t.kategori_id,
        }
      })
      await insertTanpaId('transaksis', 'transaksi', dataTrxBaru)
      const dataMemoBaru = dataMemo.map(m => {
        const { id, created_at, updated_at, ...rest } = m
        return { ...rest, toko_id: mapToko[String(m.toko_id)] ?? m.toko_id }
      })
      await insertTanpaId('memos', 'memo', dataMemoBaru)
      if (backup.branding && Object.keys(backup.branding).length > 0) {
        try { localStorage.setItem('app_branding', JSON.stringify(backup.branding)); window.dispatchEvent(new Event('branding-updated')) } catch {}
      }
      alert(`Import berhasil - data sudah di-REPLACE.\n${dataTrx.length} transaksi + ${dataAkun.length} akun berhasil dimasukkan.`)
      load()
    } catch (err) { alert('Import gagal: ' + (err.message || err)) }
    setLagiBackup(false)
    e.target.value = ''
  }

  async function hapusSebelumTanggalFn() {
    if (!hapusSebelumTanggal) return alert('Pilih tanggal dulu.')
    const semuaToko = !hapusTokoId || hapusTokoId === 'SEMUA'
    const namaTokoTampil = semuaToko ? 'SEMUA TOKO' : kapital(tokos.find(t => String(t.id) === String(hapusTokoId))?.nama || '')
    let hitungRes = await (async () => {
      let q = supabase.from('transaksis').select('id').lt('tanggal', hapusSebelumTanggal)
      if (!semuaToko) q = q.eq('toko_id', hapusTokoId)
      let r = await q
      if (r.error) {
        let q2 = supabase.from('transaksi').select('id').lt('tanggal', hapusSebelumTanggal)
        if (!semuaToko) q2 = q2.eq('toko_id', hapusTokoId)
        r = await q2
      }
      return r
    })()
    const jumlah = hitungRes.data?.length || 0
    if (jumlah === 0) return alert('Tidak ada transaksi sebelum ' + hapusSebelumTanggal + ' di ' + namaTokoTampil + '.')
    if (!confirmHapus3x(`${jumlah} transaksi sebelum ${hapusSebelumTanggal} di ${namaTokoTampil} akan dihapus.\n\nHANYA data transaksi yang dihapus.\nMemo, Akun, Kategori, Toko TIDAK dihapus.\nTransaksi sesudah tanggal itu AMAN.`)) return
    setLagiHapusLama(true)
    let res = await (async () => {
      let q = supabase.from('transaksis').delete().lt('tanggal', hapusSebelumTanggal)
      if (!semuaToko) q = q.eq('toko_id', hapusTokoId)
      let r = await q
      if (r.error) {
        let q2 = supabase.from('transaksi').delete().lt('tanggal', hapusSebelumTanggal)
        if (!semuaToko) q2 = q2.eq('toko_id', hapusTokoId)
        r = await q2
      }
      return r
    })()
    setLagiHapusLama(false)
    if (res.error) return alert('Gagal menghapus: ' + res.error.message)
    alert(`${jumlah} transaksi sebelum ${hapusSebelumTanggal} di ${namaTokoTampil} berhasil dihapus.\nHanya transaksi yang dihapus. Saldo Akun tetap.`)
    setHapusSebelumTanggal('')
    hitungPemakaianMB()
  }

  function uploadLogo(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) return alert('Silakan pilih file gambar (JPG / PNG).')
    if (file.size > 2 * 1024 * 1024) return alert('Ukuran gambar terlalu besar. Maksimal 2MB.')
    const reader = new FileReader()
    reader.onload = () => setEditLogoImg(String(reader.result || ''))
    reader.readAsDataURL(file)
  }
  function simpanBranding() {
    const baru = { logo: '', logoImg: editLogoImg, judul: editJudul, keterangan: editKet }
    try { localStorage.setItem('app_branding', JSON.stringify(baru)) } catch {}
    try { document.title = baru.judul || 'FINANCE' } catch {}
    window.dispatchEvent(new Event('branding-updated'))
    alert('Branding berhasil disimpan.')
  }

  const GRID_TOKO_BARU = '1.2fr 110px 110px'

  return (
    <div style={{ padding: 16, maxWidth: 760, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ fontSize: 16 }}>Kelola Pengguna</b>
        <button onClick={bukaTambahUser} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>+ User</button>
      </div>

      <div style={{ background: '#fff', padding: 14, borderRadius: 10, border: '1px solid #eee', marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <b style={{ fontSize: 15 }}>🏪 Daftar Toko</b>
          <button onClick={bukaTambahToko} style={{ padding: '8px 12px', borderRadius: 999, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer', fontSize: 12 }}>+ Tambah Toko</button>
        </div>
        <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>Klik nama toko untuk Edit / Hapus. Setting batasan di kolomnya, klik luar untuk simpan.</div>
        <div style={{ display: 'grid', gridTemplateColumns: GRID_TOKO_BARU, gap: 6, padding: '10px 6px 6px', borderBottom: '2px solid #000', fontSize: 11, fontWeight: 'bold', color: '#666', textAlign: 'center' }}>
          <span style={{ textAlign: 'left' }}>Nama Toko</span>
          <span style={{ color: '#b45309' }}>User Terpakai / Max.User</span>
          <span style={{ color: '#2563eb' }}>Kapasitas Terpakai / Limit MB</span>
        </div>
        {tokos.map(t => {
          const terpakaiUser = jumlahUserToko(t.id)
          const maxUser = t.max_users ?? t.limit_user ?? null
          const tanpaBatasUser = maxUser == null
          const penuhUser = !tanpaBatasUser && terpakaiUser >= maxUser
          const pakaiMB = pemakaianMB[String(t.id)] || 0
          const limitMB = t.max_storage_mb ?? t.limit_mb ?? null
          const tanpaBatasMB = limitMB == null
          const penuhMB = !tanpaBatasMB && pakaiMB >= limitMB
          const persenMB = tanpaBatasMB ? 0 : Math.min(100, Math.round((pakaiMB / limitMB) * 100))
          const warnaMB = penuhMB ? '#dc2626' : (!tanpaBatasMB && pakaiMB >= limitMB * 0.8 ? '#f59e0b' : '#16a34a')
          const terbuka = tokoTerbukaId === t.id
          return (
            <div key={t.id} style={{ borderBottom: '1px solid #eee' }}>
              <div style={{ display: 'grid', gridTemplateColumns: GRID_TOKO_BARU, gap: 6, alignItems: 'center', padding: '10px 6px' }}>
                <button onClick={() => klikNamaToko(t)} style={{ textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', padding: 0, minWidth: 0 }}>
                  <b style={{ textTransform: 'uppercase', fontSize: 13, color: terbuka ? '#2563eb' : '#000', textDecoration: terbuka ? 'underline' : 'none' }}>{t.kode_toko ? String(t.kode_toko).padStart(3, '0') + ' - ' : ''}{kapital(t.nama || t.nama_toko || '')}</b>
                  <div style={{ fontSize: 10, color: '#888' }}>Kode: {String(t.kode_toko || t.id).padStart(3, '0')} • {terbuka ? '▼ Tutup' : '▶ Klik untuk Edit / Hapus'}</div>
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'center' }}>
                  <span style={{ fontSize: 14, fontWeight: '900', color: penuhUser ? '#dc2626' : '#111', whiteSpace: 'nowrap' }}>{terpakaiUser} /</span>
                  <input type="number" value={maxUserPerToko[t.id] || ''} onChange={e => setMaxUserPerToko(prev => ({ ...prev, [t.id]: e.target.value.replace(/[^0-9]/g, '') }))} onBlur={() => simpanMaxUserToko(t)} placeholder="∞" title="Max.User - Kosong = Tanpa Batas" style={{ width: 52, padding: '6px 2px', borderRadius: 6, border: '1px solid #f59e0b', textAlign: 'center', fontWeight: '900', fontSize: 13, boxSizing: 'border-box', background: '#fffbeb' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: '900', color: warnaMB, whiteSpace: 'nowrap' }}>{pakaiMB.toFixed(1)} MB /</span>
                  <input value={maxStoragePerToko[t.id] || ''} onChange={e => setMaxStoragePerToko(prev => ({ ...prev, [t.id]: e.target.value.replace(/[^0-9.]/g, '') }))} onBlur={() => simpanMaxStorageToko(t)} placeholder="∞" title="Limit MB - Kosong = Tanpa Batas" style={{ width: 52, padding: '6px 2px', borderRadius: 6, border: '1px solid #2563eb', textAlign: 'center', fontWeight: '900', fontSize: 13, boxSizing: 'border-box', background: '#eff6ff' }} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, padding: '0 6px 6px', fontSize: 10, color: '#888' }}>
                <span style={{ color: penuhUser ? '#dc2626' : '#16a34a', fontWeight: 'bold' }}>{tanpaBatasUser ? 'User: Tanpa Batas' : penuhUser ? 'User: PENUH' : `User: Sisa ${maxUser - terpakaiUser}`}</span>
                <span style={{ color: warnaMB, fontWeight: 'bold' }}>{tanpaBatasMB ? 'Kapasitas: Tanpa Batas' : penuhMB ? 'Kapasitas: PENUH' : `Kapasitas: Sisa ${(limitMB - pakaiMB).toFixed(1)} MB (${persenMB}%)`}</span>
                {!tanpaBatasMB && <span style={{ flex: 1, height: 5, background: '#eee', borderRadius: 99, overflow: 'hidden', alignSelf: 'center' }}><span style={{ display: 'block', width: persenMB + '%', height: '100%', background: warnaMB }} /></span>}
              </div>
              {terbuka && (
                <div style={{ background: '#f3f4f6', borderRadius: 8, padding: 10, margin: '0 6px 10px' }}>
                  <label style={{ fontSize: 12, fontWeight: 'bold' }}>Edit Nama Toko</label>
                  <input value={tokoNamaEdit} onChange={e => setTokoNamaEdit(e.target.value.toUpperCase())} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={() => simpanNamaToko(t)} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
                    <button onClick={() => hapusToko(t)} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>
                    <button onClick={() => setTokoTerbukaId(null)} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
        {tokos.length === 0 && <div style={{ textAlign: 'center', color: '#888', fontSize: 12, padding: 10 }}>Belum ada toko. Klik + Tambah Toko.</div>}
        {showFormToko && (
          <div style={{ background: '#f3f4f6', borderRadius: 8, padding: 12, marginTop: 10 }}>
            <b style={{ fontSize: 13 }}>Tambah Toko Baru</b>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <input value={tokoNamaBaru} onChange={e => setTokoNamaBaru(e.target.value.toUpperCase())} placeholder="Nama Toko" autoFocus style={{ flex: 2, padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box' }} />
              <input value={tokoKodeBaru} onChange={e => setTokoKodeBaru(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))} placeholder="Kode" style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box', textAlign: 'center', fontWeight: '900' }} />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button onClick={simpanTokoBaru} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
              <button onClick={() => setShowFormToko(false)} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
            </div>
          </div>
        )}
      </div>

      {showForm && (
        <div style={{ background: '#fff', padding: 14, borderRadius: 10, marginBottom: 12, border: '2px solid #2563eb' }}>
          <b>{editId ? 'Edit User' : 'Tambah User'}</b>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 10 }}>Nama Pengguna</label>
          <input value={editNama} onChange={e => setEditNama(e.target.value.toUpperCase())} disabled={editIsAdmin} placeholder="" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '4px 0', boxSizing: 'border-box', background: editIsAdmin ? '#f3f4f6' : '#fff' }} />
          {editIsAdmin && <div style={{ fontSize: 11, color: '#888' }}>Admin hanya dapat mengubah kata sandi.</div>}
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 6 }}>Kata Sandi {editId ? '(kosongkan kalau tidak diubah)' : ''}</label>
          <input type="password" value={editPass} onChange={e => setEditPass(e.target.value)} placeholder="" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '4px 0', boxSizing: 'border-box' }} />

          {/* BARU: Hak Akses Menu - Header 1x di atas, centang kotak sebaris */}
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 10 }}>Hak Akses Menu</label>
          <div style={{ border: '1px solid #ddd', borderRadius: 8, overflow: 'hidden', marginTop: 6 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 44px 52px 44px 52px', background: '#2563eb', color: '#fff', fontSize: 11, fontWeight: 'bold', textAlign: 'center', padding: '8px 6px' }}>
              <span style={{ textAlign: 'left', paddingLeft: 8 }}>Menu</span>
              <span>Lihat</span>
              <span>Tambah</span>
              <span>Edit</span>
              <span>Hapus</span>
            </div>
            {DAFTAR_MENU.map((m, idx) => (
              <div key={m.id} style={{ display: 'grid', gridTemplateColumns: '1fr 44px 52px 44px 52px', alignItems: 'center', padding: '9px 6px', background: idx % 2 === 0 ? '#fff' : '#f8fafc', borderTop: '1px solid #eee' }}>
                <b style={{ fontSize: 13, paddingLeft: 8 }}>{m.label}</b>
                {DAFTAR_PERM.map(p => {
                  const aktif = (editMenus[m.id] || []).includes(p.id)
                  return (
                    <label key={p.id} style={{ display: 'flex', justifyContent: 'center', cursor: 'pointer' }}>
                      <input type="checkbox" checked={aktif} onChange={() => toggleMenu(m.id, p.id)} style={{ width: 20, height: 20, accentColor: '#2563eb', cursor: 'pointer' }} />
                    </label>
                  )
                })}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Centang kotak di kolomnya. Contoh: centang Tambah otomatis ikut centang Lihat.</div>

          {/* BARU: Akses Toko - kotak centang + Kode Toko */}
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 12 }}>Akses Toko</label>
          <div style={{ fontSize: 11, color: '#888' }}>Batasan jumlah user diatur di Daftar Toko di atas, bukan di sini lagi.</div>
          <div style={{ border: '1px solid #ddd', borderRadius: 8, overflow: 'hidden', marginTop: 6 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '32px 1fr', background: '#f3f4f6', fontSize: 11, fontWeight: 'bold', color: '#666', padding: '7px 10px' }}>
              <span></span>
              <span>Toko (Kode - Nama)</span>
            </div>
            {tokos.map((t, idx) => {
              const aktif = editTokos.includes(String(t.id))
              const terpakai = jumlahUserToko(t.id)
              const max = t.max_users ?? t.limit_user ?? null
              const penuh = max != null && terpakai >= max && !aktif
              return (
                <label key={t.id} style={{ display: 'grid', gridTemplateColumns: '32px 1fr', alignItems: 'center', padding: '9px 10px', background: penuh ? '#fef2f2' : (idx % 2 === 0 ? '#fff' : '#f8fafc'), borderTop: '1px solid #eee', cursor: penuh ? 'not-allowed' : 'pointer', opacity: penuh ? 0.6 : 1 }}>
                  <input type="checkbox" checked={aktif} disabled={penuh} onChange={() => toggleToko(t.id)} style={{ width: 20, height: 20, accentColor: '#2563eb', cursor: penuh ? 'not-allowed' : 'pointer' }} />
                  <span style={{ fontSize: 13, fontWeight: aktif ? 'bold' : 'normal', textTransform: 'uppercase' }}>
                    {String(t.kode_toko || t.id).padStart(3, '0')} - {kapital(t.nama)}
                    {max != null && <span style={{ fontSize: 11, color: penuh ? '#dc2626' : '#888', fontWeight: 'normal' }}> ({terpakai}/{max})</span>}
                    {penuh && <span style={{ fontSize: 11, color: '#dc2626', fontWeight: 'bold' }}> - PENUH</span>}
                    {aktif && <span style={{ fontSize: 11, color: '#2563eb' }}> ✓</span>}
                  </span>
                </label>
              )
            })}
            {tokos.length === 0 && <div style={{ padding: 10, fontSize: 12, color: '#888' }}>Belum ada toko. Tambah di Daftar Toko di atas.</div>}
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button onClick={simpanUser} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            {editId && !editIsAdmin && <button onClick={() => { const u = list.find(x => String(x.id) === String(editId)); if (u) hapusUser(u) }} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>}
            <button onClick={() => { setShowForm(false); setUserTerbukaId(null) }} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      {loading && <div style={{ textAlign: 'center', color: '#888', padding: 12 }}>Loading...</div>}
      {!loading && list.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 12, background: '#fff', borderRadius: 8 }}>Belum ada user.</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
        {list.map(u => (
          <div key={u.id} style={{ background: '#fff', padding: '12px 14px', borderRadius: 10, border: '1px solid #eee' }}>
            <button onClick={() => klikNamaUser(u)} style={{ width: '100%', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', padding: 0 }}>
              <b style={{ textTransform: 'uppercase', color: userTerbukaId === u.id ? '#2563eb' : '#000', textDecoration: userTerbukaId === u.id ? 'underline' : 'none' }}>{u.nama || '-'}</b>
              {isAdminUser(u) && <span style={{ marginLeft: 8, fontSize: 10, fontWeight: 'bold', background: '#2563eb', color: '#fff', padding: '2px 8px', borderRadius: 999 }}>ADMIN - AKSES PENUH</span>}
              <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>{isAdminUser(u) ? 'Semua menu dan semua toko • Hanya dapat mengubah kata sandi' : `Menu: ${Object.keys(parseMenus(u.allowed_menus)).join(', ') || '-'}`}</div>
              {!isAdminUser(u) && <div style={{ fontSize: 12, color: '#888' }}>Toko: {parseTokos(u.allowed_tokos || u.toko_ids).map(id => { const t = tokos.find(x => String(x.id) === String(id)); return t ? `${String(t.kode_toko || t.id).padStart(3, '0')} - ${kapital(t.nama)}` : id }).join(', ') || '-'}</div>}
              <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>🕒 Terakhir login: {formatLoginTerakhir(u.last_login_at || u.terakhir_login || u.last_login)}</div>
              <div style={{ fontSize: 10, color: '#2563eb', marginTop: 2 }}>{userTerbukaId === u.id ? '▼ Tutup' : '▶ Klik nama untuk Edit / Hapus'}</div>
            </button>
          </div>
        ))}
      </div>

      <div style={{ background: '#fff', padding: 14, borderRadius: 10, border: '1px solid #eee', marginBottom: 12 }}>
        <b style={{ fontSize: 15 }}>💾 Backup &amp; Restore</b>
        <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>1 file JSON untuk semua tabel. Simpan di HP / Google Drive.</div>
        <button onClick={downloadBackup} disabled={lagiBackup} style={{ width: '100%', padding: 12, borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer', marginTop: 10 }}>{lagiBackup ? 'Memproses...' : '⬇ Download Backup JSON'}</button>
        <div style={{ fontSize: 12, fontWeight: 'bold', marginTop: 12 }}>Mode Import: Replace saja</div>
        <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>Import akan menghapus semua data yang sekarang, lalu diganti dengan isi file backup. Simpan backup dulu sebelum import.</div>
        <input ref={fileBackupRef} type="file" accept=".json,application/json" onChange={importBackup} style={{ display: 'none' }} />
        <button onClick={() => fileBackupRef.current?.click()} disabled={lagiBackup} style={{ width: '100%', padding: 12, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer', marginTop: 10 }}>↩ Import Backup (Replace - Pilih File JSON)</button>
      </div>

      <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: 14, marginBottom: 12 }}>
        <b style={{ fontSize: 14, color: '#991b1b' }}>🗑 Hapus Transaksi Sebelum Tanggal</b>
        <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>Hanya hapus data transaksi saja. Memo, Akun, Kategori, Toko TIDAK dihapus. Saldo Akun tetap.</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <select value={hapusTokoId} onChange={e => setHapusTokoId(e.target.value)} style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>
            <option value="SEMUA">— Semua Toko —</option>
            {tokos.map(t => <option key={t.id} value={t.id}>{String(t.kode_toko || t.id).padStart(3, '0')} - {kapital(t.nama)}</option>)}
          </select>
          <input type="date" value={hapusSebelumTanggal} onChange={e => setHapusSebelumTanggal(e.target.value)} style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }} />
        </div>
        <button onClick={hapusSebelumTanggalFn} disabled={lagiHapusLama || !hapusSebelumTanggal} style={{ width: '100%', padding: 12, borderRadius: 8, border: 'none', background: lagiHapusLama ? '#fca5a5' : '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer', marginTop: 8 }}>{lagiHapusLama ? 'Menghapus...' : 'Hapus Sebelum Tanggal'}</button>
      </div>

      <div style={{ borderTop: '1px solid #eee', paddingTop: 12, background: '#fff', borderRadius: 10, padding: 14, border: '1px solid #000' }}>
        <b style={{ fontSize: 15 }}>Pengaturan Logo</b>
        <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>Hanya Admin - tampil di layar Login &amp; Sidebar</div>
        <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
          <label style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px dashed #2563eb', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer', textAlign: 'center' }}>📷 {editLogoImg ? 'Ganti Gambar Logo' : 'Upload Gambar Logo'}
            <input ref={fileLogoRef} type="file" accept="image/*" onChange={uploadLogo} style={{ display: 'none' }} />
          </label>
          {editLogoImg && <button onClick={() => setEditLogoImg('')} style={{ padding: 10, borderRadius: 8, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕ Hapus Gambar</button>}
        </div>
        <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>JPG / PNG, maksimal 2MB.</div>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 8 }}>Judul Logo</label>
        <input value={editJudul} onChange={e => setEditJudul(e.target.value)} placeholder="FINANCE" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '4px 0', boxSizing: 'border-box', fontSize: 14 }} />
        <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Keterangan di bawahnya</label>
        <textarea value={editKet} onChange={e => setEditKet(e.target.value)} placeholder="Aplikasi Management Keuangan" rows={2} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '4px 0', boxSizing: 'border-box', fontSize: 14 }} />
        <div style={{ background: '#f3f4f6', borderRadius: 8, padding: 10, textAlign: 'center', marginTop: 8 }}>
          {editLogoImg ? <img src={editLogoImg} alt="Logo" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: '50%' }} /> : <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#2563eb', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, margin: '0 auto' }}>👤</div>}
          <div style={{ fontWeight: 'bold', textTransform: 'uppercase', color: '#2563eb' }}>{editJudul}</div>
          <div style={{ fontSize: 12, color: '#666' }}>{editKet}</div>
          <div style={{ fontSize: 11, color: '#888' }}>↑ Pratinjau di layar login</div>
        </div>
        <button onClick={simpanBranding} style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer', marginTop: 8 }}>Simpan Branding</button>
      </div>
    </div>
  )
}
