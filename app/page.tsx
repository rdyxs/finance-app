"use client";
import { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-key"
);

const ADMIN_EMAIL = "admin@finance.com";
const TANGGAL_HARI_INI = "2026-12-11";
const TANGGAL_1_BULAN_LALU = "2026-11-11";

function wrap150(text: string) {
  if (!text) return "";
  const hasil: string[] = [];
  for (let i = 0; i < text.length; i += 150) hasil.push(text.slice(i, i + 150));
  return hasil.join("\n");
}
function formatTanggalPilih(iso: string) {
  if (!iso) return "11-Des-26";
  const parts = iso.split("-");
  const bulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const m = parseInt(parts[1]); const d = parseInt(parts[2]); const y = parseInt(parts[0]);
  return `${d}-${bulan[m - 1]}-${String(y).slice(2)}`;
}
const judulElegan: any = {
  fontFamily: "Georgia, 'Times New Roman', serif",
  fontSize: 24, fontWeight: 800, letterSpacing: 1.2,
  background: "linear-gradient(90deg, #1e293b, #b45309)",
  WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
  borderBottom: "2px solid #d4a017", paddingBottom: 2, lineHeight: 1.2,
};

const DATA_AWAL = {
  allUsers: [
    { email: "admin@finance.com", pass: "123456", nama: "Admin" },
    { email: "a@finance.com", pass: "123456", nama: "User A" },
    { email: "b@finance.com", pass: "123456", nama: "User B" },
  ],
  tokos: [
    { id: 1, nama: "TOKO A", owner: "a@finance.com", akses: ["a@finance.com"] },
    { id: 2, nama: "TOKO B", owner: "b@finance.com", akses: ["b@finance.com"] },
  ],
  akuns: [
    { id: 1, tokoId: 1, nama: "KAS", saldo: 244997 },
    { id: 2, tokoId: 1, nama: "BANK", saldo: 33444 },
    { id: 3, tokoId: 2, nama: "KAS", saldo: 100000 },
    { id: 4, tokoId: 2, nama: "BANK", saldo: 50000 },
  ],
  kategoris: [
    { id: 1, tokoId: 1, nama: "Gaji" }, { id: 2, tokoId: 1, nama: "Listrik" }, { id: 3, tokoId: 1, nama: "Internal" },
    { id: 4, tokoId: 2, nama: "Gaji" }, { id: 5, tokoId: 2, nama: "Internal" },
  ],
  transaksi: [
    { id: 1, akunId: 1, tokoId: 1, tanggal: "Jumat, 11-Des-26", tanggalISO: "2026-12-11", masuk: 750, keluar: 0, saldoSetelah: 1250, keterangan: "Dari A", kategori: "Gaji", user: "a@finance.com", dateModified: "11/12/2026 00:00" },
    { id: 2, akunId: 1, tokoId: 1, tanggal: "Kamis, 10-Des-26", tanggalISO: "2026-12-10", masuk: 0, keluar: 500, saldoSetelah: 500, keterangan: "Untuk B", kategori: "Listrik", user: "a@finance.com", dateModified: "10/12/2026 00:00" },
    { id: 3, akunId: 1, tokoId: 1, tanggal: "Rabu, 9-Des-26", tanggalISO: "2026-12-09", masuk: 1000, keluar: 0, saldoSetelah: 1000, keterangan: "Saldo awal", kategori: "Internal", user: "a@finance.com", dateModified: "09/12/2026 00:00" },
  ],
  memos: [
    { id: 1, tokoId: 1, teks: "Contoh memo: Jangan lupa bayar listrik tanggal 20.", user: "a@finance.com", dibuat: "11/12/2026 00:00", diubah: "11/12/2026 00:00" },
  ],
};

