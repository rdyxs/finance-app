"use client"
import { useState, useEffect } from 'react'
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

export default function KelolaToko({ user, tokoId, toko, onPilihToko, onTokoChanged }) {
  const [list, setList] = useState([])
  const [allUsers, setAllUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [nama, setNama] = useState('')
  const [selectedUsers, setSelectedUsers] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [editNama, setEditNama] = useState('')
  const [editUsers, setEditUsers] = useState([])
  const [passwordBaru, setPasswordBaru] = useState('')
  const [showGantiPw, setShowGantiPw] = useState(false)
  const [showUserBaru, setShowUserBaru] = useState(false)
  const [userBaruNama, setUserBaruNama] = useState('')
  const [userBaruPass, setUserBaruPass] = useState('')
  const [userBaruMenus, setUserBaruMenus] = useState({ transaksi: ['read'] })
  const [openUserId, setOpenUserId] = useState(null)
  const [editUserNama, setEditUserNama] = useState('')
  const [editUserPass, setEditUserPass] = useState('')
  const [savingUserId, setSavingUserId] = useState(null)

  // BARU: Hapus Transaksi Sebelum Tanggal - sama seperti KelolaUser
  const [hapusTokoId, setHapusTokoId] = useState('')
  const [hapusSebelumTanggal, setHapusSebelumTanggal] = useState('')
  const [jumlahSebelumTanggal, setJumlahSebelumTanggal] = useState(null)
  const [lagiHitungSebelum, setLagiHitungSebelum] = useState(false)
  const [lagiHapusLama, setLagiHapusLama] = useState(false)

  function isAdminUser(u) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  const isAdmin = isAdminUser(user)

  const menuTokoPerms = normalizeMenus(user?.allowed_menus)['toko'] || []
  const dapatLihatToko = isAdmin || menuTokoPerms.includes('read')
  const dapatTambahPengguna = isAdmin || menuTokoPerms.includes('add')
  const dapatEditToko = isAdmin || menuTokoPerms.includes('edit')
  const dapatTambahToko = isAdmin
  const dapatHapusToko = isAdmin

  // BARU: Hak hapus transaksi - Admin atau punya Hapus di menu Transaksi
  const menuTransaksiPerms = normalizeMenus(user?.allowed_menus)['transaksi'] || []
  const dapatHapusTransaksi = isAdmin || menuTransaksiPerms.includes('delete')

  function confirmHapus3x(judul) {
    if (!confirm(`Peringatan 1 dari 3\n\n${judul}\n\nLanjut?`)) return false
    if (!confirm(`Peringatan 2 dari 3\n\n${judul}\nData yang dihapus TIDAK BISA dikembalikan kalau belum di-backup.\n\nYakin tetap lanjut?`)) return false
    if (!confirm(`Peringatan Terakhir (3 dari 3)\n\n${judul}\n\nHapus sekarang?`)) return false
    return true
  }

  function isSaya(u) { return u && String(u.id) === String(user?.id) }

  function bolehLihatToko(tokoIdX) {
    if (isAdmin) return true
    const boleh = (user?.allowed_tokos || []).map(x => String(x))
    return boleh.includes(String(tokoIdX))
  }
  function labelUser(u) {
    if (!u) return '-'
    const n = kapital(u.nama || u.email || String(u.id))
    const e = kapital(u.email || '')
    if (u.nama && u.email && kapital(u.nama) !== kapital(u.email)) return `${n} (${e})`
    return n
  }
  function namaUser(u) { return kapital(u.nama || u.email || String(u.id || '')) }
  function fmtTgl(s) {
    if (!s) return '-'
    try { return new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) }
    catch { return s }
  }
  function usersUntukToko(tokoIdX) {
    return allUsers.filter(u => {
      if (isAdminUser(u)) return false
      const arr = u.allowed_tokos || []
      if (!Array.isArray(arr)) return false
      return arr.map(x => String(x)).includes(String(tokoIdX))
    })
  }
  const usersBukanAdmin = allUsers.filter(u => !isAdminUser(u))

  function punyaAksesTokoYangSama(u) {
    if (!u || !editId) return false
    const arr = u.allowed_tokos || []
    if (!Array.isArray(arr)) return false
    return arr.map(x => String(x)).includes(String(editId))
  }
  function bolehUrusUser(u) {
    if (!u) return false
    if (isAdminUser(u)) return false
    if (isAdmin) return true
    return punyaAksesTokoYangSama(u)
  }
  function bolehHapusUser(u) {
    if (!u) return false
    if (isAdminUser(u)) return false
    if (isAdmin) return true
    if (isSaya(u)) return false
    return punyaAksesTokoYangSama(u)
  }

  async function loadUsers() {
    const { data, error } = await supabase.from('app_users').select('*').order('created_at', { ascending: false })
    if (!error && data) { setAllUsers(data); return data }
    setAllUsers([]); return []
  }
  async function load() {
    setLoading(true)
    const [rToko, rUser] = await Promise.all([
      supabase.from('tokos').select('*').order('created_at', { ascending: false }),
      supabase.from('app_users').select('*').order('created_at', { ascending: false })
    ])
    let tokos = rToko.error ? [] : (rToko.data || [])
    if (!isAdmin) {
      const boleh = (user?.allowed_tokos || []).map(x => String(x))
      tokos = tokos.filter(t => boleh.includes(String(t.id)))
    }
    setList(sortByKode(tokos))
    if (!rUser.error) setAllUsers(rUser.data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [user?.id])

  // BARU: Default toko hapus = toko yang sedang dipilih, kalau tidak ada pakai toko pertama
  useEffect(() => {
    if (!hapusTokoId && list.length > 0) {
      if (tokoId && list.find(t => String(t.id) === String(tokoId))) setHapusTokoId(String(tokoId))
      else setHapusTokoId(String(list[0].id))
    }
  }, [list, tokoId])

  // BARU: Hitung berapa transaksi sebelum tanggal - untuk preview, sesuai toko yang dipilih
  async function hitungSebelumTanggal() {
    if (!hapusTokoId || !hapusSebelumTanggal) { setJumlahSebelumTanggal(null); return }
    if (!bolehLihatToko(hapusTokoId)) { alert('Anda tidak memiliki akses ke toko tersebut.'); setJumlahSebelumTanggal(null); return }
    setLagiHitungSebelum(true)
    let res = await supabase.from('transaksis').select('id').eq('toko_id', hapusTokoId).lt('tanggal', hapusSebelumTanggal)
    if (res.error) res = await supabase.from('transaksi').select('id').eq('toko_id', hapusTokoId).lt('tanggal', hapusSebelumTanggal)
    setLagiHitungSebelum(false)
    if (res.error) return alert('Gagal hitung: ' + res.error.message)
    setJumlahSebelumTanggal(res.data?.length || 0)
  }
  useEffect(() => { if (hapusTokoId && hapusSebelumTanggal && dapatHapusTransaksi) hitungSebelumTanggal() }, [hapusTokoId, hapusSebelumTanggal])

  // BARU: Hapus transaksi sebelum tanggal - hanya transaksi, tidak hapus yang lain
  async function hapusSebelumTanggalFn() {
    if (!dapatHapusTransaksi) return alert('Anda tidak memiliki hak akses Hapus untuk Transaksi.')
    if (!hapusTokoId) return alert('Pilih toko dulu.')
    if (!bolehLihatToko(hapusTokoId)) return alert('Anda tidak memiliki akses ke toko tersebut.')
    if (!hapusSebelumTanggal) return alert('Pilih tanggal dulu.')
    if (jumlahSebelumTanggal == null) await hitungSebelumTanggal()
    const jumlah = jumlahSebelumTanggal ?? 0
    if (jumlah === 0) return alert('Tidak ada transaksi sebelum ' + hapusSebelumTanggal + ' di toko ini.')
    const tokoTampil = list.find(t => String(t.id) === String(hapusTokoId))
    if (!confirmHapus3x(`${jumlah} transaksi sebelum ${hapusSebelumTanggal} di ${labelToko(tokoTampil || { id: hapusTokoId })} akan dihapus.\n\nHANYA data transaksi yang dihapus.\nMemo, Akun, Kategori, Toko TIDAK dihapus.\nTransaksi sesudah tanggal itu AMAN.`)) return
    setLagiHapusLama(true)
    let res = await supabase.from('transaksis').delete().eq('toko_id', hapusTokoId).lt('tanggal', hapusSebelumTanggal)
    if (res.error) res = await supabase.from('transaksi').delete().eq('toko_id', hapusTokoId).lt('tanggal', hapusSebelumTanggal)
    setLagiHapusLama(false)
    if (res.error) return alert('Gagal menghapus: ' + res.error.message)
    alert(`${jumlah} transaksi sebelum ${hapusSebelumTanggal} di ${labelToko(tokoTampil || { id: hapusTokoId })} berhasil dihapus.\nHanya transaksi yang dihapus. Saldo Akun tetap.`)
    setJumlahSebelumTanggal(0)
    setHapusSebelumTanggal('')
    if (onTokoChanged) onTokoChanged()
  }

  function toggleUser(userId, checked, isEdit) {
    if (!isAdmin) return
    if (isEdit) setEditUsers(prev => checked ? [...prev, userId] : prev.filter(x => String(x) !== String(userId)))
    else setSelectedUsers(prev => checked ? [...prev, userId] : prev.filter(x => String(x) !== String(userId)))
  }
  function pilihSemua(isEdit) {
    if (!isAdmin) return
    const semua = usersBukanAdmin.map(u => u.id)
    if (isEdit) setEditUsers(semua)
    else setSelectedUsers(semua)
  }
  function hapusSemua(isEdit) {
    if (!isAdmin) return
    if (isEdit) setEditUsers([])
    else setSelectedUsers([])
  }
  async function syncAksesToko(tokoIdX, userIdsTerpilih) {
    if (!isAdmin) return
    const terpilihSet = new Set((userIdsTerpilih || []).map(x => String(x)))
    for (const u of usersBukanAdmin) {
      const lama = Array.isArray(u.allowed_tokos) ? u.allowed_tokos.map(x => String(x)) : []
      const mauPunya = terpilihSet.has(String(u.id))
      const sudahPunya = lama.includes(String(tokoIdX))
      if (mauPunya === sudahPunya) continue
      let baru = mauPunya ? [...lama, tokoIdX] : lama.filter(x => String(x) !== String(tokoIdX))
      const baruNum = baru.map(x => Number(x)).filter(n => !isNaN(n))
      await supabase.from('app_users').update({ allowed_tokos: baruNum }).eq('id', u.id)
    }
  }
  function bukaTambah() {
    if (!dapatTambahToko) return alert('Hanya Admin yang dapat menambah toko. Pengguna hanya dapat mengubah nama toko.')
    setEditId(null); setNama(''); setSelectedUsers([])
    setShowForm(true); setShowGantiPw(false); setPasswordBaru('')
    setShowUserBaru(false); setUserBaruNama(''); setUserBaruPass(''); setUserBaruMenus({ transaksi: ['read'] })
    setOpenUserId(null)
    loadUsers()
  }
  function bukaEdit(t) {
    if (!bolehLihatToko(t.id)) return alert('Anda tidak memiliki akses ke toko ini.')
    if (!dapatLihatToko) return alert('Anda tidak memiliki hak akses Lihat untuk Kelola Toko.')
    setEditId(t.id); setEditNama(kapital(t.nama || t.name || ''))
    setEditUsers(usersUntukToko(t.id).map(u => u.id))
    setShowForm(true); setShowGantiPw(false); setPasswordBaru('')
    setShowUserBaru(false); setUserBaruNama(''); setUserBaruPass(''); setUserBaruMenus({ transaksi: ['read'] })
    setOpenUserId(null)
  }
  function tutupForm() {
    setShowForm(false); setEditId(null); setNama(''); setSelectedUsers([]); setEditNama(''); setEditUsers([]); setShowGantiPw(false); setPasswordBaru('')
    setShowUserBaru(false); setUserBaruNama(''); setUserBaruPass(''); setUserBaruMenus({ transaksi: ['read'] })
    setOpenUserId(null); setEditUserNama(''); setEditUserPass('')
  }
  function batalUrusUser() { setOpenUserId(null); setEditUserNama(''); setEditUserPass('') }
  function bukaUrusUser(u) {
    if (!bolehUrusUser(u)) return alert('Anda tidak dapat mengelola pengguna ini. Pengguna tersebut tidak memiliki akses ke toko ini.')
    if (String(openUserId) === String(u.id)) { batalUrusUser(); return }
    setOpenUserId(u.id)
    setEditUserNama(kapital(u.nama || u.email || ''))
    setEditUserPass('')
  }
  async function simpanUrusUser(u) {
    if (!bolehUrusUser(u)) return alert('Anda tidak dapat mengelola pengguna ini.')
    const namaBaru = kapital(editUserNama.trim())
    if (!namaBaru) return alert('Nama pengguna tidak boleh kosong.')
    const { data: cek } = await supabase.from('app_users').select('id,nama,email').or(`nama.ilike.${namaBaru},email.ilike.${namaBaru}`).limit(5)
    const duplikat = (cek || []).find(x => String(x.id) !== String(u.id))
    if (duplikat) { alert('Nama "' + namaBaru + '" sudah digunakan oleh pengguna lain. Nama harus berbeda, tidak boleh sama dengan pengguna lain.'); return }
    const payload = { nama: namaBaru, email: namaBaru }
    if (editUserPass.trim()) {
      if (editUserPass.trim().length < 3) return alert('Kata sandi minimal 3 karakter.')
      payload.password = editUserPass.trim()
    }
    setSavingUserId(u.id)
    const { error } = await supabase.from('app_users').update(payload).eq('id', u.id)
    setSavingUserId(null)
    if (error) return alert('Gagal menyimpan pengguna: ' + error.message)
    alert('Pengguna berhasil diperbarui menjadi "' + namaBaru + '".')
    batalUrusUser()
    load(); loadUsers()
    if (onTokoChanged) onTokoChanged()
  }
  async function hapusUserDariToko(u) {
    if (!bolehHapusUser(u)) {
      if (isSaya(u)) return alert('Anda tidak dapat menghapus akun Anda sendiri.')
      return alert('Anda tidak dapat menghapus pengguna ini. Pengguna tersebut tidak memiliki akses ke toko ini.')
    }
    if (isAdminUser(u)) return alert('Pengguna admin tidak dapat dihapus dari sini.')
    if (!confirm(`Apakah Anda yakin ingin menghapus pengguna "${namaUser(u)}"?\nPengguna ini akan dihapus dari semua toko.`)) return
    const { error } = await supabase.from('app_users').delete().eq('id', u.id)
    if (error) return alert('Gagal menghapus pengguna: ' + error.message)
    batalUrusUser()
    load(); loadUsers()
    if (onTokoChanged) onTokoChanged()
  }
  function toggleUserBaruMenu(menuId) {
    setUserBaruMenus(prev => {
      const next = { ...prev }
      if (next[menuId]) delete next[menuId]
      else next[menuId] = ['read']
      return next
    })
  }
  function toggleUserBaruPerm(menuId, permId) {
    setUserBaruMenus(prev => {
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
  async function simpanUserBaru() {
    if (!dapatTambahPengguna) return alert('Anda tidak memiliki hak akses Tambah untuk membuat pengguna baru. Hak akses diatur di Kelola Pengguna.')
    const namaU = kapital(userBaruNama.trim())
    if (!namaU) return alert('Nama pengguna baru belum diisi.')
    if (!userBaruPass.trim()) return alert('Kata sandi pengguna baru belum diisi.')
    if (Object.keys(userBaruMenus).length === 0) return alert('Pilih minimal 1 menu untuk pengguna ini.')
    const { data: cek } = await supabase.from('app_users').select('id').or(`nama.ilike.${namaU},email.ilike.${namaU}`).limit(1)
    if (cek && cek.length > 0) return alert('Nama "' + namaU + '" sudah digunakan oleh pengguna lain. Nama harus berbeda, tidak boleh sama dengan pengguna lain.')

    let tokoIdTarget = editId
    if (!tokoIdTarget) {
      if (!isAdmin) return alert('Hanya Admin yang dapat menambah toko.')
      if (!nama.trim()) return alert('Nama toko belum diisi. Silakan isi nama toko terlebih dahulu, kemudian buat penggunanya.')
      let kodeBaru = '001'
      try {
        const nums = list.map(t => parseInt(kodeTokoOf(t), 10)).filter(n => !isNaN(n))
        kodeBaru = String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0')
      } catch {}
      const rToko = await supabase.from('tokos').insert([{ nama: kapital(nama.trim()), is_active: true, kode_toko: kodeBaru }]).select().single()
      if (rToko.error) {
        if (String(rToko.error.message || '').includes('kode_toko')) {
          const r2 = await supabase.from('tokos').insert([{ nama: kapital(nama.trim()), is_active: true }]).select().single()
          if (r2.error) return alert(r2.error.message)
          tokoIdTarget = r2.data.id
        } else return alert(rToko.error.message)
      } else tokoIdTarget = rToko.data.id
      setEditId(tokoIdTarget)
    }

    const tokoTargetAwal = list.find(t => String(t.id) === String(tokoIdTarget))
    const maxUserToko = tokoTargetAwal?.max_users ?? tokoTargetAwal?.limit_user ?? null
    if (maxUserToko != null && maxUserToko !== '') {
      const jumlahSekarang = usersUntukToko(tokoIdTarget).length
      if (jumlahSekarang >= Number(maxUserToko)) {
        return alert('Jumlah pengguna di toko ' + labelToko(tokoTargetAwal || { id: tokoIdTarget }) + ' sudah mencapai batas maksimal.\nTerisi: ' + jumlahSekarang + ' / Maksimal ' + maxUserToko + ' pengguna.\nSilakan hubungi Admin untuk menaikkan Max.User toko tersebut di Kelola Pengguna.')
      }
    }

    let menusUntukBaru = userBaruMenus
    if (!isAdmin) {
      const menusPembuat = normalizeMenus(user?.allowed_menus)
      menusUntukBaru = {}
      Object.keys(userBaruMenus).forEach(mid => {
        const permsPembuat = menusPembuat[mid] || []
        const permsMinta = (userBaruMenus[mid] || []).filter(p => permsPembuat.includes(p))
        if (permsMinta.length > 0) menusUntukBaru[mid] = permsMinta
      })
      if (Object.keys(menusUntukBaru).length === 0) return alert('Pengguna baru tidak dapat diberi akses menu yang tidak Anda miliki.')
    }

    const payload = { nama: namaU, email: namaU, password: userBaruPass.trim(), allowed_tokos: [Number(tokoIdTarget)], allowed_menus: menusUntukBaru }
    const { error } = await supabase.from('app_users').insert([payload])
    if (error) {
      if (String(error.message || '').includes('allowed_menus')) {
        const r2 = await supabase.from('app_users').insert([{ nama: namaU, email: namaU, password: userBaruPass.trim(), allowed_tokos: [Number(tokoIdTarget)], akses_menu: menusUntukBaru }])
        if (r2.error) return alert(r2.error.message)
      } else return alert(error.message)
    }
    const tokoTarget = list.find(t => String(t.id) === String(tokoIdTarget))
    alert('Pengguna ' + namaU + ' berhasil dibuat untuk toko ' + labelToko(tokoTarget || { id: tokoIdTarget }) + '.\nMasuk menggunakan: Nomor Toko ' + kodeTokoOf(tokoTarget || { id: tokoIdTarget }) + ' + Nama ' + namaU)
    setShowUserBaru(false); setUserBaruNama(''); setUserBaruPass(''); setUserBaruMenus({ transaksi: ['read'] })
    load(); loadUsers()
    if (onTokoChanged) onTokoChanged()
  }
  async function simpanTambah() {
    if (!dapatTambahToko) return alert('Hanya Admin yang dapat menambah toko. Pengguna hanya dapat mengubah nama toko.')
    if (!nama.trim()) return alert('Nama toko belum diisi.')
    let kodeBaru = '001'
    try {
      const nums = list.map(t => parseInt(kodeTokoOf(t), 10)).filter(n => !isNaN(n))
      kodeBaru = String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0')
    } catch {}
    const { data, error } = await supabase.from('tokos').insert([{ nama: kapital(nama.trim()), is_active: true, kode_toko: kodeBaru }]).select().single()
    if (error) {
      if (String(error.message || '').includes('kode_toko')) {
        const r2 = await supabase.from('tokos').insert([{ nama: kapital(nama.trim()), is_active: true }]).select().single()
        if (r2.error) return alert(r2.error.message)
        if (selectedUsers.length > 0) await syncAksesToko(r2.data.id, selectedUsers)
        tutupForm(); load(); if (onTokoChanged) onTokoChanged()
        return
      }
      return alert(error.message)
    }
    if (selectedUsers.length > 0) await syncAksesToko(data.id, selectedUsers)
    tutupForm(); load(); if (onTokoChanged) onTokoChanged()
  }
  async function simpanEdit() {
    if (!bolehLihatToko(editId)) return alert('Anda tidak memiliki akses ke toko ini.')
    if (!dapatEditToko) return alert('Anda tidak memiliki hak akses Edit untuk mengubah toko ini.')
    if (!editNama.trim()) return alert('Nama toko belum diisi.')
    const { error } = await supabase.from('tokos').update({ nama: kapital(editNama.trim()) }).eq('id', editId)
    if (error) return alert(error.message)
    if (isAdmin) await syncAksesToko(editId, editUsers)
    tutupForm(); load(); if (onTokoChanged) onTokoChanged()
  }
  async function simpanPassword() {
    if (!passwordBaru.trim()) return alert('Kata sandi baru belum diisi.')
    if (passwordBaru.trim().length < 3) return alert('Kata sandi minimal 3 karakter.')
    const { error } = await supabase.from('app_users').update({ password: passwordBaru.trim() }).eq('id', user.id)
    if (error) return alert(error.message)
    alert('Kata sandi berhasil diubah.')
    setPasswordBaru(''); setShowGantiPw(false)
  }
  async function hapus(t) {
    if (!dapatHapusToko) return alert('Hanya Admin yang dapat menghapus toko.')
    if (!confirm(`Apakah Anda yakin ingin menghapus toko "${t.nama || t.name}"?`)) return
    const { error } = await supabase.from('tokos').delete().eq('id', t.id)
    if (error) return alert(error.message)
    load(); if (onTokoChanged) onTokoChanged()
  }
  async function toggleAktif(t) {
    if (!isAdmin) return alert('Hanya Admin yang dapat mengubah status Aktif / Nonaktif toko.')
    const baru = t.is_active === false ? true : false
    setList(prev => sortByKode(prev.map(x => x.id === t.id ? { ...x, is_active: baru } : x)))
    const { error } = await supabase.from('tokos').update({ is_active: baru }).eq('id', t.id)
    if (error) { alert(error.message); setList(prev => sortByKode(prev.map(x => x.id === t.id ? { ...x, is_active: !baru } : x))) }
    else if (onTokoChanged) onTokoChanged()
  }

  if (loading) return <div style={{ padding: 16, textAlign: 'center' }}>Memuat...</div>
  if (!dapatLihatToko) {
    return <div style={{ padding: 16, textAlign: 'center', color: '#888' }}>Anda tidak memiliki hak akses Lihat untuk Kelola Toko.<br />Hak akses diatur di Kelola Pengguna.</div>
  }
  const tokoEdit = list.find(t => String(t.id) === String(editId))
  const dapatSimpanForm = editId ? dapatEditToko : dapatTambahToko
  const daftarUserForm = editId ? (isAdmin ? usersBukanAdmin : usersUntukToko(editId)) : usersBukanAdmin

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>🏪 Kelola Toko</b>
        {dapatTambahToko && <button onClick={showForm && !editId ? tutupForm : bukaTambah} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{showForm && !editId ? 'Tutup' : '+ Tambah Toko'}</button>}
      </div>

      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? (isAdmin ? `Edit Toko - ${labelToko(tokoEdit || { id: editId, nama: editNama })}` : 'Edit Nama Toko Saya') : 'Tambah Toko'}</b>
          {!dapatEditToko && editId && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 6 }}>Anda hanya dapat melihat toko ini. Anda tidak memiliki hak akses Edit.</div>}

          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Nama Toko</label>
          {editId && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
              <span style={{ fontSize: 28, fontWeight: '900', color: '#2563eb', letterSpacing: 2, lineHeight: 1, border: '2px solid #2563eb', borderRadius: 8, padding: '6px 12px', background: '#eef2ff' }}>{kodeTokoOf(tokoEdit || { id: editId })}</span>
              <span style={{ fontSize: 12, color: '#888' }}>Kode Toko</span>
            </div>
          )}
          <input value={editId ? editNama : nama} onChange={e => editId ? setEditNama(kapital(e.target.value)) : setNama(kapital(e.target.value))} placeholder="NAMA TOKO" disabled={editId ? !dapatEditToko : !dapatTambahToko} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', textTransform: 'uppercase', background: (editId ? !dapatEditToko : !dapatTambahToko) ? '#f3f4f6' : '#fff' }} />
          {!editId && <div style={{ fontSize: 12, color: '#888' }}>Kode toko dibuat otomatis: toko baru akan mendapatkan nomor berikutnya. Hanya Admin yang dapat menambah toko.</div>}

          {editId && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
                <b style={{ fontSize: 13 }}>Pengguna yang dapat mengakses toko ini</b>
                {isAdmin && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => pilihSemua(!!editId)} style={{ padding: '4px 8px', borderRadius: 6, border: 'none', background: '#eef2ff', fontSize: 11, fontWeight: 'bold', cursor: 'pointer' }}>Pilih Semua</button>
                    <button onClick={() => hapusSemua(!!editId)} style={{ padding: '4px 8px', borderRadius: 6, border: 'none', background: '#fee2e2', fontSize: 11, fontWeight: 'bold', cursor: 'pointer' }}>Hapus Semua</button>
                  </div>
                )}
              </div>
              <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Klik nama pengguna untuk mengubah nama, kata sandi, atau menghapus pengguna tersebut.</div>
              <div style={{ border: '1px solid #eee', borderRadius: 8, marginTop: 6, overflow: 'hidden' }}>
                {daftarUserForm.map((u, idx) => {
                  const dicentang = (editId ? editUsers : selectedUsers).map(x => String(x)).includes(String(u.id))
                  const terbuka = String(openUserId) === String(u.id)
                  const bisaUrus = bolehUrusUser(u)
                  const bisaHapus = bolehHapusUser(u)
                  return (
                    <div key={u.id} style={{ borderTop: idx === 0 ? 'none' : '1px solid #f0f0f0', background: terbuka ? '#f0f7ff' : '#fff' }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '10px' }}>
                        {isAdmin && <input type="checkbox" checked={dicentang} onChange={e => toggleUser(u.id, e.target.checked, !!editId)} />}
                        <button onClick={() => bukaUrusUser(u)} disabled={!bisaUrus} style={{ flex: 1, textAlign: 'left', border: 'none', background: 'transparent', fontSize: 13, fontWeight: terbuka ? 'bold' : 'normal', color: bisaUrus ? '#2563eb' : '#333', cursor: bisaUrus ? 'pointer' : 'default', padding: 0, textTransform: 'uppercase' }}>
                          {labelUser(u)} {bisaUrus ? (terbuka ? '▲' : '▼') : ''} {isSaya(u) ? ' (Saya)' : ''}
                        </button>
                        {!bisaUrus && <span style={{ fontSize: 11, color: '#888' }}>Hanya dapat dilihat</span>}
                      </div>
                      {terbuka && bisaUrus && (
                        <div style={{ padding: '0 10px 12px 32px', background: '#f0f7ff' }}>
                          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Ubah Nama Pengguna <span style={{ color: '#dc2626' }}>* Nama harus berbeda, tidak boleh sama dengan pengguna lain</span></label>
                          <input value={editUserNama} onChange={e => setEditUserNama(kapital(e.target.value))} placeholder="Nama baru - harus berbeda" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', textTransform: 'uppercase' }} />
                          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Ubah Kata Sandi <span style={{ color: '#888', fontWeight: 'normal' }}>(Kosongkan apabila tidak diubah)</span></label>
                          <input type="password" value={editUserPass} onChange={e => setEditUserPass(e.target.value)} placeholder="Kata sandi baru" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
                          <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                            <button onClick={() => simpanUrusUser(u)} disabled={savingUserId === u.id} style={{ flex: 1, padding: 9, borderRadius: 8, border: 'none', background: savingUserId === u.id ? '#93c5fd' : '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer', fontSize: 12 }}>{savingUserId === u.id ? 'Menyimpan...' : 'Simpan'}</button>
                            {bisaHapus && <button onClick={() => hapusUserDariToko(u)} style={{ flex: 1, padding: 9, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer', fontSize: 12 }}>Hapus</button>}
                            <button onClick={batalUrusUser} style={{ flex: 1, padding: 9, borderRadius: 8, border: 'none', background: '#fda4af', color: '#fff', fontWeight: 'bold', cursor: 'pointer', fontSize: 12 }}>Batal</button>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
                {daftarUserForm.length === 0 && <div style={{ padding: 10, fontSize: 13, color: '#888' }}>Belum ada pengguna yang dapat mengakses toko ini.</div>}
              </div>
            </>
          )}

          {dapatTambahPengguna && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                <b style={{ fontSize: 13 }}>👤 Buat Pengguna Baru untuk Toko Ini</b>
                <button onClick={() => setShowUserBaru(!showUserBaru)} style={{ padding: '4px 10px', borderRadius: 20, border: 'none', background: '#2563eb', color: '#fff', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>{showUserBaru ? 'Tutup' : '+ Buat Pengguna'}</button>
              </div>
              {showUserBaru && (
                <div style={{ background: '#f0f7ff', padding: 12, borderRadius: 8, marginTop: 8 }}>
                  <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 'bold' }}>Pengguna ini secara otomatis hanya dapat mengakses toko {editId ? labelToko(list.find(t => String(t.id) === String(editId)) || { id: editId }) : 'ini'} saja. Nama harus berbeda, tidak boleh sama dengan pengguna lain.</div>
                  {(() => {
                    const tTarget = list.find(t => String(t.id) === String(editId))
                    const maxV = tTarget?.max_users ?? tTarget?.limit_user ?? null
                    const terisi = editId ? usersUntukToko(editId).length : 0
                    return <div style={{ fontSize: 11, color: '#92400e', marginTop: 6 }}>{maxV == null || maxV === '' ? `Toko ini: Terisi ${terisi} pengguna / Tanpa Batas` : `Toko ini: Terisi ${terisi} / Maksimal ${maxV} pengguna`}</div>
                  })()}
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 8 }}>Nama Pengguna Baru</label>
                  <input value={userBaruNama} onChange={e => setUserBaruNama(kapital(e.target.value))} placeholder="ABC - Harus berbeda" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', textTransform: 'uppercase' }} />
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Kata Sandi Pengguna Baru</label>
                  <input value={userBaruPass} onChange={e => setUserBaruPass(e.target.value)} placeholder="••••••" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
                  <b style={{ fontSize: 12 }}>Akses Menu Pengguna Ini</b>
                  {!isAdmin && <div style={{ fontSize: 11, color: '#888' }}>Anda hanya dapat memberi akses menu yang Anda miliki.</div>}
                  <div style={{ border: '1px solid #eee', borderRadius: 8, marginTop: 6, overflow: 'hidden', background: '#fff' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: GRID_COLS, gap: 8, alignItems: 'center', padding: '8px 10px', background: '#f3f4f6', fontSize: 11, fontWeight: 'bold', textAlign: 'center' }}>
                      <div style={{ textAlign: 'left' }}>Menu</div><div>Lihat</div><div>Tambah</div><div>Edit</div><div>Hapus</div>
                    </div>
                    {ALL_MENUS.map((m, idx) => {
                      const aktif = !!userBaruMenus[m.id]
                      const perms = userBaruMenus[m.id] || []
                      return (
                        <div key={m.id} style={{ display: 'grid', gridTemplateColumns: GRID_COLS, gap: 8, alignItems: 'center', padding: '10px', borderTop: idx === 0 ? 'none' : '1px solid #f0f0f0', background: aktif ? '#f0f7ff' : '#fff' }}>
                          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, cursor: 'pointer' }}>
                            <input type="checkbox" checked={aktif} onChange={() => toggleUserBaruMenu(m.id)} /> {m.label}
                          </label>
                          {ALL_PERMS.map(p => (
                            <div key={p.id} style={{ display: 'flex', justifyContent: 'center' }}>
                              <input type="checkbox" disabled={!aktif} checked={perms.includes(p.id)} onChange={() => toggleUserBaruPerm(m.id, p.id)} style={{ width: 16, height: 16 }} />
                            </div>
                          ))}
                        </div>
                      )
                    })}
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                    <button onClick={simpanUserBaru} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
                    <button onClick={() => { setShowUserBaru(false); setUserBaruNama(''); setUserBaruPass(''); setUserBaruMenus({ transaksi: ['read'] }) }} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fda4af', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
                  </div>
                </div>
              )}
            </>
          )}

          {!showUserBaru && (
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              {dapatSimpanForm && <button onClick={editId ? simpanEdit : simpanTambah} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>}
              {editId && dapatHapusToko && <button onClick={() => hapus(list.find(t => String(t.id) === String(editId)))} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>}
              <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fda4af', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
            </div>
          )}
        </div>
      )}

      <b style={{ display: 'block', fontSize: 14, marginBottom: 8 }}>Daftar Toko</b>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {list.map(t => {
          const aktif = t.is_active !== false
          const isPilih = String(t.id) === String(tokoId)
          const usersToko = usersUntukToko(t.id)
          const maxV = t.max_users ?? t.limit_user ?? null
          return (
            <div
              key={t.id}
              onClick={() => {
                if (onPilihToko) onPilihToko(t.id)
                bukaEdit(t)
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              style={{ background: '#fff', padding: 12, borderRadius: 10, boxShadow: '0 2px 8px rgba(0,0,0,0.04)', border: isPilih ? '2px solid #2563eb' : '1px solid #eee', opacity: aktif ? 1 : 0.6, cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ fontSize: 15, textTransform: 'uppercase' }}>{labelToko(t)}</b>
                  <div style={{ fontSize: 12, color: aktif ? '#16a34a' : '#888', fontWeight: 'bold' }}>• {aktif ? 'Aktif' : 'Nonaktif'}</div>
                  <div style={{ fontSize: 12, color: '#888' }}>{fmtTgl(t.created_at)}</div>
                  <div style={{ fontSize: 12, color: '#2563eb' }}>
                    Pengguna: {usersToko.length > 0 ? usersToko.map(u => namaUser(u)).join(', ') : 'Belum ada pengguna yang dapat mengakses'}
                  </div>
                  <div style={{ fontSize: 11, color: '#92400e' }}>{maxV == null || maxV === '' ? `Pengguna: ${usersToko.length} / Tanpa Batas` : `Pengguna: ${usersToko.length} / Maksimal ${maxV}`}</div>
                  {isPilih && <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 'bold' }}>✓ Sedang dipilih</div>}
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0, alignItems: 'center' }} onClick={e => e.stopPropagation()}>
                  {isAdmin && (
                    <label style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>
                      <input type="checkbox" checked={!!aktif} onChange={() => toggleAktif(t)} /> Aktif
                    </label>
                  )}
                  {dapatHapusToko && <button onClick={() => hapus(t)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', cursor: 'pointer' }}>Hapus</button>}
                </div>
              </div>
            </div>
          )
        })}
        {list.length === 0 && <div style={{ textAlign: 'center', color: '#888', fontSize: 13 }}>Belum ada toko yang dapat Anda akses.</div>}
      </div>

      {/* BARU: Hapus Transaksi Sebelum Tanggal - sama seperti KelolaUser */}
      {dapatHapusTransaksi && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: 14, marginTop: 16 }}>
          <b style={{ fontSize: 14, color: '#991b1b' }}>🗑 Hapus Transaksi Sebelum Tanggal</b>
          <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>Hanya hapus data transaksi saja. Memo, Akun, Kategori, Toko TIDAK dihapus. Saldo Akun tetap. Hanya toko yang Anda punya akses.</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <select value={hapusTokoId} onChange={e => setHapusTokoId(e.target.value)} style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>
              {list.map(t => <option key={t.id} value={t.id}>{labelToko(t)}</option>)}
            </select>
            <input type="date" value={hapusSebelumTanggal} onChange={e => setHapusSebelumTanggal(e.target.value)} style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #ddd', background: '#fff' }} />
          </div>

          {hapusSebelumTanggal && (
            <div style={{ background: '#fff', border: '1px solid #fecaca', borderRadius: 8, marginTop: 10, padding: '10px', textAlign: 'center', fontSize: 13, fontWeight: 'bold', color: jumlahSebelumTanggal === 0 ? '#16a34a' : '#991b1b' }}>
              {lagiHitungSebelum ? 'Menghitung...' : jumlahSebelumTanggal == null ? 'Menghitung...' : jumlahSebelumTanggal === 0 ? `Tidak ada transaksi sebelum ${hapusSebelumTanggal} di toko ini.` : `${jumlahSebelumTanggal} transaksi sebelum ${hapusSebelumTanggal} akan dihapus.`}
            </div>
          )}

          <button onClick={hapusSebelumTanggalFn} disabled={lagiHapusLama || !hapusSebelumTanggal || !jumlahSebelumTanggal} style={{ width: '100%', padding: 12, borderRadius: 8, border: 'none', background: lagiHapusLama ? '#fca5a5' : '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer', marginTop: 10, opacity: (!hapusSebelumTanggal || !jumlahSebelumTanggal) ? 0.5 : 1 }}>{lagiHapusLama ? 'Menghapus...' : 'Hapus Sebelum Tanggal'}</button>
        </div>
      )}
      {!dapatHapusTransaksi && (
        <div style={{ background: '#f3f4f6', borderRadius: 10, padding: 12, marginTop: 16, fontSize: 12, color: '#888', textAlign: 'center' }}>Anda tidak memiliki hak akses Hapus untuk Transaksi, jadi menu Hapus Transaksi Sebelum Tanggal tidak tampil. Hak akses diatur di Kelola Pengguna.</div>
      )}
    </div>
  )
}
