"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Dashboard({ user, tokoId, toko, onMenu, visibleMenus, perms }) {
  // === AKSES ===
  function normalizeMenus(raw) {
    if (!raw) return {}
    if (Array.isArray(raw)) { const o = {}; raw.forEach(m => { o[m] = ['read'] }); return o }
    return raw || {}
  }
  function isAdminUser(u) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  function bolehLihat(id) {
    if (isAdminUser(user)) return true
    if (visibleMenus) return visibleMenus.some(m => m.id === id)
    const map = normalizeMenus(user?.allowed_menus)
    return (map[id] || []).includes('read')
  }
  function permsUntuk(id) {
    if (isAdminUser(user)) return ['read', 'add', 'edit', 'delete']
    if (typeof perms === 'function') return perms(id)
    const map = normalizeMenus(user?.allowed_menus)
    return map[id] || []
  }

  const [akuns, setAkuns] = useState([])
  const [trx, setTrx] = useState([])
  const [memos, setMemos] = useState([])
  const [kategoris, setKategoris] = useState([])
  const [loading, setLoading] = useState(true)

  const [selectedAkun, setSelectedAkun] = useState(null)
  const [historiAkun, setHistoriAkun] = useState([])

  // Form Transaksi
  const [showTrxForm, setShowTrxForm] = useState(false)
  const [editTrxId, setEditTrxId] = useState(null)
  const [trxJenis, setTrxJenis] = useState('keluar')
  const [trxKategori, setTrxKategori] = useState('')
  const [trxAkunId, setTrxAkunId] = useState('')
  const [trxJumlah, setTrxJumlah] = useState('')
  const [trxKeterangan, setTrxKeterangan] = useState('')
  const [trxTanggal, setTrxTanggal] = useState(() => new Date().toISOString().slice(0, 10))

  // Form Memo
  const [showMemoForm, setShowMemoForm] = useState(false)
  const [editMemoId, setEditMemoId] = useState(null)
  const [memoJudul, setMemoJudul] = useState('')
  const [memoIsi, setMemoIsi] = useState('')
  const [memoJatuhTempo, setMemoJatuhTempo] = useState('')
  const [memoSelesai, setMemoSelesai] = useState(false)

  const tokoIdNum = tokoId ? Number(tokoId) : null
  const tanggalHariIni = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  async function loadAll() {
    if (!tokoIdNum) { setAkuns([]); setTrx([]); setMemos([]); setLoading(false); return }
    setLoading(true)
    const [rAkun, rTrx, rMemo, rKat] = await Promise.all([
      supabase.from('akuns').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true }),
      supabase.from('transaksis').select('*').order('tanggal', { ascending: false }).limit(100),
      supabase.from('memos').select('*').eq('toko_id', tokoIdNum).order('created_at', { ascending: false }),
      supabase.from('kategoris').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true }),
    ])
    const akunsData = rAkun.data || []
    setAkuns(akunsData)
    const akunIds = akunsData.map(a => a.id)
    setTrx((rTrx.data || []).filter(t => akunIds.includes(t.akun_id)))
    setMemos(rMemo.data || [])
    setKategoris(rKat.data || [])
    setLoading(false)
  }
  useEffect(() => { loadAll() }, [tokoId])
  useEffect(() => {
    function onTambah() { bukaTambahTrx() }
    window.addEventListener('dashboard-tambah-transaksi', onTambah)
    return () => window.removeEventListener('dashboard-tambah-transaksi', onTambah)
  }, [akuns, kategoris, tokoId])

  function nilai(t) { return Number(t.jumlah ?? t.nominal ?? t.amount ?? 0) || 0 }
  function fmt(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
  function saldoAkun(akunId) {
    let s = 0
    trx.filter(t => String(t.akun_id) === String(akunId)).forEach(t => {
      if (String(t.jenis || '').toLowerCase() === 'masuk') s += nilai(t)
      else s -= nilai(t)
    })
    return s
  }
  const totalSaldo = akuns.reduce((s, a) => s + saldoAkun(a.id), 0)

  async function bukaHistoriAkun(akun) {
    if (!bolehLihat('akun')) return alert('Kamu tidak punya akses Lihat Akun')
    setSelectedAkun(akun)
    const list = trx.filter(t => String(t.akun_id) === String(akun.id)).sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || '')))
    setHistoriAkun(list)
  }

  // === TRANSAKSI ===
  function bukaTambahTrx() {
    if (!permsUntuk('transaksi').includes('add')) return alert('Kamu tidak punya akses Tambah Transaksi')
    setEditTrxId(null); setTrxJenis('keluar'); setTrxKategori(''); setTrxAkunId(akuns[0]?.id || ''); setTrxJumlah(''); setTrxKeterangan(''); setTrxTanggal(new Date().toISOString().slice(0, 10))
    setShowTrxForm(true); setShowMemoForm(false)
  }
  function bukaEditTrx(t) {
    if (!permsUntuk('transaksi').includes('edit')) return alert('Kamu tidak punya akses Edit Transaksi')
    setEditTrxId(t.id); setTrxJenis(String(t.jenis || 'keluar').toLowerCase()); setTrxKategori(t.kategori || ''); setTrxAkunId(t.akun_id || ''); setTrxJumlah(String(nilai(t))); setTrxKeterangan(t.keterangan || ''); setTrxTanggal(String(t.tanggal || '').slice(0, 10))
    setShowTrxForm(true); setShowMemoForm(false)
  }
  async function simpanTrx() {
    if (!trxAkunId) return alert('Pilih akun dulu')
    if (!trxJumlah || Number(trxJumlah) <= 0) return alert('Jumlah harus diisi')
    const payload = { akun_id: Number(trxAkunId), jenis: trxJenis, kategori: trxKategori || '-', jumlah: Number(trxJumlah), keterangan: trxKeterangan || '-', tanggal: trxTanggal }
    if (editTrxId) {
      const { error } = await supabase.from('transaksis').update(payload).eq('id', editTrxId)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('transaksis').insert([payload])
      if (error) return alert(error.message)
    }
    setShowTrxForm(false); setEditTrxId(null); loadAll()
  }
  async function hapusTrxDariFormEdit() {
    if (!permsUntuk('transaksi').includes('delete')) return alert('Kamu tidak punya akses Hapus Transaksi')
    if (!editTrxId) return
    if (!confirm('Yakin hapus transaksi ini?')) return
    const { error } = await supabase.from('transaksis').delete().eq('id', editTrxId)
    if (error) return alert(error.message)
    setShowTrxForm(false); setEditTrxId(null); loadAll()
  }
  async function hapusTrx(t) {
    if (!permsUntuk('transaksi').includes('delete')) return alert('Kamu tidak punya akses Hapus Transaksi')
    if (!confirm('Yakin hapus transaksi ini?')) return
    const { error } = await supabase.from('transaksis').delete().eq('id', t.id)
    if (error) return alert(error.message)
    loadAll()
    if (selectedAkun) setHistoriAkun(prev => prev.filter(x => x.id !== t.id))
  }

  // === MEMO ===
  function bukaTambahMemo() {
    if (!permsUntuk('memo').includes('add')) return alert('Kamu tidak punya akses Tambah Memo')
    setEditMemoId(null); setMemoJudul(''); setMemoIsi(''); setMemoJatuhTempo(''); setMemoSelesai(false)
    setShowMemoForm(true); setShowTrxForm(false)
  }
  function bukaEditMemo(m) {
    if (!permsUntuk('memo').includes('edit')) return alert('Kamu tidak punya akses Edit Memo')
    setEditMemoId(m.id); setMemoJudul(m.judul || m.title || ''); setMemoIsi(m.isi || m.keterangan || ''); setMemoJatuhTempo(String(m.jatuh_tempo || '').slice(0, 10)); setMemoSelesai(!!m.selesai)
    setShowMemoForm(true); setShowTrxForm(false)
  }
  async function simpanMemo() {
    if (!memoJudul.trim()) return alert('Judul memo belum diisi')
    const payload = { toko_id: tokoIdNum, judul: memoJudul.trim(), isi: memoIsi, keterangan: memoIsi, jatuh_tempo: memoJatuhTempo || null, selesai: memoSelesai }
    if (editMemoId) {
      const { error } = await supabase.from('memos').update(payload).eq('id', editMemoId)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('memos').insert([payload])
      if (error) return alert(error.message)
    }
    setShowMemoForm(false); setEditMemoId(null); loadAll()
  }
  async function hapusMemo() {
    if (!permsUntuk('memo').includes('delete')) return alert('Kamu tidak punya akses Hapus Memo')
    if (!editMemoId) return
    if (!confirm('Yakin hapus memo ini?')) return
    const { error } = await supabase.from('memos').delete().eq('id', editMemoId)
    if (error) return alert(error.message)
    setShowMemoForm(false); setEditMemoId(null); loadAll()
  }
  async function toggleMemoSelesai(m) {
    if (!permsUntuk('memo').includes('edit')) return alert('Kamu tidak punya akses Edit Memo')
    await supabase.from('memos').update({ selesai: !m.selesai }).eq('id', m.id)
    loadAll()
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      {/* Kartu toko */}
      <div style={{ background: '#fff', border: '2px solid #111', borderRadius: 12, padding: '14px 16px' }}>
        <div style={{ fontSize: 24, fontWeight: '900', textTransform: 'uppercase', lineHeight: 1.2 }}>{toko ? (toko.nama || toko.nama_toko || toko.name) : 'Belum ada toko yang bisa diakses'}</div>
        <div style={{ marginTop: 6, fontSize: 16, fontWeight: 'bold' }}>
          <span style={{ color: '#2563eb', textTransform: 'uppercase' }}>{user?.email || user?.nama || '-'}</span>
          <span style={{ color: '#aaa', margin: '0 8px' }}>•</span>
          <span>{tanggalHariIni}</span>
        </div>
      </div>

      {/* Form Transaksi */}
      {showTrxForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginTop: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b>{editTrxId ? 'Edit Transaksi' : 'Tambah Transaksi'}</b>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button onClick={() => setTrxJenis('masuk')} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: trxJenis === 'masuk' ? '#16a34a' : '#eee', color: trxJenis === 'masuk' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>Masuk</button>
            <button onClick={() => setTrxJenis('keluar')} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: trxJenis === 'keluar' ? '#dc2626' : '#eee', color: trxJenis === 'keluar' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>Keluar</button>
          </div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 10 }}>Akun</label>
          <select value={trxAkunId} onChange={e => setTrxAkunId(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', marginTop: 4 }}>
            {akuns.map(a => <option key={a.id} value={a.id}>{a.nama || a.name}</option>)}
          </select>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 8 }}>Kategori</label>
          <input value={trxKategori} onChange={e => setTrxKategori(e.target.value)} placeholder="Kategori" list="list-kategori-dash" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', marginTop: 4, boxSizing: 'border-box' }} />
          <datalist id="list-kategori-dash">{kategoris.map(k => <option key={k.id} value={k.nama || k.name} />)}</datalist>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 8 }}>Jumlah</label>
          <input type="number" value={trxJumlah} onChange={e => setTrxJumlah(e.target.value)} placeholder="0" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', marginTop: 4, boxSizing: 'border-box' }} />
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 8 }}>Keterangan</label>
          <input value={trxKeterangan} onChange={e => setTrxKeterangan(e.target.value)} placeholder="Keterangan" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', marginTop: 4, boxSizing: 'border-box' }} />
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 8 }}>Tanggal</label>
          <input type="date" value={trxTanggal} onChange={e => setTrxTanggal(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', marginTop: 4, boxSizing: 'border-box' }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <button onClick={simpanTrx} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            {editTrxId && permsUntuk('transaksi').includes('delete') && <button type="button" onClick={hapusTrxDariFormEdit} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>}
            <button onClick={() => { setShowTrxForm(false); setEditTrxId(null) }} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fda4af', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      {/* Form Memo */}
      {showMemoForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginTop: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b>{editMemoId ? 'Edit Memo' : 'Tambah Memo'}</b>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 10 }}>Judul</label>
          <input value={memoJudul} onChange={e => setMemoJudul(e.target.value)} placeholder="Judul memo" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', marginTop: 4, boxSizing: 'border-box' }} />
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 8 }}>Isi</label>
          <textarea value={memoIsi} onChange={e => setMemoIsi(e.target.value)} placeholder="Isi memo" rows={3} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', marginTop: 4, boxSizing: 'border-box' }} />
          <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 8 }}>Jatuh Tempo</label>
          <input type="date" value={memoJatuhTempo} onChange={e => setMemoJatuhTempo(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', marginTop: 4, boxSizing: 'border-box' }} />
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, marginTop: 8, cursor: 'pointer' }}><input type="checkbox" checked={memoSelesai} onChange={e => setMemoSelesai(e.target.checked)} /> Sudah selesai</label>
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <button onClick={simpanMemo} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            {editMemoId && permsUntuk('memo').includes('delete') && <button onClick={hapusMemo} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>}
            <button onClick={() => { setShowMemoForm(false); setEditMemoId(null) }} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fda4af', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      {/* Tabel Akun - CUMA KALAU PUNYA AKSES AKUN */}
      {bolehLihat('akun') && (
        <div style={{ background: '#fff', borderRadius: 8, overflow: 'hidden', border: '1px solid #000', marginTop: 12, marginBottom: 16 }}>
          <div style={{ display: 'flex', background: '#ffff00', fontWeight: 'bold', fontSize: 13 }}>
            <div style={{ flex: 2, padding: '10px', borderRight: '1px solid #000' }}>Daftar Akun</div>
            <div style={{ flex: 1, padding: '10px', textAlign: 'right' }}>Jumlah Saldo</div>
          </div>
          {loading && <div style={{ padding: 12, fontSize: 13, color: '#888', textAlign: 'center' }}>Loading...</div>}
          {!loading && akuns.length === 0 && <div style={{ padding: 12, fontSize: 13, color: '#888', textAlign: 'center' }}>Belum ada akun di toko ini.</div>}
          {akuns.map(a => (
            <div key={a.id} onClick={() => bukaHistoriAkun(a)} style={{ display: 'flex', fontSize: 13, borderTop: '1px solid #eee', cursor: 'pointer', background: selectedAkun?.id === a.id ? '#eef2ff' : '#fff' }}>
              <div style={{ flex: 2, padding: '10px', borderRight: '1px solid #eee', fontWeight: 'bold', textTransform: 'uppercase' }}>{a.nama || a.name}</div>
              <div style={{ flex: 1, padding: '10px', textAlign: 'right', fontWeight: 'bold' }}>{fmt(saldoAkun(a.id))}</div>
            </div>
          ))}
          <div style={{ display: 'flex', fontSize: 13, fontWeight: 'bold', background: '#f3f4f6', borderTop: '1px solid #000' }}>
            <div style={{ flex: 2, padding: '10px', borderRight: '1px solid #000' }}>TOTAL</div>
            <div style={{ flex: 1, padding: '10px', textAlign: 'right' }}>{fmt(totalSaldo)}</div>
          </div>
        </div>
      )}

      {/* Histori akun yang diklik */}
      {selectedAkun && bolehLihat('akun') && (
        <div style={{ background: '#fff', borderRadius: 10, padding: 12, marginBottom: 16, border: '1px solid #eee' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <b style={{ fontSize: 13 }}>Histori - {selectedAkun.nama || selectedAkun.name}</b>
            <button onClick={() => setSelectedAkun(null)} style={{ border: 'none', background: '#fee2e2', padding: '4px 10px', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}>✕</button>
          </div>
          {historiAkun.length === 0 && <div style={{ fontSize: 13, color: '#888', marginTop: 8 }}>Belum ada transaksi di akun ini.</div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
            {historiAkun.map(t => (
              <div key={t.id} onClick={() => bukaEditTrx(t)} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px', borderRadius: 8, background: '#f9fafb', cursor: permsUntuk('transaksi').includes('edit') ? 'pointer' : 'default' }}>
                <div><b style={{ fontSize: 13 }}>{t.keterangan || '-'}</b><div style={{ fontSize: 11, color: '#888' }}>{String(t.tanggal || '').slice(0, 10)} • {t.kategori || ''}</div></div>
                <b style={{ fontSize: 13, color: String(t.jenis || '').toLowerCase() === 'masuk' ? '#16a34a' : '#dc2626' }}>{String(t.jenis || '').toLowerCase() === 'masuk' ? '+' : '-'} {fmt(nilai(t))}</b>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tombol Transaksi / Memo - CUMA YANG PUNYA AKSES */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
        {bolehLihat('transaksi') && <button onClick={() => onMenu && onMenu('transaksi')} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Transaksi</button>}
        {bolehLihat('memo') && <button onClick={bukaTambahMemo} style={{ padding: 14, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Memo</button>}
      </div>

      {/* List Memo - CUMA KALAU PUNYA AKSES MEMO */}
      {bolehLihat('memo') && (
        <>
          {memos.length === 0 && <div style={{ background: '#fff', padding: 14, borderRadius: 10, textAlign: 'center', color: '#888', fontSize: 13 }}>Belum ada memo untuk toko ini.</div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {memos.map((m) => (
              <div key={m.id} onClick={() => bukaEditMemo(m)} style={{ background: m.selesai ? '#f0fdf4' : '#fff', padding: 12, borderRadius: 10, border: '1px solid #eee', cursor: permsUntuk('memo').includes('edit') ? 'pointer' : 'default', opacity: m.selesai ? 0.7 : 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <b style={{ fontSize: 14, textDecoration: m.selesai ? 'line-through' : 'none' }}>{m.judul || m.title || '-'}</b>
                  <button onClick={(e) => { e.stopPropagation(); toggleMemoSelesai(m) }} style={{ border: 'none', background: m.selesai ? '#16a34a' : '#eee', color: m.selesai ? '#fff' : '#000', padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>{m.selesai ? '✓ Selesai' : 'Belum'}</button>
                </div>
                {(m.isi || m.keterangan) && <div style={{ fontSize: 13, color: '#666', marginTop: 4 }}>{m.isi || m.keterangan}</div>}
                {m.jatuh_tempo && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>Jatuh tempo: {String(m.jatuh_tempo).slice(0, 10)}</div>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