export default function Home() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showGantiPass, setShowGantiPass] = useState(false);
  const [gantiEmail, setGantiEmail] = useState("");
  const [gantiPassLama, setGantiPassLama] = useState("");
  const [gantiPassBaru, setGantiPassBaru] = useState("");
  const [branding, setBranding] = useState({ logo: "", judul: "", teks: "" });
  const [formJudul, setFormJudul] = useState("");
  const [formTeks, setFormTeks] = useState("");
  const fileRef = useRef<any>(null);
  const [showKalkulator, setShowKalkulator] = useState(false);
  const [calc, setCalc] = useState("");
  const [allUsers, setAllUsers] = useState<any[]>(DATA_AWAL.allUsers);
  const [tokos, setTokos] = useState<any[]>(DATA_AWAL.tokos);
  const [akuns, setAkuns] = useState<any[]>(DATA_AWAL.akuns);
  const [kategoris, setKategoris] = useState<any[]>(DATA_AWAL.kategoris);
  const [transaksi, setTransaksi] = useState<any[]>(DATA_AWAL.transaksi);
  const [memos, setMemos] = useState<any[]>(DATA_AWAL.memos);
  const [formMemo, setFormMemo] = useState("");
  const [editMemoId, setEditMemoId] = useState<any>(null);
  const [akunAktif, setAkunAktif] = useState<any>(null);
  const [mode, setMode] = useState("");
  const [formNama, setFormNama] = useState("");
  const [formNominal, setFormNominal] = useState("");
  const [formKeterangan, setFormKeterangan] = useState("");
  const [formKategori, setFormKategori] = useState("");
  const [formAkunDari, setFormAkunDari] = useState("");
  const [formAkunTujuan, setFormAkunTujuan] = useState("");
  const [formTanggal, setFormTanggal] = useState(TANGGAL_HARI_INI);
  const [editId, setEditId] = useState<any>(null);
  const [tokoDipilihAdmin, setTokoDipilihAdmin] = useState<any>(null);
  const [formTokoNama, setFormTokoNama] = useState("");
  const [formUserNama, setFormUserNama] = useState("");
  const [formUserEmail, setFormUserEmail] = useState("");
  const [formUserPass, setFormUserPass] = useState("");
  const [showFormToko, setShowFormToko] = useState(false);
  const [showFormUser, setShowFormUser] = useState(false);
  const [filterDari, setFilterDari] = useState(TANGGAL_1_BULAN_LALU);
  const [filterSampai, setFilterSampai] = useState(TANGGAL_HARI_INI);
  const [filterJenis, setFilterJenis] = useState("");
  const [centangHapusSemua, setCentangHapusSemua] = useState(false);
  const [tokoIdAktif, setTokoIdAktif] = useState(1);
  const sudahLoad = useRef(false);
  // LOAD DARI SUPABASE PAS BUKA
  useEffect(() => {
    async function load() {
      try {
        const { data } = await supabase.from("app_data").select("*").eq("id", 1).single();
        if (data?.data) {
const d = data.data;
dataRef.current = d;
              sudahLoad.current = true;
          if (d.allUsers) setAllUsers(d.allUsers);
          if (d.tokos) setTokos(d.tokos);
          if (d.akuns) setAkuns(d.akuns);
          if (d.kategoris) setKategoris(d.kategoris);
          if (d.transaksi) setTransaksi(d.transaksi);
          if (d.memos) setMemos(d.memos);
        }
        if (d?.branding) { setBranding({ logo: d.branding.logo || "", judul: d.branding.judul || "", teks: d.branding.teks || "" }); setFormJudul(d.branding.judul || ""); setFormTeks(d.branding.teks || ""); }
        const savedEmail = localStorage.getItem("remember_email");
        const savedPass = localStorage.getItem("remember_pass");
        if (savedEmail && savedPass) { setEmail(savedEmail); setPassword(savedPass); setRememberMe(true); }
      } catch (e) {}
      setLoading(false);
    }
    load();
    // REALTIME - KALAU USER LAIN UBAH, LANGSUNG KE-UPDATE DI SEMUA HP
    const ch = supabase.channel("app").on("postgres_changes", { event: "*", schema: "public", table: "app_data" }, () => load()).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);
    // AUTO REFRESH PAS BALIK KE APP / BALIK KE DASHBOARD
  useEffect(() => {
    const refresh = async () => {
      try {
        const { data } = await supabase.from("app_data").select("*").eq("id", 1).single();
        if (data?.data) {
          const d = data.data;
          dataRef.current = d;
          if (d.allUsers) setAllUsers(d.allUsers);
          if (d.tokos) setTokos(d.tokos);
          if (d.akuns) setAkuns(d.akuns);
          if (d.kategoris) setKategoris(d.kategoris);
          if (d.transaksi) setTransaksi(d.transaksi);
          if (d.memos) setMemos(d.memos);
        }
      } catch (e) {}
    };
    const onFocus = () => refresh();
    const onVisible = () => { if (!document.hidden) refresh(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // SIMPAN KE SUPABASE - SETIAP ADA PERUBAHAN DATA
  async function simpanKeSupabase(dataBaru: any) {
        if (!sudahLoad.current) return;
  try {
    const { data: latestRow } = await supabase.from("app_data").select("data").eq("id", 1).single();
    let dataUntukSimpan = dataBaru;
    if (latestRow?.data) {
      const latest = latestRow.data;
      const gabung = (lama: any, baru: any, kunci: string) => {
        const map = new Map();
        (lama || []).forEach((x: any) => map.set(x[kunci], x));
        (baru || []).forEach((x: any) => map.set(x[kunci], x));
        return Array.from(map.values());
      };
      if (JSON.stringify(dataRef.current) !== JSON.stringify(latest)) {
        dataUntukSimpan = {
          ...latest, ...dataBaru,
          transaksi: gabung(latest.transaksi, dataBaru.transaksi, 'id'),
          akuns: gabung(latest.akuns, dataBaru.akuns, 'id'),
          tokos: gabung(latest.tokos, dataBaru.tokos, 'id'),
          allUsers: gabung(latest.allUsers, dataBaru.allUsers, 'email'),
          kategoris: gabung(latest.kategoris, dataBaru.kategoris, 'nama'),
          memos: gabung(latest.memos, dataBaru.memos, 'id'),
        };
      }
    }
    dataRef.current = dataUntukSimpan;
    await supabase.from("app_data").upsert({ id: 1, data: dataUntukSimpan });
  } catch (e) {}
}
    const dataRef = useRef<any>(null);
  if (!dataRef.current) dataRef.current = { allUsers, tokos, akuns, kategoris, transaksi, memos };
  function syncData(patch: any) {
    dataRef.current = { ...dataRef.current, ...patch };
    simpanKeSupabase(dataRef.current);
    return dataRef.current;
  }
  function updateAllUsers(v: any[]) { setAllUsers(v); syncData({ allUsers: v }); }
  function updateTokos(v: any[]) { setTokos(v); syncData({ tokos: v }); }
  function updateAkuns(v: any[]) { setAkuns(v); syncData({ akuns: v }); }
  function updateKategoris(v: any[]) { setKategoris(v); syncData({ kategoris: v }); }
  function updateTransaksi(v: any[]) { setTransaksi(v); syncData({ transaksi: v }); }
  function updateMemos(v: any[]) { setMemos(v); syncData({ memos: v }); }

  function tekanCalc(v: string) {
    if (v === "C") { setCalc(""); return; }
    if (v === "=") { try { const hasil = Function("return " + calc.replace(/x/g, "*").replace(/÷/g, "/"))(); setCalc(String(hasil)); } catch (e) { setCalc("Error"); } return; }
    if (v === "⌫") { setCalc(calc.slice(0, -1)); return; }
    setCalc(calc + v);
  }

  const isAdmin = user?.email === ADMIN_EMAIL;
  const tokoSaya = tokos.filter((t) => isAdmin || t.akses.includes(user?.email));
  const tokoAktif = tokos.find((t) => t.id === tokoIdAktif) || tokoSaya[0];
  const tokoTampil = isAdmin ? tokoAktif : tokoSaya[0];
  const punyaAksesTokoTampil = isAdmin || (tokoTampil && tokoTampil.akses.includes(user?.email));
  const akunDiToko = punyaAksesTokoTampil ? akuns.filter((a) => a.tokoId === tokoTampil?.id).sort((a, b) => a.saldo - b.saldo || a.nama.localeCompare(b.nama)) : [];
  const kategoriDiToko = punyaAksesTokoTampil ? kategoris.filter((k) => k.tokoId === tokoTampil?.id) : [];
  const totalSaldo = akunDiToko.reduce((a, b) => a + b.saldo, 0);
  const memoDiToko = punyaAksesTokoTampil ? memos.filter((m) => m.tokoId === tokoTampil?.id).sort((a, b) => b.id - a.id) : [];
  const transaksiDiAkun = transaksi.filter((t) => {
    if (t.akunId !== akunAktif?.id) return false;
    if (filterJenis) {
      if (filterJenis === "pindah") { if (t.kategori !== "---" && t.kategori !== "Pindah Dana") return false; }
      else if (filterJenis === "masuk" && !t.masuk) return false;
      else if (filterJenis === "keluar" && !t.keluar) return false;
    }
    const iso = t.tanggalISO || "2026-12-11";
    if (filterDari && iso < filterDari) return false;
    if (filterSampai && iso > filterSampai) return false;
    return true;
  }).sort((a, b) => b.id - a.id);

  function Kalkulator() {
    if (!showKalkulator) return null;
    const tombol = ["C", "⌫", "÷", "x", "7", "8", "9", "-", "4", "5", "6", "+", "1", "2", "3", "=", "0", ".", "%"];
    return (
      <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 15 }}>
        <div style={{ background: "white", borderRadius: 15, padding: 15, width: "100%", maxWidth: 300 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <b>🧮 Kalkulator</b>
            <button onClick={() => setShowKalkulator(false)} style={{ border: "none", background: "#eee", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontWeight: 800 }}>✖ Tutup</button>
          </div>
          <div style={{ background: "#f1f5f9", padding: 14, borderRadius: 10, textAlign: "right", fontSize: 22, fontWeight: 800, minHeight: 32, wordBreak: "break-all" }}>{calc || "0"}</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 6, marginTop: 10 }}>
            {tombol.map((t) => (
              <button key={t} onClick={() => { if (t === "%") { setCalc(calc + "/100"); return; } tekanCalc(t); }} style={{ padding: 14, borderRadius: 10, border: "1px solid #ddd", fontSize: 17, fontWeight: 800, cursor: "pointer", background: t === "=" ? "#22c55e" : t === "C" ? "#ef4444" : t === "÷" || t === "x" || t === "-" || t === "+" ? "#f59e0b" : "white", color: t === "=" || t === "C" || t === "÷" || t === "x" || t === "-" || t === "+" ? "white" : "black" }}>{t}</button>
            ))}
          </div>
          <button onClick={() => { if (calc && calc !== "Error") { setFormNominal(calc); setShowKalkulator(false); } }} style={{ width: "100%", padding: 12, marginTop: 10, background: "black", color: "white", border: "none", borderRadius: 8, fontWeight: 700 }}>Pakai Hasil ke Jumlah →</button>
        </div>
      </div>
    );
  }

  async function login() {
  try {
    const { data } = await supabase.from("app_data").select("*").eq("id", 1).single();
    if (data?.data) {
      const d = data.data;
      dataRef.current = d;
      if (d.allUsers) setAllUsers(d.allUsers);
      if (d.tokos) setTokos(d.tokos);
      if (d.akuns) setAkuns(d.akuns);
      if (d.kategoris) setKategoris(d.kategoris);
      if (d.transaksi) setTransaksi(d.transaksi);
      if (d.memos) setMemos(d.memos);
      const u = d.allUsers?.find((x: any) => x.email === email && x.pass === password);
      if (u) {
        if (rememberMe) { try { localStorage.setItem("remember_email", email); localStorage.setItem("remember_pass", password); } catch (e) {} }
        else { try { localStorage.removeItem("remember_email"); localStorage.removeItem("remember_pass"); } catch (e) {} }
        setUser(u);
        const t = (d.tokos || tokos).find((tt: any) => tt.akses.includes(u.email));
        if (t) setTokoIdAktif(t.id);
        return;
      } else { alert("Email / Password salah!"); return; }
    }
  } catch (e) {}
  const u = allUsers.find((x) => x.email === email && x.pass === password);
    if (u) {
      if (rememberMe) { try { localStorage.setItem("remember_email", email); localStorage.setItem("remember_pass", password); } catch (e) {} }
      else { try { localStorage.removeItem("remember_email"); localStorage.removeItem("remember_pass"); } catch (e) {} }
      setUser(u);
      const t = tokos.find((tt) => tt.akses.includes(u.email));
      if (t) setTokoIdAktif(t.id);
    } else alert("Email / Password salah!");
  }
  function gantiPassword() {
    if (!gantiEmail || !gantiPassLama || !gantiPassBaru) return alert("Isi Email, Password Lama & Password Baru!");
    const u = allUsers.find((x) => x.email === gantiEmail && x.pass === gantiPassLama);
    if (!u) return alert("Email / Password Lama salah!");
    if (gantiPassBaru.length < 4) return alert("Password Baru minimal 4 karakter!");
    const baru = allUsers.map((x) => x.email === gantiEmail ? { ...x, pass: gantiPassBaru } : x);
    updateAllUsers(baru);
    setShowGantiPass(false); setGantiEmail(""); setGantiPassLama(""); setGantiPassBaru("");
    alert("Password berhasil diganti! Silahkan login dengan password baru.");
  }
  function handleUploadLogo(e: any) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return alert("Pilih file gambar ya!");
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result);
      const b = { ...branding, logo: dataUrl };
      setBranding(b);
      const _db = { ...dataRef.current, branding: b }; dataRef.current = _db; try { await supabase.from("app_data").upsert({ id: 1, data: _db }); } catch (e) {}
    };
    reader.readAsDataURL(file);
  }
  async function simpanBranding() {
    const b = { logo: branding.logo, judul: formJudul, teks: formTeks };
    setBranding(b);
    const _db = { ...dataRef.current, branding: b }; dataRef.current = _db; try { await supabase.from("app_data").upsert({ id: 1, data: _db }); } catch (e) {}
    alert("Logo, Judul & Teks berhasil disimpan! Berlaku di semua HP.");
  }
  function simpanMemo() {
    if (!punyaAksesTokoTampil) return alert("Kamu tidak punya akses ke toko ini!");
    if (!formMemo.trim()) return alert("Isi Memo dulu!");
    const tgl = TANGGAL_HARI_INI.split("-").reverse().join("/") + " 00:00";
    let baru;
    if (editMemoId) { baru = memos.map((m) => m.id === editMemoId ? { ...m, teks: formMemo, diubah: tgl } : m); }
    else { baru = [...memos, { id: Date.now(), tokoId: tokoTampil.id, teks: formMemo, user: user.email, dibuat: tgl, diubah: tgl }]; }
    updateMemos(baru);
    setFormMemo(""); setEditMemoId(null);
  }
  function hapusMemo(id: number) {
    if (!punyaAksesTokoTampil) return alert("Kamu tidak punya akses ke toko ini!");
    if (!confirm("Hapus memo ini?")) return;
    updateMemos(memos.filter((m) => m.id !== id));
  }
  function tambahAkun() {
    if (!formNama) return alert("Isi Nama Akun Baru dulu!");
    let baru;
    if (mode === "editAkun") baru = akuns.map((a) => a.id === editId ? { ...a, nama: formNama.toUpperCase() } : a);
    else baru = [...akuns, { id: Date.now(), tokoId: tokoTampil.id, nama: formNama.toUpperCase(), saldo: 0 }];
    updateAkuns(baru);
    setFormNama(""); setMode(""); setEditId(null);
  }
  function hapusAkun(id: number, nama: string) {
    const adaTransaksi = transaksi.filter((t) => t.akunId === id).length;
    if (adaTransaksi > 0) { alert(`Akun ${nama} masih ada ${adaTransaksi} transaksi!`); return; }
    if (confirm("Hapus akun " + nama + "?")) updateAkuns(akuns.filter((x) => x.id !== id));
  }
  function handleCentangHapusSemua() {
    const akun = akuns.find((a) => a.id === akunAktif.id);
    const jumlah = transaksi.filter((t) => t.akunId === akun.id).length;
    if (jumlah === 0) { alert("Tidak ada transaksi di akun ini."); return; }
    const p1 = confirm(`PERINGATAN 1 dari 5\n\n${jumlah} transaksi di akun ${akun.nama} akan dihapus.\nSaldo akan kembali jadi Rp 0.\n\nLanjut?`);
    if (!p1) { setCentangHapusSemua(false); return; }
    const p2 = confirm(`PERINGATAN 2 dari 5\n\nYakin? Data yang dihapus TIDAK BISA dikembalikan!`);
    if (!p2) { setCentangHapusSemua(false); return; }
    const p3 = confirm(`PERINGATAN 3 dari 5\n\nIni sudah peringatan ke-3!\n${jumlah} transaksi di ${akun.nama} akan hilang permanen.`);
    if (!p3) { setCentangHapusSemua(false); return; }
    const p4 = confirm(`PERINGATAN 4 dari 5\n\nTinggal 1x lagi!`);
    if (!p4) { setCentangHapusSemua(false); return; }
    const p5 = confirm(`PERINGATAN TERAKHIR 5 dari 5\n\nKlik OK untuk HAPUS SEMUA ${jumlah} transaksi di ${akun.nama} sekarang.`);
    if (!p5) { setCentangHapusSemua(false); return; }
    updateTransaksi(transaksi.filter((t) => t.akunId !== akun.id));
    updateAkuns(akuns.map((a) => a.id === akun.id ? { ...a, saldo: 0 } : a));
    setCentangHapusSemua(false);
    alert(`Semua ${jumlah} transaksi di ${akun.nama} berhasil dihapus. Saldo jadi Rp 0.`);
  }
  function simpanTransaksi(jenis: string) {
    const nominal = parseInt(formNominal);
    if (!nominal) return alert("Isi Jumlah dulu!");
    const tgl = formatTanggalPilih(formTanggal);
    const iso = formTanggal;
    const dateMod = formTanggal.split("-").reverse().join("/") + " 00:00";
    if (jenis === "pindah") {
      const dari = akuns.find((a) => a.id === parseInt(formAkunDari));
      const tujuan = akuns.find((a) => a.id === parseInt(formAkunTujuan));
      if (!dari || !tujuan) return alert("Pilih Dari & Ke Akun!");
      if (dari.id === tujuan.id) return alert("Dari & Ke tidak boleh sama!");
      if (nominal > dari.saldo) return alert(`Saldo ${dari.nama} tidak cukup!`);
      const ket = `Pindah dari ${dari.nama} ke ${tujuan.nama}`;
      updateAkuns(akuns.map((a) => a.id === dari.id ? { ...a, saldo: a.saldo - nominal } : a.id === tujuan.id ? { ...a, saldo: a.saldo + nominal } : a));
      updateTransaksi([...transaksi,
        { id: Date.now(), akunId: dari.id, tokoId: tokoTampil.id, tanggal: tgl, tanggalISO: iso, masuk: 0, keluar: nominal, saldoSetelah: dari.saldo - nominal, keterangan: ket, kategori: "---", user: user.email, dateModified: dateMod },
        { id: Date.now() + 1, akunId: tujuan.id, tokoId: tokoTampil.id, tanggal: tgl, tanggalISO: iso, masuk: nominal, keluar: 0, saldoSetelah: tujuan.saldo + nominal, keterangan: ket, kategori: "---", user: user.email, dateModified: dateMod },
      ]);
    } else {
      const akun = akuns.find((a) => a.id === akunAktif.id);
      if (!formKeterangan) return alert("Isi keterangan!");
      if (jenis === "keluar" && nominal > akun.saldo) return alert("Saldo tidak cukup!");
      const saldoBaru = jenis === "masuk" ? akun.saldo + nominal : akun.saldo - nominal;
      updateTransaksi([...transaksi, { id: Date.now(), akunId: akun.id, tokoId: tokoTampil.id, tanggal: tgl, tanggalISO: iso, masuk: jenis === "masuk" ? nominal : 0, keluar: jenis === "keluar" ? nominal : 0, saldoSetelah: saldoBaru, keterangan: formKeterangan, kategori: formKategori || "Umum", user: user.email, dateModified: dateMod }]);
      updateAkuns(akuns.map((a) => a.id === akun.id ? { ...a, saldo: saldoBaru } : a));
    }
    setFormNominal(""); setFormKeterangan(""); setFormAkunDari(""); setFormAkunTujuan(""); setMode("");
  }
  function simpanPindahDashboard() {
    const dari = akuns.find((a) => a.id === parseInt(formAkunDari)); if (!dari) return;
    const tgl = formatTanggalPilih(formTanggal); const dateMod = formTanggal.split("-").reverse().join("/") + " 00:00"; const nominal = parseInt(formNominal); const tujuan = akuns.find((a) => a.id === parseInt(formAkunTujuan)); if (!tujuan) return alert("Pilih Ke Akun!"); if (nominal > dari.saldo) return alert("Saldo tidak cukup!"); const ket = `Pindah dari ${dari.nama} ke ${tujuan.nama}`; updateAkuns(akuns.map((a) => a.id === dari.id ? { ...a, saldo: a.saldo - nominal } : a.id === tujuan.id ? { ...a, saldo: a.saldo + nominal } : a)); updateTransaksi([...transaksi, { id: Date.now(), akunId: dari.id, tokoId: tokoTampil.id, tanggal: tgl, tanggalISO: formTanggal, masuk: 0, keluar: nominal, saldoSetelah: dari.saldo - nominal, keterangan: ket, kategori: "---", user: user.email, dateModified: dateMod }, { id: Date.now() + 1, akunId: tujuan.id, tokoId: tokoTampil.id, tanggal: tgl, tanggalISO: formTanggal, masuk: nominal, keluar: 0, saldoSetelah: tujuan.saldo + nominal, keterangan: ket, kategori: "---", user: user.email, dateModified: dateMod }]); setFormNominal(""); setMode("");
  }
  function toggleAkses(tokoId: number, emailUser: string) {
    const baru = tokos.map((t) => { if (t.id !== tokoId) return t; const sudahAda = t.akses.includes(emailUser); return { ...t, akses: sudahAda ? t.akses.filter((e: string) => e !== emailUser) : [...t.akses, emailUser] }; });
    updateTokos(baru);
    if (tokoDipilihAdmin && tokoDipilihAdmin.id === tokoId) { const t = baru.find((x) => x.id === tokoId); setTokoDipilihAdmin(t); }
  }
  function simpanTokoAdmin() {
    if (!formTokoNama) return alert("Isi Nama Toko!");
    let baru;
    if (editId) { baru = tokos.map((t) => t.id === editId ? { ...t, nama: formTokoNama.toUpperCase() } : t); if (tokoDipilihAdmin?.id === editId) setTokoDipilihAdmin({ ...tokoDipilihAdmin, nama: formTokoNama.toUpperCase() }); }
    else { const id = Date.now(); baru = [...tokos, { id, nama: formTokoNama.toUpperCase(), owner: ADMIN_EMAIL, akses: [ADMIN_EMAIL] }]; }
    updateTokos(baru);
    setFormTokoNama(""); setEditId(null); setShowFormToko(false);
  }
  function simpanUserAdmin() {
    if (!formUserNama || !formUserEmail || !formUserPass) return alert("Isi Nama, Email & Password!");
    let baru;
    if (editId) baru = allUsers.map((u) => u.email === editId ? { ...u, nama: formUserNama, email: formUserEmail, pass: formUserPass } : u);
    else { if (allUsers.find((u) => u.email === formUserEmail)) return alert("Email sudah ada!"); baru = [...allUsers, { email: formUserEmail, pass: formUserPass, nama: formUserNama }]; }
    updateAllUsers(baru);
    setFormUserNama(""); setFormUserEmail(""); setFormUserPass(""); setEditId(null); setShowFormUser(false);
  }

  if (loading) return <div style={{ padding: 30, textAlign: "center", fontFamily: "sans-serif" }}>Memuat data dari Supabase...</div>;

  if (!user) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f0f0f0", fontFamily: "sans-serif", padding: 20 }}>
        <div style={{ background: "white", padding: 30, borderRadius: 15, width: "100%", maxWidth: 400 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, justifyContent: "center", marginBottom: 8 }}>
            <div style={{ width: 60, height: 60, border: "2px dashed #ccc", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, background: "#fafafa", overflow: "hidden" }}>
              {branding.logo ? <img src={branding.logo} alt="Logo" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : ""}
            </div>
            <span style={judulElegan}>{branding.judul || ""}</span>
          </div>
          <p style={{ textAlign: "center", fontSize: 13, color: "#666", margin: "0 0 15px 0", minHeight: 18, whiteSpace: "pre-wrap" }}>{branding.teks || ""}</p>
          <p style={{ textAlign: "center", fontSize: 11, color: "#22c55e", margin: "0 0 5px 0" }}>● Online - Supabase Tersambung</p>
          {!showGantiPass ? (
            <>
              <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" style={{ width: "100%", padding: 12, margin: "10px 0", borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" style={{ width: "100%", padding: 12, marginBottom: 10, borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, cursor: "pointer", marginBottom: 12 }}>
                <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} style={{ width: 18, height: 18 }} />
                Remember Password
              </label>
              <button onClick={login} style={{ width: "100%", padding: 13, background: "black", color: "white", border: "none", borderRadius: 8, fontWeight: 700 }}>Masuk</button>
              <button onClick={() => setShowGantiPass(true)} style={{ width: "100%", padding: 10, border: "none", background: "transparent", color: "#2563eb", fontWeight: 700, cursor: "pointer", marginTop: 5 }}>Ganti Password?</button>
            </>
          ) : (
            <>
              <h3 style={{ textAlign: "center", margin: "5px 0" }}>Ganti Password</h3>
              <input value={gantiEmail} onChange={(e) => setGantiEmail(e.target.value)} placeholder="Email" style={{ width: "100%", padding: 12, margin: "5px 0", borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
              <input type="password" value={gantiPassLama} onChange={(e) => setGantiPassLama(e.target.value)} placeholder="Password Lama" style={{ width: "100%", padding: 12, margin: "5px 0", borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
              <input type="password" value={gantiPassBaru} onChange={(e) => setGantiPassBaru(e.target.value)} placeholder="Password Baru" style={{ width: "100%", padding: 12, margin: "5px 0 12px", borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
              <button onClick={gantiPassword} style={{ width: "100%", padding: 13, background: "black", color: "white", border: "none", borderRadius: 8, fontWeight: 700 }}>Simpan Password Baru</button>
              <button onClick={() => setShowGantiPass(false)} style={{ width: "100%", padding: 10, border: "none", background: "transparent" }}>Batal</button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (mode === "pengaturanBranding") {
    return (
      <div style={{ padding: 20, fontFamily: "sans-serif", maxWidth: 700, margin: "0 auto" }}>
        <div style={{ padding: 15, background: "#EFF6FF", border: "1px solid #3b82f6", borderRadius: 10 }}>
          <h2 style={{ margin: "0 0 5px 0" }}>Pengaturan Logo, Judul & Teks</h2>
          <p style={{ fontSize: 12, color: "#666", margin: "0 0 12px 0" }}>Hanya Admin yang bisa setting. Muncul di halaman Login.</p>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
            <div style={{ width: 60, height: 60, border: "2px dashed #ccc", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, background: "white", overflow: "hidden" }}>
              {branding.logo ? <img src={branding.logo} alt="Logo" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : ""}
            </div>
            <span style={judulElegan}>{branding.judul || "(Judul Kosong)"}</span>
          </div>
          <p style={{ fontSize: 13, color: "#666", minHeight: 18 }}>{branding.teks || "(Teks Kosong)"}</p>
          <label style={{ fontSize: 13, fontWeight: 700 }}>Logo - Upload Gambar</label>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleUploadLogo} style={{ display: "none" }} />
          <button onClick={() => fileRef.current?.click()} style={{ width: "100%", padding: 12, margin: "5px 0 10px", borderRadius: 8, border: "1px dashed #3b82f6", background: "white", fontWeight: 700, cursor: "pointer" }}>📷 Upload Logo</button>
          {branding.logo && <button onClick={async () => { const b = { ...branding, logo: "" }; setBranding(b); const _db3 = { ...dataRef.current, branding: b }; dataRef.current = _db3; try { await supabase.from("app_data").upsert({ id: 1, data: _db3 }); } catch (e) {} }} style={{ width: "100%", padding: 8, border: "none", background: "transparent", color: "red", marginBottom: 10 }}>Hapus Logo</button>}
          <label style={{ fontSize: 13, fontWeight: 700 }}>Nama Judul (di samping kanan Logo)</label>
          <input value={formJudul} onChange={(e) => setFormJudul(e.target.value)} placeholder="Contoh: Keuangan Toko" style={{ width: "100%", padding: 12, margin: "5px 0 10px", borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
          <label style={{ fontSize: 13, fontWeight: 700 }}>Teks (di bawah Logo & Judul)</label>
          <input value={formTeks} onChange={(e) => setFormTeks(e.target.value)} placeholder="Contoh: Selamat datang, silahkan login" style={{ width: "100%", padding: 12, margin: "5px 0 10px", borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
          <button onClick={simpanBranding} style={{ width: "100%", padding: 12, background: "black", color: "white", border: "none", borderRadius: 8, fontWeight: 700 }}>Simpan Logo, Judul & Teks</button>
          <button onClick={async () => { setFormJudul(""); setFormTeks(""); setBranding({ logo: "", judul: "", teks: "" }); const _db4 = { ...dataRef.current, branding: { logo: "", judul: "", teks: "" } }; dataRef.current = _db4; try { await supabase.from("app_data").upsert({ id: 1, data: _db4 }); } catch (e) {} }} style={{ width: "100%", padding: 10, border: "none", background: "transparent", color: "red" }}>Kosongkan Lagi</button>
        </div>
        <button onClick={() => setMode("")} style={{ width: "100%", padding: 15, background: "#FACC15", color: "black", border: "none", borderRadius: 10, marginTop: 20, fontSize: 16, fontWeight: 700, cursor: "pointer" }}>← Kembali ke Dashboard</button>
        <Kalkulator />
      </div>
    );
  }

  if (mode === "adminPage") {
    return (
      <div style={{ padding: 20, fontFamily: "sans-serif", maxWidth: 700, margin: "0 auto" }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, margin: "0 0 15px 0" }}>Kelola Toko & Akses</h1>
        <div style={{ border: "1px solid #ddd", background: "white" }}>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 15px", borderBottom: "2px solid #000", background: "#f9f9f9" }}>
            <b>Nama Toko</b>
            <button onClick={() => { setFormTokoNama(""); setEditId(null); setShowFormToko(true); }} style={{ padding: "6px 12px", background: "black", color: "white", border: "none", borderRadius: 6 }}>+ Buat Toko Baru</button>
          </div>
          {tokos.map((t) => (
            <div key={t.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 15px", borderBottom: "1px solid #eee", background: tokoDipilihAdmin?.id === t.id ? "#eff6ff" : "white" }}>
              <div onClick={() => setTokoDipilihAdmin(t)} style={{ cursor: "pointer", flex: 1 }}>
                <b style={{ fontSize: 16 }}>{t.nama} {tokoDipilihAdmin?.id === t.id ? "◀ Dipilih" : "→"}</b>
                <p style={{ margin: 0, fontSize: 12, color: "#888" }}>{t.akses.length} user punya akses: {t.akses.join(", ")}</p>
              </div>
              <div style={{ whiteSpace: "nowrap" }}>
                <button onClick={() => { setEditId(t.id); setFormTokoNama(t.nama); setShowFormToko(true); }}>Edit</button>
                <button onClick={() => { if (confirm("Hapus toko " + t.nama + "?")) { updateTokos(tokos.filter((x) => x.id !== t.id)); updateAkuns(akuns.filter((x) => x.tokoId !== t.id)); if (tokoDipilihAdmin?.id === t.id) setTokoDipilihAdmin(null); } }} style={{ color: "red", marginLeft: 5 }}>Hapus</button>
              </div>
            </div>
          ))}
        </div>
        {showFormToko && (
          <div style={{ marginTop: 10, padding: 15, background: "#f9f9f9", borderRadius: 10, border: "1px solid #ddd" }}>
            <label><b>{editId ? "Edit Nama Toko" : "Nama Toko Baru"}</b></label>
            <input value={formTokoNama} onChange={(e) => setFormTokoNama(e.target.value)} placeholder="Misal: TOKO C" autoFocus style={{ width: "100%", padding: 12, marginTop: 8, borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
            <button onClick={simpanTokoAdmin} style={{ width: "100%", padding: 12, background: "black", color: "white", border: "none", borderRadius: 8, marginTop: 10 }}>Simpan Toko</button>
            <button onClick={() => { setShowFormToko(false); setEditId(null); }} style={{ width: "100%", padding: 10, border: "none", background: "transparent" }}>Batal</button>
          </div>
        )}
        {tokoDipilihAdmin && (
          <div style={{ marginTop: 20, padding: 15, background: "#fffbeb", borderRadius: 10, border: "1px solid #f59e0b" }}>
            <h2 style={{ marginTop: 0 }}>Akses untuk {tokoDipilihAdmin.nama}</h2>
            <p style={{ fontSize: 13, color: "#666" }}>Centang user yang boleh melihat & mengisi toko ini. Berlaku untuk Akun, Transaksi & Memo toko ini.</p>
            {allUsers.map((u) => {
              const dicentang = tokoDipilihAdmin.akses.includes(u.email);
              return (
                <label key={u.email} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: "1px solid #eee", cursor: "pointer" }}>
                  <input type="checkbox" checked={dicentang} onChange={() => toggleAkses(tokoDipilihAdmin.id, u.email)} style={{ width: 20, height: 20 }} />
                  <span style={{ flex: 1 }}><b>{u.nama}</b> - {u.email} {dicentang ? "✅ Punya Akses" : "❌ Tidak Ada Akses"}</span>
                </label>
              );
            })}
          </div>
        )}
        <h2 style={{ marginTop: 25 }}>Kelola User Email</h2>
        <div style={{ border: "1px solid #ddd", background: "white" }}>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 15px", borderBottom: "2px solid #000", background: "#f9f9f9" }}>
            <b>User</b>
            <button onClick={() => { setFormUserNama(""); setFormUserEmail(""); setFormUserPass(""); setEditId(null); setShowFormUser(true); }} style={{ padding: "6px 12px", background: "black", color: "white", border: "none", borderRadius: 6 }}>+ Buat User Baru</button>
          </div>
          {allUsers.map((u) => (
            <div key={u.email} style={{ display: "flex", justifyContent: "space-between", padding: "10px 15px", borderBottom: "1px solid #eee", fontSize: 14 }}>
              <span>{u.nama} - {u.email} - {u.pass}</span>
              <span style={{ whiteSpace: "nowrap" }}>
                <button onClick={() => { setEditId(u.email); setFormUserNama(u.nama); setFormUserEmail(u.email); setFormUserPass(u.pass); setShowFormUser(true); }}>Edit</button>
                <button onClick={() => { if (u.email === ADMIN_EMAIL) return alert("Admin tidak bisa dihapus!"); if (confirm("Hapus user " + u.email + "?")) updateAllUsers(allUsers.filter((x) => x.email !== u.email)); }} style={{ color: "red", marginLeft: 5 }}>Hapus</button>
              </span>
            </div>
          ))}
        </div>
        {showFormUser && (
          <div style={{ marginTop: 10, padding: 15, background: "#f9f9f9", borderRadius: 10, border: "1px solid #ddd" }}>
            <label><b>{editId ? "Edit User" : "User Email Baru"}</b></label>
            <input value={formUserNama} onChange={(e) => setFormUserNama(e.target.value)} placeholder="Nama User" style={{ width: "100%", padding: 12, marginTop: 8, borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
            <input value={formUserEmail} onChange={(e) => setFormUserEmail(e.target.value)} placeholder="Email Baru" style={{ width: "100%", padding: 12, marginTop: 8, borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
            <input value={formUserPass} onChange={(e) => setFormUserPass(e.target.value)} placeholder="Password" style={{ width: "100%", padding: 12, marginTop: 8, borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
            <button onClick={simpanUserAdmin} style={{ width: "100%", padding: 12, background: "black", color: "white", border: "none", borderRadius: 8, marginTop: 10 }}>Simpan User</button>
            <button onClick={() => { setShowFormUser(false); setEditId(null); }} style={{ width: "100%", padding: 10, border: "none", background: "transparent" }}>Batal</button>
          </div>
        )}
        <button onClick={() => setMode("")} style={{ width: "100%", padding: 15, background: "#FACC15", color: "black", border: "none", borderRadius: 10, marginTop: 25, fontSize: 16, fontWeight: 700, cursor: "pointer" }}>← Kembali ke Dashboard</button>
        <Kalkulator />
      </div>
    );
  }

  if (akunAktif) {
    const akun = akuns.find((a) => a.id === akunAktif.id);
    const dariAkun = akuns.find((a) => a.id === parseInt(formAkunDari || String(akun.id)));
    const keAkun = akuns.find((a) => a.id === parseInt(formAkunTujuan));
    const ketPindahOtomatis = dariAkun && keAkun ? `Pindah dari ${dariAkun.nama} ke ${keAkun.nama}` : "";
    return (
      <div style={{ padding: 20, fontFamily: "sans-serif", maxWidth: 900, margin: "0 auto" }}>
        <h1 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 12px 0" }}>{tokoTampil?.nama}</h1>
        <div style={{ display: "flex", gap: 8, marginBottom: 15, alignItems: "center" }}>
          <button onClick={() => { setMode("masuk"); setFilterJenis("masuk"); setFormAkunDari(String(akun.id)); }} style={{ padding: "10px 20px", background: filterJenis === "masuk" ? "#15803d" : "#22c55e", color: "white", border: filterJenis === "masuk" ? "3px solid #000" : "none", borderRadius: 6, fontWeight: 700 }}>Masuk</button>
          <button onClick={() => { setMode("keluar"); setFilterJenis("keluar"); setFormAkunDari(String(akun.id)); }} style={{ padding: "10px 20px", background: filterJenis === "keluar" ? "#b91c1c" : "#ef4444", color: "white", border: filterJenis === "keluar" ? "3px solid #000" : "none", borderRadius: 6, fontWeight: 700 }}>Keluar</button>
          <button onClick={() => { setMode("pindah"); setFilterJenis("pindah"); setFormAkunDari(String(akun.id)); setFormAkunTujuan(""); setFormTanggal(TANGGAL_HARI_INI); }} style={{ padding: "10px 20px", background: filterJenis === "pindah" ? "#1d4ed8" : "#3b82f6", color: "white", border: filterJenis === "pindah" ? "3px solid #000" : "none", borderRadius: 6, fontWeight: 700 }}>Pindah Dana</button>
          <div style={{ flex: 1 }}></div>
          <button onClick={() => setShowKalkulator(true)} title="Kalkulator" style={{ padding: "10px 14px", background: "white", border: "2px solid #333", borderRadius: 8, cursor: "pointer", fontSize: 18 }}>🧮</button>
          <button onClick={() => { setAkunAktif(null); setMode(""); setFilterJenis(""); }} style={{ padding: "10px 16px", background: "#FACC15", color: "black", border: "1px solid #eab308", borderRadius: 6, cursor: "pointer", fontWeight: 700 }}>← Kembali ke Dashboard</button>
        </div>
        {(mode === "masuk" || mode === "keluar") && (
          <div style={{ padding: 15, background: "#f9f9f9", borderRadius: 10, marginBottom: 15 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>{mode === "masuk" ? "Masuk" : "Keluar"} - {akun.nama}</h3>
              <div style={{ display: "flex", gap: 6 }}>
                <button onClick={() => simpanTransaksi(mode)} title="Simpan" style={{ padding: "8px 12px", background: "black", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 }}>💾 Simpan</button>
                <button onClick={() => setMode("")} title="Batal" style={{ padding: "8px 12px", background: "#e5e7eb", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 }}>✖ Batal</button>
              </div>
            </div>
            <input value={formNominal} onChange={(e) => setFormNominal(e.target.value)} type="number" placeholder="Jumlah Rp" style={{ width: "100%", padding: 12, marginBottom: 10, borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
            <input value={formKeterangan} onChange={(e) => setFormKeterangan(e.target.value)} placeholder="Keterangan" style={{ width: "100%", padding: 12, marginBottom: 10, borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
            <select value={formKategori} onChange={(e) => setFormKategori(e.target.value)} style={{ width: "100%", padding: 12, marginBottom: 10, borderRadius: 8 }}>
              <option value="">Pilih Kategori</option>
              {kategoriDiToko.map((k) => <option key={k.id} value={k.nama}>{k.nama}</option>)}
            </select>
          </div>
        )}
        {mode === "pindah" && (
          <div style={{ padding: 15, background: "#eff6ff", borderRadius: 10, marginBottom: 15 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Pindah Dana</h3>
              <div style={{ display: "flex", gap: 6 }}>
                <button onClick={() => simpanTransaksi("pindah")} title="Simpan Pindah Dana" style={{ padding: "8px 12px", background: "black", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 }}>💾 Simpan</button>
                <button onClick={() => setMode("")} title="Batal" style={{ padding: "8px 12px", background: "#e5e7eb", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 }}>✖ Batal</button>
              </div>
            </div>
            <label>Tanggal</label>
            <input type="date" value={formTanggal} onChange={(e) => setFormTanggal(e.target.value)} style={{ width: "100%", padding: 12, margin: "5px 0 10px", borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
            <label>Dari Akun</label>
            <select value={formAkunDari} onChange={(e) => setFormAkunDari(e.target.value)} style={{ width: "100%", padding: 12, margin: "5px 0 10px", borderRadius: 8 }}>
              {akunDiToko.map((a) => <option key={a.id} value={a.id}>{a.nama} (Saldo: Rp {a.saldo.toLocaleString("id-ID")})</option>)}
            </select>
            <label>Ke Akun</label>
            <select value={formAkunTujuan} onChange={(e) => setFormAkunTujuan(e.target.value)} style={{ width: "100%", padding: 12, margin: "5px 0 10px", borderRadius: 8 }}>
              <option value="">Pilih Ke Akun</option>
              {akunDiToko.filter((a) => a.id !== parseInt(formAkunDari)).map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
            </select>
            <label>Jumlah</label>
            <input value={formNominal} onChange={(e) => setFormNominal(e.target.value)} type="number" placeholder="Jumlah Rp" style={{ width: "100%", padding: 12, margin: "5px 0 10px", borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
            <label>Keterangan (Otomatis)</label>
            <input value={ketPindahOtomatis} readOnly placeholder="Pilih Dari & Ke Akun dulu" style={{ width: "100%", padding: 12, margin: "5px 0 0", borderRadius: 8, border: "1px solid #ddd", background: "#f5f5f5", boxSizing: "border-box" }} />
          </div>
        )}
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", padding: 12, background: "#f8fafc", border: "1px solid #ddd", borderRadius: 10, marginBottom: 12 }}>
          <b style={{ fontSize: 14 }}>Histori {akun.nama} {filterJenis ? ` - ${filterJenis.toUpperCase()}` : ""}:</b>
          <label style={{ fontSize: 13 }}>Dari Tanggal</label>
          <input type="date" value={filterDari} onChange={(e) => setFilterDari(e.target.value)} style={{ padding: 9, borderRadius: 8, border: "1px solid #ddd" }} />
          <label style={{ fontSize: 13 }}>s/d</label>
          <input type="date" value={filterSampai} onChange={(e) => setFilterSampai(e.target.value)} style={{ padding: 9, borderRadius: 8, border: "1px solid #ddd" }} />
          <button onClick={() => setFilterJenis("")} style={{ padding: "9px 12px", background: "white", border: "1px solid #ccc", borderRadius: 8, fontWeight: 700 }}>Semua</button>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead><tr style={{ borderBottom: "2px solid #000", background: "white" }}>
              <th style={{ textAlign: "left", padding: 8, whiteSpace: "nowrap" }}>Tanggal</th><th style={{ textAlign: "right", padding: 8, whiteSpace: "nowrap" }}>Masuk</th><th style={{ textAlign: "right", padding: 8, whiteSpace: "nowrap" }}>Keluar</th><th style={{ textAlign: "right", padding: 8, whiteSpace: "nowrap" }}>Saldo</th><th style={{ textAlign: "left", padding: 8 }}>Keterangan</th><th style={{ textAlign: "left", padding: 8, whiteSpace: "nowrap" }}>Kategori</th><th style={{ textAlign: "left", padding: 8, whiteSpace: "nowrap" }}>User</th><th style={{ textAlign: "left", padding: 8, whiteSpace: "nowrap" }}>Date Modified</th><th style={{ padding: 8, whiteSpace: "nowrap" }}>Aksi</th>
              <th style={{ padding: 8, whiteSpace: "nowrap", textAlign: "center", background: "#FEF2F2" }}>
                <label style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer", justifyContent: "center" }}>
                  <input type="checkbox" checked={centangHapusSemua} onChange={() => { setCentangHapusSemua(true); handleCentangHapusSemua(); }} style={{ width: 20, height: 20, accentColor: "red", cursor: "pointer" }} />
                  <span style={{ fontSize: 11, color: "red", fontWeight: 800 }}>Hapus<br />Semua</span>
                </label>
              </th>
            </tr></thead>
            <tbody>
              {transaksiDiAkun.map((t, idx) => (
                <tr key={t.id} style={{ borderBottom: "1px solid #ddd", background: idx % 2 === 0 ? "#F1F5F9" : "#FFFFFF" }}>
                  <td style={{ padding: 8, whiteSpace: "nowrap" }}>{t.tanggal}</td>
                  <td style={{ padding: 8, textAlign: "right", whiteSpace: "nowrap" }}>{t.masuk ? t.masuk.toLocaleString("id-ID") + ",00" : "-"}</td>
                  <td style={{ padding: 8, textAlign: "right", whiteSpace: "nowrap" }}>{t.keluar ? t.keluar.toLocaleString("id-ID") + ",00" : "-"}</td>
                  <td style={{ padding: 8, textAlign: "right", whiteSpace: "nowrap", color: t.saldoSetelah < 0 ? "red" : "black" }}>{t.saldoSetelah.toLocaleString("id-ID") + ",00"}</td>
                  <td style={{ padding: 8, whiteSpace: "pre-wrap", wordBreak: "break-word", maxWidth: 320, minWidth: 120 }}>{wrap150(t.keterangan)}</td>
                  <td style={{ padding: 8, whiteSpace: "nowrap" }}>{t.kategori}</td>
                  <td style={{ padding: 8, color: "blue", whiteSpace: "nowrap" }}>{t.user}</td>
                  <td style={{ padding: 8, whiteSpace: "nowrap" }}>{t.dateModified}</td>
                  <td style={{ padding: 8, whiteSpace: "nowrap" }}>
                    <button onClick={() => { setEditId(t.id); setFormKeterangan(t.keterangan); setMode("editTransaksi"); }}>Edit</button>
                    <button onClick={() => { if (confirm("Hapus transaksi ini?")) { updateTransaksi(transaksi.filter((x) => x.id !== t.id)); updateAkuns(akuns.map((a) => a.id === akun.id ? { ...a, saldo: t.masuk ? a.saldo - t.masuk : a.saldo + t.keluar } : a)); } }} style={{ color: "red", marginLeft: 5 }}>Hapus</button>
                  </td>
                  <td style={{ padding: 8, textAlign: "center" }}></td>
                </tr>
              ))}
            </tbody>
          </table>
          {transaksiDiAkun.length === 0 && <p style={{ color: "#888" }}>Tidak ada transaksi untuk filter ini. Coba ubah tanggal / klik Semua.</p>}
          <p style={{ fontSize: 13, color: "#666", marginTop: 10, textAlign: "right" }}>{transaksiDiAkun.length} transaksi</p>
        </div>
        <Kalkulator />
      </div>
    );
  }

  return (
    <div style={{ padding: 20, fontFamily: "sans-serif", maxWidth: 700, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <b style={{ fontSize: 19, fontWeight: 800 }}>{user.nama || user.email}</b>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {isAdmin && (
            <button onClick={() => setMode("pengaturanBranding")} title="Pengaturan Logo, Judul & Teks" style={{ width: 42, height: 42, borderRadius: "50%", border: "2px solid #3b82f6", background: "white", overflow: "hidden", cursor: "pointer", padding: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
              {branding.logo ? <img src={branding.logo} alt="Profil" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "👤"}
            </button>
          )}
          <button onClick={() => setUser(null)} style={{ padding: "10px 18px", background: "#ef4444", color: "white", border: "none", borderRadius: 8, fontSize: 15, fontWeight: 800, cursor: "pointer" }}>Logout</button>
        </div>
      </div>
      {isAdmin && (
        <div style={{ marginTop: 12 }}>
          <button onClick={() => setMode("adminPage")} style={{ width: "100%", padding: 13, background: "black", color: "white", border: "none", borderRadius: 8, fontSize: 15, fontWeight: 800, cursor: "pointer" }}>Kelola Toko & Akses (Admin) →</button>
          <select value={tokoIdAktif} onChange={(e) => setTokoIdAktif(parseInt(e.target.value))} style={{ width: "100%", padding: "12px 10px", borderRadius: 8, marginTop: 8, background: "#DBEAFE", border: "2px solid #3b82f6", fontSize: 15, fontWeight: 800, cursor: "pointer" }}>
            {tokoSaya.map((t) => <option key={t.id} value={t.id}>Lihat: {t.nama}</option>)}
          </select>
        </div>
      )}
      {!punyaAksesTokoTampil && (
        <div style={{ marginTop: 20, padding: 15, background: "#FEF2F2", border: "1px solid #ef4444", borderRadius: 10, textAlign: "center" }}>
          <b>Kamu tidak punya akses ke toko ini.</b><br />Hubungi Admin untuk diberi akses.
        </div>
      )}
      {punyaAksesTokoTampil && (
        <>
          <div style={{ marginTop: 20, border: "1px solid #ddd", background: "white" }}>
            {akunDiToko.map((a) => (
              <div key={a.id} style={{ display: "flex", alignItems: "center", padding: "12px 15px", borderBottom: "1px solid #ddd" }}>
                <div onClick={() => { setAkunAktif(a); setFilterJenis(""); setFilterDari(TANGGAL_1_BULAN_LALU); setFilterSampai(TANGGAL_HARI_INI); }} style={{ cursor: "pointer", flex: 1, display: "flex", alignItems: "center" }}>
                  <b style={{ fontSize: 16, fontWeight: 700, flex: 1 }}>{a.nama}</b>
                  <b style={{ fontSize: 16, fontWeight: 700, width: 140, textAlign: "right", color: a.saldo < 0 ? "red" : "black" }}>{a.saldo.toLocaleString("id-ID")},00</b>
                </div>
                <div style={{ width: 95, textAlign: "right", whiteSpace: "nowrap", marginLeft: 10 }}>
                  <button onClick={() => { setEditId(a.id); setFormNama(a.nama); setMode("editAkun"); }}>Edit</button>
                  <button onClick={() => hapusAkun(a.id, a.nama)} style={{ color: "red", marginLeft: 5 }}>Hapus</button>
                </div>
              </div>
            ))}
            <div style={{ display: "flex", alignItems: "center", padding: "12px 15px" }}>
              <b style={{ fontSize: 16, fontWeight: 700, flex: 1 }}>Total Saldo</b>
              <b style={{ fontSize: 16, fontWeight: 700, width: 140, textAlign: "right", color: totalSaldo < 0 ? "red" : "black" }}>{totalSaldo.toLocaleString("id-ID")},00</b>
              <button onClick={() => setShowKalkulator(true)} title="Kalkulator" style={{ marginLeft: 10, width: 38, height: 38, background: "white", border: "2px solid #333", borderRadius: 8, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>🧮</button>
              <div style={{ width: 52, marginLeft: 5 }}></div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button onClick={() => { if (akunDiToko.length === 0) return alert("Buat akun dulu!"); setAkunAktif(akunDiToko[0]); setMode("masuk"); setFilterJenis("masuk"); }} style={{ flex: 1, padding: 15, background: "#22c55e", color: "white", border: "none", fontSize: 15, fontWeight: 700 }}>Masuk</button>
            <button onClick={() => { if (akunDiToko.length === 0) return alert("Buat akun dulu!"); setAkunAktif(akunDiToko[0]); setMode("keluar"); setFilterJenis("keluar"); }} style={{ flex: 1, padding: 15, background: "#ef4444", color: "white", border: "none", fontSize: 15, fontWeight: 700 }}>Keluar</button>
            <button onClick={() => { if (akunDiToko.length === 0) return alert("Buat akun dulu!"); setAkunAktif(akunDiToko[0]); setFormAkunDari(String(akunDiToko[0].id)); setFormTanggal(TANGGAL_HARI_INI); setMode("pindah"); setFilterJenis("pindah"); }} style={{ flex: 1, padding: 15, background: "#3b82f6", color: "white", border: "none", fontSize: 15, fontWeight: 700 }}>Pindah Dana</button>
            <button onClick={() => setMode("kategori")} style={{ flex: 1, padding: 15, background: "#f59e0b", color: "white", border: "none", fontSize: 15, fontWeight: 700 }}>Kategori</button>
            <button onClick={() => { setFormNama(""); setMode("tambahAkun"); }} style={{ flex: 1, padding: 15, border: "1px solid #ccc", background: "#eee", fontSize: 15, fontWeight: 700 }}>+ Akun</button>
          </div>
        </>
      )}
      {mode === "pindah" && !akunAktif && punyaAksesTokoTampil && (
        <div style={{ marginTop: 12, padding: 15, background: "#eff6ff", borderRadius: 10 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Pindah Dana</h3>
            <div style={{ display: "flex", gap: 6 }}>
              <button onClick={simpanPindahDashboard} title="Simpan Pindah Dana" style={{ padding: "8px 12px", background: "black", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 }}>💾 Simpan</button>
              <button onClick={() => setMode("")} title="Batal" style={{ padding: "8px 12px", background: "#e5e7eb", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14 }}>✖ Batal</button>
            </div>
          </div>
          <label>Tanggal</label>
          <input type="date" value={formTanggal} onChange={(e) => setFormTanggal(e.target.value)} style={{ width: "100%", padding: 12, margin: "5px 0 10px", borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
          <label>Dari Akun</label>
          <select value={formAkunDari} onChange={(e) => setFormAkunDari(e.target.value)} style={{ width: "100%", padding: 12, margin: "5px 0 10px", borderRadius: 8 }}>
            {akunDiToko.map((a) => <option key={a.id} value={a.id}>{a.nama} (Saldo: Rp {a.saldo.toLocaleString("id-ID")})</option>)}
          </select>
          <label>Ke Akun</label>
          <select value={formAkunTujuan} onChange={(e) => setFormAkunTujuan(e.target.value)} style={{ width: "100%", padding: 12, margin: "5px 0 10px", borderRadius: 8 }}>
            <option value="">Pilih Ke Akun</option>
            {akunDiToko.filter((a) => a.id !== parseInt(formAkunDari)).map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
          </select>
          <label>Jumlah</label>
          <input value={formNominal} onChange={(e) => setFormNominal(e.target.value)} type="number" placeholder="Jumlah Rp" style={{ width: "100%", padding: 12, margin: "5px 0 10px", borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
          <label>Keterangan (Otomatis)</label>
          <input value={(() => { const d = akuns.find((a) => a.id === parseInt(formAkunDari)); const t = akuns.find((a) => a.id === parseInt(formAkunTujuan)); return d && t ? `Pindah dari ${d.nama} ke ${t.nama}` : ""; })()} readOnly placeholder="Pilih Dari & Ke Akun dulu" style={{ width: "100%", padding: 12, margin: "5px 0 0", borderRadius: 8, border: "1px solid #ddd", background: "#f5f5f5", boxSizing: "border-box" }} />
        </div>
      )}
      {(mode === "tambahAkun" || mode === "editAkun") && punyaAksesTokoTampil && (
        <div style={{ marginTop: 10, padding: 15, background: "#f9f9f9", borderRadius: 10, border: "1px solid #ddd" }}>
          <label style={{ fontWeight: 700 }}>{mode === "editAkun" ? "Edit Nama Akun" : "Nama Akun Baru"}</label>
          <input value={formNama} onChange={(e) => setFormNama(e.target.value)} placeholder="Misal: KAS, BANK, DANA" autoFocus style={{ width: "100%", padding: 12, marginTop: 8, borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box" }} />
          <button onClick={tambahAkun} style={{ width: "100%", padding: 12, background: "black", color: "white", border: "none", borderRadius: 8, marginTop: 10 }}>Simpan Akun</button>
          <button onClick={() => setMode("")} style={{ width: "100%", padding: 10, border: "none", background: "transparent" }}>Batal</button>
        </div>
      )}
      {mode === "kategori" && punyaAksesTokoTampil && (
        <div style={{ marginTop: 15, padding: 15, background: "#fffbeb", borderRadius: 10 }}>
          <h3>Kategori - {tokoTampil?.nama}</h3>
          {kategoriDiToko.map((k) => (
            <div key={k.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #eee" }}>
              <span>{k.nama}</span>
              <span><button onClick={() => { setEditId(k.id); setFormNama(k.nama); setMode("editKategori"); }}>Edit</button><button onClick={() => { if (confirm("Hapus kategori?")) updateKategoris(kategoris.filter((x) => x.id !== k.id)); }} style={{ color: "red", marginLeft: 5 }}>Hapus</button></span>
            </div>
          ))}
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <input value={formNama} onChange={(e) => setFormNama(e.target.value)} placeholder="Nama Kategori Baru" style={{ flex: 1, padding: 10, borderRadius: 8, border: "1px solid #ddd" }} />
            <button onClick={() => { if (!formNama) return; let baru; if (mode === "editKategori") { baru = kategoris.map((k) => k.id === editId ? { ...k, nama: formNama } : k); } else { baru = [...kategoris, { id: Date.now(), tokoId: tokoTampil.id, nama: formNama }]; } updateKategoris(baru); setFormNama(""); setEditId(null); }} style={{ padding: "0 15px", background: "black", color: "white", border: "none", borderRadius: 8 }}>+ Simpan</button>
          </div>
          <button onClick={() => setMode("")} style={{ width: "100%", padding: "12px", background: "#FACC15", color: "black", border: "1px solid #eab308", borderRadius: 8, marginTop: 12, fontSize: 15, fontWeight: 800, cursor: "pointer" }}>Tutup Kategori</button>
        </div>
      )}
      {punyaAksesTokoTampil && (
        <div style={{ marginTop: 20, padding: 15, background: "#FFFBEA", border: "1px solid #f59e0b", borderRadius: 10 }}>
          <h3 style={{ margin: "0 0 10px 0" }}>📝 Memo - {tokoTampil?.nama} ({memoDiToko.length})</h3>
          <textarea value={formMemo} onChange={(e) => setFormMemo(e.target.value)} placeholder="Tulis memo / catatan di sini..." rows={3} style={{ width: "100%", padding: 12, borderRadius: 8, border: "1px solid #ddd", boxSizing: "border-box", fontFamily: "sans-serif" }} />
          <div style={{ display: "flex", gap: 8, marginTop: 8, marginBottom: 12 }}>
            <button onClick={simpanMemo} style={{ flex: 1, padding: 12, background: "black", color: "white", border: "none", borderRadius: 8, fontWeight: 700 }}>{editMemoId ? "Simpan Perubahan Memo" : "+ Simpan Memo"}</button>
            {editMemoId && <button onClick={() => { setEditMemoId(null); setFormMemo(""); }} style={{ padding: "0 15px", border: "1px solid #ddd", background: "white", borderRadius: 8 }}>Batal Edit</button>}
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, background: "white" }}>
              <thead><tr style={{ borderBottom: "2px solid #000", background: "white" }}>
                <th style={{ textAlign: "left", padding: 8, whiteSpace: "nowrap" }}>Memo</th>
                <th style={{ textAlign: "left", padding: 8, whiteSpace: "nowrap" }}>Dibuat</th>
                <th style={{ textAlign: "left", padding: 8, whiteSpace: "nowrap" }}>Diubah</th>
                <th style={{ textAlign: "left", padding: 8, whiteSpace: "nowrap" }}>User</th>
                <th style={{ padding: 8, whiteSpace: "nowrap" }}>Aksi</th>
              </tr></thead>
              <tbody>
                {memoDiToko.map((m, idx) => (
                  <tr key={m.id} style={{ borderBottom: "1px solid #ddd", background: idx % 2 === 0 ? "#F1F5F9" : "#FFFFFF" }}>
                    <td style={{ padding: 8, whiteSpace: "pre-wrap", wordBreak: "break-word", maxWidth: 320, minWidth: 120 }}>{wrap150(m.teks)}</td>
                    <td style={{ padding: 8, whiteSpace: "nowrap" }}>{m.dibuat}</td>
                    <td style={{ padding: 8, whiteSpace: "nowrap" }}>{m.diubah}</td>
                    <td style={{ padding: 8, color: "blue", whiteSpace: "nowrap" }}>{m.user}</td>
                    <td style={{ padding: 8, whiteSpace: "nowrap" }}>
                      <button onClick={() => { setEditMemoId(m.id); setFormMemo(m.teks); }}>Edit</button>
                      <button onClick={() => hapusMemo(m.id)} style={{ color: "red", marginLeft: 5 }}>Hapus</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {memoDiToko.length === 0 && <p style={{ color: "#888", fontSize: 13 }}>Belum ada memo di toko ini.</p>}
            <p style={{ fontSize: 13, color: "#666", marginTop: 10, textAlign: "right" }}>{memoDiToko.length} memo</p>
          </div>
        </div>
      )}
      <Kalkulator />
    </div>
  );
}
