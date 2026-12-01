// ─────────────────────────────────────────────────────────────
// Hevra ortak veri katmanı: ana site, QR menü ve yönetim paneli buradan okur.
// Yayındaki veri: data/site.json (yönetim panelinden "Yayınla" ile yazılır).
// O dosya okunamazsa aşağıdaki varsayılanlar kullanılır.
// ─────────────────────────────────────────────────────────────
(function () {
  const REPO = "zanagamestudios-lgtm/hevra";   // yayın deposu
  const BRANCH = "main";
  const DRAFT_KEY = "hevra-taslak";
  const ASSET_V = "5";

  const DEFAULTS = {
    version: 1,
    updatedAt: 0,
    products: [
      { group: "Salça ve nar ekşisi", img: "assets/urun/salca.jpg", items: [
        { name: "Domates salçası", unit: "", price: 350 },
        { name: "Biber salçası, acı", unit: "", price: 500 },
        { name: "Biber salçası, tatlı", unit: "", price: 500 },
        { name: "Nar ekşisi", unit: "", price: 850 },
      ] },
      { group: "Baharat", img: "assets/urun/baharat.jpg", items: [
        { name: "Sumak", unit: "", price: 500 },
        { name: "İsot", unit: "", price: 850 },
      ] },
      { group: "Kurutmalık", img: "assets/urun/kurutmalik.jpg", items: [
        { name: "Kızartmalık patlıcan", unit: "kg", price: 650 },
        { name: "Kızartmalık biber", unit: "kg", price: 1000 },
        { name: "Domates kurusu", unit: "kg", price: 500 },
        { name: "Dolmalık biber", unit: "ip", price: 300 },
        { name: "Dolmalık acur", unit: "ip", price: 300 },
        { name: "Dolmalık patlıcan", unit: "ip", price: 300 },
        { name: "Dolmalık kabak", unit: "", price: 350 },
      ] },
      { group: "Reçel", img: "assets/urun/recel.jpg", items: [
        { name: "Portakal reçeli", unit: "350 gr", price: 200 },
        { name: "Kabak reçeli", unit: "850 gr", price: 450 },
      ] },
      { group: "Turşu", img: "assets/urun/tursu.jpg", items: [
        { name: "Karışık turşu", unit: "küçük bidon", price: 100 },
        { name: "Karışık turşu", unit: "5 kg bidon", price: 500 },
        { name: "Mor lahana turşusu", unit: "küçük bidon", price: 100 },
        { name: "Mor lahana turşusu", unit: "5 kg bidon", price: 500 },
      ] },
      { group: "Kahve", img: "assets/urun/kahve.jpg", items: [
        { name: "Menengiç kahvesi", unit: "kavanoz", price: 550 },
      ] },
    ],
    // Haftalık menü: ilk yemek günün ana yemeğidir.
    menu: [
      { tr: "Pazartesi", ku: "Duşem",   dishes: ["Terbiyeli tavuk", "Körili makarna", "Salata"] },
      { tr: "Salı",      ku: "Sêşem",   dishes: ["Türlü", "Bulgur pilavı", "Cacık"] },
      { tr: "Çarşamba",  ku: "Çarşem",  dishes: ["Lahmacun", "Salata", "Ayran"] },
      { tr: "Perşembe",  ku: "Pêncşem", dishes: ["Kıymalı ıspanak", "Makarna", "Salata"] },
      { tr: "Cuma",      ku: "În",      dishes: ["Taze fasulye", "Pilav", "Cacık"] },
      { tr: "Cumartesi", ku: "Şemî",    dishes: ["Biber dolması", "Mercimek çorbası", "Salata"] },
      { tr: "Pazar",     ku: "Yekşem",  dishes: ["Mumbar", "Salata"] },
    ],
    // Yönetim panelinden yüklenen yemek görselleri: { "yemek adı (küçük harf)": "yol" }. Kütüphaneden önce gelir.
    dishImages: {},
    // QR menü
    // QR menü: müşteriden gelen liste (1 Aralık 2026). Panelden düzenlenir.
    qr: { dayPrice: "400 ₺", note: "", showWeek: false, showProducts: false, sections: [{"title": "Kahvaltı", "items": [{"name": "Serpme kahvaltı", "desc": "2 kişilik. Eklenen her kişi için +300 ₺", "price": "600 ₺"}, {"name": "Kahvaltı tabağı", "desc": "", "price": "300 ₺"}]}, {"title": "Sıcak içecekler", "items": [{"name": "Çay", "desc": "", "price": "30 ₺"}, {"name": "Türk kahvesi", "desc": "", "price": "150 ₺"}, {"name": "Menengiç kahvesi", "desc": "", "price": "150 ₺"}, {"name": "Mırra", "desc": "", "price": "150 ₺"}, {"name": "Americano", "desc": "", "price": "150 ₺"}, {"name": "Latte", "desc": "", "price": "150 ₺"}, {"name": "French press", "desc": "", "price": "150 ₺"}, {"name": "Nescafe çeşitleri", "desc": "", "price": "100 ₺"}, {"name": "Salep", "desc": "", "price": "150 ₺"}, {"name": "Sıcak çikolata", "desc": "", "price": "150 ₺"}, {"name": "Kış çayı", "desc": "", "price": "150 ₺"}, {"name": "Bitki çayı", "desc": "Nane, limon, kekik ya da ıhlamur; bardak", "price": "30 ₺"}]}, {"title": "Soğuk içecekler", "items": [{"name": "Sıkma portakal suyu", "desc": "", "price": "150 ₺"}, {"name": "Gül şerbeti", "desc": "", "price": "150 ₺"}, {"name": "Maden suları", "desc": "", "price": "60 ₺"}, {"name": "Su", "desc": "", "price": "20 ₺"}]}] },
  };

  // Hazır yemek görseli kütüphanesi (assets/yemek/<dosya>.jpg)
  const DISH_IMG = {
    "terbiyeli tavuk": "terbiyeli-tavuk", "türlü": "turlu", "lahmacun": "lahmacun",
    "kıymalı ıspanak": "kiymali-ispanak", "taze fasulye": "taze-fasulye",
    "biber dolması": "biber-dolmasi", "fırında biber dolması": "biber-dolmasi",
    "mumbar": "mumbar", "nohut": "nohut", "nohut pilaki": "nohut", "nohut yemeği": "nohut",
    "tavuk sote": "tavuk-sote", "kuru fasulye": "kuru-fasulye", "borani": "borani",
    "körili makarna": "korili-makarna", "bulgur pilavı": "bulgur-pilavi",
    "pilav": "pilav", "pirinç pilavı": "pilav",
    "mercimek çorbası": "mercimek-corbasi", "çorba": "mercimek-corbasi",
    "cacık": "cacik", "salata": "salata", "mevsim salatası": "salata",
    // QR menü: aperatif, tatlı, içecek
    "lebeniye": "lebeniye", "börek": "borek", "kısır": "kisir", "çiğ köfte": "cig-kofte",
    "yaprak sarma": "yaprak-sarma", "sarma": "yaprak-sarma", "patates kızartması": "patates-kizartmasi",
    "serpme kahvaltı": "serpme-kahvalti", "kahvaltı": "serpme-kahvalti", "kahvaltı tabağı": "kahvalti-tabagi", "menemen": "menemen", "sahanda yumurta": "sahanda-yumurta",
    "şıllık": "sillik", "sütlaç": "sutlac", "dilim pasta": "dilim-pasta", "pasta": "dilim-pasta",
    "çay": "cay", "menengiç kahvesi": "menengic-kahvesi", "türk kahvesi": "turk-kahvesi", "mırra": "mirra",
    "zahter çayı": "zahter-cayi", "ayran": "ayran", "limonata": "limonata", "reyhan şerbeti": "reyhan-serbeti",
    "şalgam": "salgam", "su": "su",
    "amerikano": "amerikano", "americano": "amerikano", "latte": "latte", "neskafe": "neskafe", "neskafe çeşitleri": "neskafe", "nescafe": "neskafe", "nescafe çeşitleri": "neskafe",
    "french press": "french-press", "salep": "salep", "sıcak çikolata": "sicak-cikolata", "kış çayı": "kis-cayi",
    "bitki çayı": "bitki-cayi", "nane limon": "bitki-cayi", "ıhlamur": "bitki-cayi", "kekik çayı": "bitki-cayi",
    "sıkma portakal suyu": "portakal-suyu", "portakal suyu": "portakal-suyu", "maden suyu": "maden-suyu", "maden suları": "maden-suyu",
    "gül şerbeti": "gul-serbeti",
  };

  const key = (s) => String(s || "").toLocaleLowerCase("tr").trim();
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // Bir yemeğin görsel yolu: önce panelden yüklenen, sonra kütüphane, yoksa genel görsellerden biri.
  function dishImage(names, data) {
    const up = (data && data.dishImages) || {};
    for (const n of names) { if (up[key(n)]) return up[key(n)]; }
    for (const n of names) { const f = DISH_IMG[key(n)]; if (f) return `assets/yemek/${f}.jpg`; }
    const s = [...(names[0] || "")].reduce((a, c) => a + c.codePointAt(0), 0);
    return `assets/yemek/genel-${(s % 5) + 1}.jpg`;
  }

  // Tek bir ürünün görseli: önce kendi yüklenen görseli, sonra kütüphane; yoksa null (genel görsel kullanılmaz).
  function itemImage(item, data) {
    if (item && item.img) return item.img;
    const k = key(item && item.name), up = (data && data.dishImages) || {};
    if (up[k]) return up[k];
    return DISH_IMG[k] ? `assets/yemek/${DISH_IMG[k]}.jpg` : null;
  }

  // Yolu sayfanın bulunduğu yere göre adrese çevirir (root: "" ya da "../")
  function url(path, root) {
    if (!path) return "";
    if (/^(data:|https?:)/.test(path)) return path;
    return `${root || ""}${path}?v=${ASSET_V}`;
  }

  function normalize(d) {
    const o = Object.assign(clone(DEFAULTS), d || {});
    o.qr = Object.assign(clone(DEFAULTS.qr), (d && d.qr) || {});
    o.dishImages = o.dishImages || {};
    return o;
  }

  function readDraft() { try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); } catch (e) { return null; } }
  function saveDraft(d) { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); return true; } catch (e) { return false; } }
  function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch (e) {} }

  // Veriyi yükler. Bu cihazda yayınlanmamış taslak varsa o gösterilir (yalnızca bu cihazda).
  async function load(root) {
    let remote = null;
    try {
      const r = await fetch(`${root || ""}data/site.json?t=${Date.now()}`, { cache: "no-store" });
      if (r.ok) remote = await r.json();
    } catch (e) {}
    const published = normalize(remote);
    const draft = readDraft();
    if (draft) {
      // Taslak yayınlanmış ve yayındaki veri ona yetişmişse taslağı bırak
      if (draft.publishedAt && published.updatedAt >= draft.publishedAt) clearDraft();
      else { const d = normalize(draft); d.isDraft = true; return d; }
    }
    return published;
  }

  window.Hevra = { REPO, BRANCH, DEFAULTS, DISH_IMG, key, clone, dishImage, itemImage, url, normalize, load, readDraft, saveDraft, clearDraft };
})();
