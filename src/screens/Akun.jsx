"use client"
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../supabase'

// FULL AKUN + HISTORI PER KATEGORI + PERIODE HARIAN / MINGGUAN / BULANAN / TAHUNAN
export default function Akun({ user, tokoId, toko }: any) {
  const tokoIdNum = tokoId ? Number(tokoId) : null

  const [akuns, setAkuns] = useState<any[]>([])
  const [kategoris, setKategoris] = useState<any[]>([])
  const [trx, setTrx] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  // FILTER - SESUAI SCREENSHOT BOSS
  const [akunId, setAkunId] = useState<any>('')
  const [kategoriFilter, setKategoriFilter] = useState('semua')
  const [tglMulai, setTglMulai] = useState(() => {
    const d = new Date(); d.setDate(1)
    return d.toISOString().slice(0, 10)
  })
  const [tglAkhir, setTglAkhir] = useState(() => new Date().toISOString().slice(0, 10))

  // BARU - PERIODE
  const [periode, setPeriode] = useState('harian') // harian | mingguan | bulanan | tahunan

  // LOAD AKUN + KATEGORI
  useEffect(() => {
    async function loadMaster() {
      if (!tokoIdNum) return
      const { data: a } = await supabase.from('akuns').select('*').eq('toko_id', tokoIdNum).order('id')
      setAkuns(a || [])
      if ((a || []).length > 0 && !akunId) setAkunId(String(a[0].id))

      const { data: k } = await supabase.from('kategoris').select('*').eq('toko_id', tokoIdNum).order('nama')
      setKategoris(k || [])
    }
    loadMaster()
  }, [tokoId])

  // LOAD TRANSAKSI UNTUK AKUN YANG DIPILIH
  useEffect(() => {
    async function loadTrx() {
      if (!akunId) { setTrx([]); setLoading(false); return }
      setLoading(true)
      const { data } = await supabase.from('transaksis').select('*').eq('akun_id', Number(akunId)).order('tanggal', { ascending: false })
      setTrx(data || [])
      setLoading(false)
    }
    loadTrx()
  }, [akunId])

  const fmt = (n: number) => (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  // LABEL TANGGAL SESUAI PERIODE
  function labelPeriode(tanggalStr: string) {
    if (!tanggalStr) return '-'
    const d = new Date(tanggalStr + 'T00:00:00')
    if (periode === 'harian') {
      return d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })
    }
    if (periode === 'mingguan') {
      const senin = new Date(d)
      const day = d.getDay() === 0 ? 7 : d.getDay()
      senin.setDate(d.getDate() - (day - 1))
      const minggu = new Date(senin); minggu.setDate(senin.getDate() + 6)
      const f = (x: Date) => x.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })
      return `${f(senin)} - ${f(minggu)} ${d.getFullYear()}`
    }
    if (periode === 'bulanan') {
      return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
    }
    return String(d.getFullYear())
  }

  function kunciPeriode(tanggalStr: string) {
    if (!tanggalStr) return ''
    const d = new Date(tanggalStr + 'T00:00:00')
    if (periode === 'harian') return tanggalStr
    if (periode === 'mingguan') {
      const senin = new Date(d)
      const day = d.getDay() === 0 ? 7 : d.getDay()
      senin.setDate(d.getDate() - (day - 1))
      return senin.toISOString().slice(0, 10)
    }
    if (periode === 'bulanan') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    return String(d.getFullYear())
  }

  // FILTER + GROUPING PERIODE + KATEGORI
  const rows = useMemo(() => {
    const filtered = trx.filter((t: any) => {
      if (tglMulai && String(t.tanggal).slice(0, 10) < tglMulai) return false
      if (tglAkhir && String(t.tanggal).slice(0, 10) > tglAkhir) return false
      if (kategoriFilter !== 'semua' && String(t.kategori || t.kategori_id || '') !== String(kategoriFilter) && String(t.kategori_nama || '') !== String(kategoriFilter)) {
        // fallback: kalau kategori disimpan sebagai nama, cek nama juga
        if (String(t.kategori || '') !== String(kategoriFilter)) return false
      }
      return true
    })

    const grouped: any = {}
    filtered.forEach((t: any) => {
      const tgl = String(t.tanggal || '').slice(0, 10)
      const kat = t.kategori || t.kategori_nama || t.kategori_id || '-'
      const key = kunciPeriode(tgl) + '||' + kat
      if (!grouped[key]) {
        grouped[key] = { periodeKey: kunciPeriode(tgl), periodeLabel: labelPeriode(tgl), kategori: kat, jumlah: 0, masuk: 0, keluar: 0 }
      }
      const val = Number(t.jumlah ?? t.nominal ?? t.amount ?? 0) || 0
      grouped[key].jumlah += 1
      if (String(t.jenis).toLowerCase() === 'masuk') grouped[key].masuk += val
      else grouped[key].keluar += val
    })

    return Object.values(grouped).sort((a: any, b: any) => String(b.periodeKey).localeCompare(String(a.periodeKey)) || String(a.kategori).localeCompare(String(b.kategori)))
  }, [trx, tglMulai, tglAkhir, kategoriFilter, periode])

  const totalMasuk = rows.reduce((s: number, r: any) => s + r.masuk, 0)
  const totalKeluar = rows.reduce((s: number, r: any) => s + r.keluar, 0)
  const totalTrx = rows.reduce((s: number, r: any) => s + r.jumlah, 0)

  const akunAktif = akuns.find((a: any) => String(a.id) === String(akunId))

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', paddingBottom: 100 }}>
      <b style={{ fontSize: 18 }}>Akun</b>
      <div style={{ fontSize: 13, color: '#666', marginTop: 4 }}>
        {akunAktif ? `${akunAktif.nama || akunAktif.nama_akun || 'Akun'} • Histori berdasarkan kategori` : 'Pilih akun dulu'}
      </div>

      {/* FILTER - SESUAI SCREENSHOT */}
      <div style={{ background: '#fff', padding: 12, borderRadius: 12, marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 'bold', marginBottom: 4 }}>Tanggal Mulai</div>
            <input type="date" value={tglMulai} onChange={e => setTglMulai(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box' }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 'bold', marginBottom: 4 }}>Tanggal Akhir</div>
            <input type="date" value={tglAkhir} onChange={e => setTglAkhir(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box' }} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 'bold', marginBottom: 4 }}>Akun</div>
            <select value={akunId} onChange={e => setAkunId(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd' }}>
              {akuns.map((a: any) => (
                <option key={a.id} value={String(a.id)}>{a.nama || a.nama_akun || `Akun ${a.id}`}</option>
              ))}
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 'bold', marginBottom: 4 }}>Kategori</div>
            <select value={kategoriFilter} onChange={e => setKategoriFilter(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd' }}>
              <option value="semua">Semua Kategori</option>
              {kategoris.map((k: any) => (
                <option key={k.id} value={String(k.nama || k.id)}>{k.nama}</option>
              ))}
              {/* Kategori yang cuma ada di transaksi tapi belum ada di master */}
              {Array.from(new Set(trx.map((t: any) => t.kategori || t.kategori_nama).filter(Boolean))).filter((n: any) => !kategoris.find((k: any) => k.nama === n)).map((n: any) => (
                <option key={'trx-' + n} value={String(n)}>{n}</option>
              ))}
            </select>
          </div>
        </div>

        {/* BARU - PILIHAN PERIODE */}
        <div style={{ display: 'flex', gap: 6 }}>
          {[
            { v: 'harian', label: '📅 Per Hari' },
            { v: 'mingguan', label: '📆 Per Minggu' },
            { v: 'bulanan', label: '🗓️ Per Bulan' },
            { v: 'tahunan', label: '📊 Per Tahun' },
          ].map((p: any) => (
            <button key={p.v} onClick={() => setPeriode(p.v)} style={{ flex: 1, padding: '10px 4px', borderRadius: 8, border: 'none', background: periode === p.v ? '#2563eb' : '#f3f4f6', color: periode === p.v ? '#fff' : '#000', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>{p.label}</button>
          ))}
        </div>
      </div>

      {/* RINGKASAN */}
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <div style={{ flex: 1, background: '#dcfce7', padding: 12, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11 }}>Total Masuk</div><b>{fmt(totalMasuk)}</b></div>
        <div style={{ flex: 1, background: '#fee2e2', padding: 12, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11 }}>Total Keluar</div><b>{fmt(totalKeluar)}</b></div>
        <div style={{ flex: 1, background: '#fef9c3', padding: 12, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11 }}>Selisih</div><b>{fmt(totalMasuk - totalKeluar)}</b></div>
      </div>
      <div style={{ fontSize: 12, color: '#888', marginTop: 8 }}>{totalTrx} transaksi • {rows.length} baris • Periode: {periode === 'harian' ? 'Per Hari' : periode === 'mingguan' ? 'Per Minggu' : periode === 'bulanan' ? 'Per Bulan' : 'Per Tahun'}</div>

      {/* TABEL HISTORI */}
      <div style={{ background: '#fff', borderRadius: 12, marginTop: 12, overflow: 'hidden' }}>
        <div style={{ background: '#fef08a', padding: '12px 12px', fontWeight: 'bold', fontSize: 14 }}>Histori Akun berdasarkan Kategori</div>
        {loading && <div style={{ padding: 16, textAlign: 'center', color: '#888' }}>Loading...</div>}
        {!loading && rows.length === 0 && <div style={{ padding: 16, textAlign: 'center', color: '#888' }}>Tidak ada data untuk filter ini.</div>}
        {!loading && rows.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 560 }}>
              <thead>
                <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
                  <th style={{ padding: 10, borderBottom: '1px solid #eee' }}>Tanggal</th>
                  <th style={{ padding: 10, borderBottom: '1px solid #eee' }}>Kategori</th>
                  <th style={{ padding: 10, borderBottom: '1px solid #eee' }}>Jumlah Transaksi</th>
                  <th style={{ padding: 10, borderBottom: '1px solid #eee' }}>Total Masuk</th>
                  <th style={{ padding: 10, borderBottom: '1px solid #eee' }}>Total Keluar</th>
                  <th style={{ padding: 10, borderBottom: '1px solid #eee' }}>Selisih</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r: any, i: number) => (
                  <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: 10, fontWeight: 'bold', whiteSpace: 'nowrap' }}>{r.periodeLabel}</td>
                    <td style={{ padding: 10 }}>{r.kategori}</td>
                    <td style={{ padding: 10 }}>{r.jumlah}</td>
                    <td style={{ padding: 10, color: '#16a34a' }}>{r.masuk ? fmt(r.masuk) : '-'}</td>
                    <td style={{ padding: 10, color: '#dc2626' }}>{r.keluar ? fmt(r.keluar) : '-'}</td>
                    <td style={{ padding: 10, fontWeight: 'bold' }}>{fmt(r.masuk - r.keluar)}</td>
                  </tr>
                ))}
                <tr style={{ background: '#fef9c3', fontWeight: 'bold' }}>
                  <td colSpan={2} style={{ padding: 10 }}>Total</td>
                  <td style={{ padding: 10 }}>{totalTrx}</td>
                  <td style={{ padding: 10 }}>{fmt(totalMasuk)}</td>
                  <td style={{ padding: 10 }}>{fmt(totalKeluar)}</td>
                  <td style={{ padding: 10 }}>{fmt(totalMasuk - totalKeluar)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
