const fs = require("fs");
let t = fs.readFileSync("app/page.tsx", "utf-8");

t = t.replace(
  'const { data: b } = await supabase.from("branding").select("*").eq("id", 1).single();\n        if (b) { setBranding({ logo: b.logo || "", judul: b.judul || "", teks: b.teks || "" }); setFormJudul(b.judul || ""); setFormTeks(b.teks || ""); }',
  'if (d?.branding) { setBranding({ logo: d.branding.logo || "", judul: d.branding.judul || "", teks: d.branding.teks || "" }); setFormJudul(d.branding.judul || ""); setFormTeks(d.branding.teks || ""); }'
);
t = t.replaceAll(
  'try { await supabase.from("branding").upsert({ id: 1, logo: b.logo, judul: b.judul, teks: b.teks }); } catch (e) {}',
  'const _db = { ...dataRef.current, branding: b }; dataRef.current = _db; try { await supabase.from("app_data").upsert({ id: 1, data: _db }); } catch (e) {}'
);
t = t.replaceAll(
  'try { await supabase.from("branding").upsert({ id: 1, logo: "", judul: b.judul, teks: b.teks }); } catch (e) {}',
  'const _db3 = { ...dataRef.current, branding: b }; dataRef.current = _db3; try { await supabase.from("app_data").upsert({ id: 1, data: _db3 }); } catch (e) {}'
);
t = t.replaceAll(
  'try { await supabase.from("branding").upsert({ id: 1, logo: "", judul: "", teks: "" }); } catch (e) {}',
  'const _db4 = { ...dataRef.current, branding: { logo: "", judul: "", teks: "" } }; dataRef.current = _db4; try { await supabase.from("app_data").upsert({ id: 1, data: _db4 }); } catch (e) {}'
);
t = t.replaceAll('>{user.email}</b>', '>{user.nama || user.email}</b>');

fs.writeFileSync("app/page.tsx", t, "utf-8");
console.log("BERES - branding udah pindah ke app_data + nama jadi Admin");