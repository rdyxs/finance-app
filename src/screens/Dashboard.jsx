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
  if (periodeKategori === 'bulanan') return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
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
const rekapKategori = (() => {
  const map = new Map()
  historiFilter.forEach(t => {
    const kat = isPindah(t) ? '---' : namaKategoriById(t.kategori_id ?? t.kategori)
    const tgl = String(t.tanggal || '').slice(0, 10)
    const key = kunciPeriodeKategori(tgl) + '||' + kat
    if (!map.has(key)) map.set(key, { periodeKey: kunciPeriodeKategori(tgl), periodeLabel: labelPeriodeKategori(tgl), kategori: kat, count: 0, masuk: 0, keluar: 0 })
    const r = map.get(key)
    r.count += 1
    const j = nilai(t)
    if (String(t.jenis).toLowerCase() === 'masuk') r.masuk += j
    else r.keluar += j
  })
  return Array.from(map.values()).sort((a, b) => String(b.periodeKey).localeCompare(String(a.periodeKey)) || String(a.kategori).localeCompare(String(b.kategori)))
})()
