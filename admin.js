// Hevra yönetim paneli. Logoya art arda üç kez tıklanınca açılır.
// Değişiklikler önce bu cihazda taslak olarak saklanır; "Yayınla" ile GitHub deposuna yazılır.
(function () {
  const H = window.Hevra;
  const TOKEN_KEY = "hevra-gh-anahtar";
  let D = null, root = "", box = null, body = null, statusEl = null, tab = "urun", dirty = false, saveTimer = null;

  // ── küçük yardımcılar ──
  function h(tag, props, ...kids) {
    const n = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (k === "class") n.className = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v === true) n.setAttribute(k, "");
      else if (v !== false && v != null) n.setAttribute(k, v);
    });
    kids.flat().forEach((c) => c != null && n.append(c));
    return n;
  }
  const btn = (text, onclick, cls) => h("button", { type: "button", class: `adm-btn ${cls || ""}`, onclick }, text);
  function status(msg, kind) { statusEl.textContent = msg; statusEl.dataset.kind = kind || ""; }

  function changed() {
    dirty = true; delete D.publishedAt;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (H.saveDraft(D)) status("Taslak bu cihaza kaydedildi. Herkesin görmesi için Yayınla.", "ok");
      else status("Taslak kaydedilemedi: görseller çok yer kaplıyor. Yayınlayın ya da bir görseli kaldırın.", "err");
    }, 300);
  }

  function input(value, oninput, props) {
    const i = h("input", Object.assign({ type: "text", class: "adm-in" }, props || {}));
    i.value = value == null ? "" : value;
    i.addEventListener("input", () => { oninput(i.value); changed(); });
    return i;
  }
  function field(label, control) { return h("label", { class: "adm-field" }, h("span", null, label), control); }

  // sırala / sil düğmeleri
  function moveBtns(arr, i, what) {
    const mv = (to) => { const [x] = arr.splice(i, 1); arr.splice(to, 0, x); changed(); render(); };
    return h("span", { class: "adm-move" },
      h("button", { type: "button", "aria-label": `${what} yukarı taşı`, disabled: i === 0, onclick: () => mv(i - 1) }, "↑"),
      h("button", { type: "button", "aria-label": `${what} aşağı taşı`, disabled: i === arr.length - 1, onclick: () => mv(i + 1) }, "↓"),
      h("button", { type: "button", class: "del", "aria-label": `${what} sil`, onclick: () => { arr.splice(i, 1); changed(); render(); } }, "×"));
  }

  // Görsel seç: tarayıcıda küçültüp JPEG'e çevirir
  function readImage(file, maxW) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, maxW / img.naturalWidth);
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        res(c.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => rej(new Error("Görsel okunamadı"));
      img.src = URL.createObjectURL(file);
    });
  }
  function imagePicker(current, maxW, onPick, onClear) {
    const file = h("input", { type: "file", accept: "image/*", hidden: true });
    file.addEventListener("change", async () => {
      if (!file.files[0]) return;
      try { onPick(await readImage(file.files[0], maxW)); changed(); render(); }
      catch (e) { status(e.message, "err"); }
    });
    const thumb = h("span", { class: "adm-thumb" });
    if (current) thumb.style.backgroundImage = `url("${H.url(current, root)}")`;
    return h("span", { class: "adm-img" }, thumb, file,
      btn(current ? "Görseli değiştir" : "Görsel yükle", () => file.click(), "small"),
      onClear ? btn("Yükleneni kaldır", () => { onClear(); changed(); render(); }, "small ghost") : null);
  }

  // ── Ürünler ──
  function tabUrun() {
    const out = [h("p", { class: "adm-help" }, "Raflar ve ürünler. Ad, birim ve fiyatı yazın; sırayı oklarla değiştirin. Rafın görseli ürünlerin arkasında görünür.")];
    D.products.forEach((g, gi) => {
      const rows = g.items.map((it, i) => h("div", { class: "adm-row three" },
        input(it.name, (v) => (it.name = v), { placeholder: "Ürün adı", "aria-label": "Ürün adı" }),
        input(it.unit, (v) => (it.unit = v), { placeholder: "Birim (kg, 350 gr…)", "aria-label": "Birim" }),
        input(it.price, (v) => (it.price = Number(String(v).replace(/[^\d]/g, "")) || 0), { inputmode: "numeric", placeholder: "Fiyat ₺", "aria-label": "Fiyat" }),
        moveBtns(g.items, i, "Ürünü")));
      out.push(h("section", { class: "adm-card" },
        h("div", { class: "adm-card-head" },
          input(g.group, (v) => (g.group = v), { class: "adm-in title", placeholder: "Raf adı", "aria-label": "Raf adı" }),
          moveBtns(D.products, gi, "Rafı")),
        imagePicker(g.img, 1600, (u) => (g.img = u)),
        rows,
        btn("+ Ürün ekle", () => { g.items.push({ name: "", unit: "", price: 0 }); changed(); render(); }, "add")));
    });
    out.push(btn("+ Yeni raf ekle", () => { D.products.push({ group: "Yeni raf", img: "", items: [{ name: "", unit: "", price: 0 }] }); changed(); render(); }, "add big"));
    return out;
  }

  // ── Haftalık menü ──
  function tabMenu() {
    const out = [h("p", { class: "adm-help" }, "Her günün yemekleri. İlk sıradaki ana yemektir. Yemeğin adını yazınca kütüphanedeki görseli kendiliğinden gelir; kendi fotoğrafınızı yüklerseniz o kullanılır.")];
    D.menu.forEach((d) => {
      const rows = d.dishes.map((name, i) => {
        const k = H.key(name), uploaded = D.dishImages[k];
        const inp = input(name, (v) => (d.dishes[i] = v), { placeholder: i === 0 ? "Ana yemek" : "Yanında", "aria-label": `${d.tr} ${i + 1}. yemek` });
        inp.addEventListener("change", render); // ad değişince görseli yenile
        return h("div", { class: "adm-row dish" }, inp,
          imagePicker(name ? H.dishImage([name], D) : "", 1280,
            (u) => { if (H.key(d.dishes[i])) D.dishImages[H.key(d.dishes[i])] = u; },
            uploaded ? () => { delete D.dishImages[k]; } : null),
          moveBtns(d.dishes, i, "Yemeği"));
      });
      out.push(h("section", { class: "adm-card" },
        h("div", { class: "adm-card-head" }, h("h3", null, d.tr), h("small", { lang: "ku" }, d.ku)),
        rows,
        btn("+ Yemek ekle", () => { d.dishes.push(""); changed(); render(); }, "add")));
    });
    return out;
  }

  // ── QR menü ──
  function tabQr() {
    const q = D.qr; q.showProducts = false; q.showWeek = false; // QR menüde kiler ürünleri gösterilmez
    const check = (label, keyName) => {
      const c = h("input", { type: "checkbox" }); c.checked = !!q[keyName];
      c.addEventListener("change", () => { q[keyName] = c.checked; changed(); });
      return h("label", { class: "adm-check" }, c, label);
    };
    const link = `${root}qrmenu/`;
    const out = [
      h("p", { class: "adm-help" }, "QR menü, masadaki karekoddan açılan ayrı sayfadır ve o an oradaki müşteri içindir. Günün menüsü haftalık menüden kendiliğinden gelir. Aşağıda içecek, tatlı gibi bölümleri düzenleyebilirsiniz. Adı kütüphanede olan ürünün görseli kendiliğinden gelir; yüklediğiniz fotoğraf da satırda aynı krem perdeyle görünür."),
      h("p", { class: "adm-help" }, "Sayfa: ", h("a", { href: link, target: "_blank", rel: "noopener" }, "QR menüyü aç")),
      h("section", { class: "adm-card" },
        field("Günün menüsü fiyatı (boş bırakılabilir)", input(q.dayPrice, (v) => (q.dayPrice = v), { placeholder: "Ör. 250 ₺" })),
        field("Sayfanın altına not (boş bırakılabilir)", input(q.note, (v) => (q.note = v), { placeholder: "Ör. Fiyatlara servis dahildir." })),
        null),
    ];
    q.sections.forEach((s, si) => {
      const rows = s.items.map((it, i) => h("div", { class: "adm-row three" },
        input(it.name, (v) => (it.name = v), { placeholder: "Ad", "aria-label": "Ad" }),
        input(it.desc, (v) => (it.desc = v), { placeholder: "Açıklama (isteğe bağlı)", "aria-label": "Açıklama" }),
        input(it.price, (v) => (it.price = v), { placeholder: "Fiyat", "aria-label": "Fiyat" }),
        moveBtns(s.items, i, "Satırı"),
        imagePicker(H.itemImage(it, D) || "", 1280, (u) => (it.img = u), it.img ? () => { delete it.img; } : null)));
      out.push(h("section", { class: "adm-card" },
        h("div", { class: "adm-card-head" },
          input(s.title, (v) => (s.title = v), { class: "adm-in title", placeholder: "Bölüm adı", "aria-label": "Bölüm adı" }),
          moveBtns(q.sections, si, "Bölümü")),
        rows,
        btn("+ Satır ekle", () => { s.items.push({ name: "", desc: "", price: "" }); changed(); render(); }, "add")));
    });
    out.push(btn("+ Yeni bölüm ekle (içecek, tatlı…)", () => { q.sections.push({ title: "Yeni bölüm", items: [{ name: "", desc: "", price: "" }] }); changed(); render(); }, "add big"));
    return out;
  }

  // ── Yayınla ──
  // Anahtar varsayılan olarak yalnızca bu sekmede tutulur; "hatırla" işaretlenirse cihazda saklanır.
  function getToken() { try { return (sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || "").trim(); } catch (e) { return ""; } }
  function setToken(v, remember) {
    try {
      sessionStorage.setItem(TOKEN_KEY, v);
      if (remember && v) localStorage.setItem(TOKEN_KEY, v); else localStorage.removeItem(TOKEN_KEY);
    } catch (e) {}
  }
  const b64 = (str) => btoa(unescape(encodeURIComponent(str)));
  const slug = (s) => H.key(s).replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "gorsel";
  const fp = (dataUrl) => `${dataUrl.length}:${dataUrl.slice(-48)}`;

  async function gh(path, token, opts) {
    const r = await fetch(`https://api.github.com/repos/${H.REPO}/contents/${path}`, Object.assign({
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    }, opts || {}));
    if (r.status === 401 || r.status === 403) throw new Error("Anahtar kabul edilmedi. Anahtarı ve depo yazma iznini kontrol edin.");
    return r;
  }
  async function put(path, token, contentB64, message) {
    let sha;
    const cur = await gh(`${path}?ref=${H.BRANCH}`, token);
    if (cur.ok) sha = (await cur.json()).sha;
    const r = await gh(path, token, { method: "PUT", body: JSON.stringify({ message, content: contentB64, branch: H.BRANCH, sha }) });
    if (!r.ok) throw new Error(`Yazılamadı: ${path} (${r.status})`);
  }

  async function publish(log) {
    const token = getToken();
    if (!token) throw new Error("Önce GitHub anahtarını girin.");
    D.uploaded = D.uploaded || {};
    const P = H.clone(D);
    const stamp = Date.now();
    let n = 0;
    const upload = async (dataUrl, name) => {
      const k = fp(dataUrl);
      if (!D.uploaded[k]) {
        const path = `assets/yukleme/${slug(name)}-${stamp.toString(36)}${n++}.jpg`;
        log(`Görsel yükleniyor: ${name}`);
        await put(path, token, dataUrl.split(",")[1], `Panel: görsel (${name})`);
        D.uploaded[k] = path;
      }
      return D.uploaded[k];
    };
    for (const g of P.products) if (/^data:/.test(g.img || "")) g.img = await upload(g.img, g.group);
    for (const k of Object.keys(P.dishImages)) if (/^data:/.test(P.dishImages[k])) P.dishImages[k] = await upload(P.dishImages[k], k);
    for (const s of P.qr.sections) for (const it of s.items) if (/^data:/.test(it.img || "")) it.img = await upload(it.img, it.name || s.title);
    P.updatedAt = stamp;
    delete P.isDraft; delete P.publishedAt; delete P.uploaded;
    log("Liste kaydediliyor…");
    await put("data/site.json", token, b64(JSON.stringify(P, null, 1)), "Panel: ürün ve menü güncellemesi");
    D.publishedAt = stamp; dirty = false;
    H.saveDraft(D);
  }

  function tabYayin() {
    const logEl = h("p", { class: "adm-log", role: "status" });
    const log = (m, kind) => { logEl.textContent = m; logEl.dataset.kind = kind || ""; };
    const tok = h("input", { type: "password", class: "adm-in", placeholder: "github_pat_…", autocomplete: "off", "aria-label": "GitHub anahtarı" });
    tok.value = getToken();
    const keep = h("input", { type: "checkbox" }); keep.checked = !!localStorage.getItem(TOKEN_KEY);
    const store = () => setToken(tok.value.trim(), keep.checked);
    tok.addEventListener("input", store); keep.addEventListener("change", store);
    const pub = btn("Yayınla", async () => {
      pub.disabled = true;
      try { await publish(log); log("Yayınlandı. Değişiklikler bir iki dakika içinde herkese görünür.", "ok"); status("Yayınlandı.", "ok"); }
      catch (e) { log(e.message, "err"); }
      pub.disabled = false;
    }, "primary big");
    return [
      h("p", { class: "adm-help" }, "Yaptığınız değişiklikler şu an yalnızca bu cihazda görünüyor. Yayınla'ya basınca site deposuna yazılır ve herkes görür."),
      h("section", { class: "adm-card" },
        field("GitHub anahtarı", tok),
        h("label", { class: "adm-check" }, keep, "Bu cihazda hatırla (yalnızca kendi telefonunuzda işaretleyin)"),
        h("p", { class: "adm-help small" }, `Anahtar, ${H.REPO} deposuna yazma izni olan bir "fine-grained token" olmalı. İşaretlemezseniz anahtar sekme kapanınca silinir.`),
        pub, logEl),
      h("section", { class: "adm-card" },
        h("h3", null, "Taslak"),
        btn("Kaydet ve sitede önizle", () => { H.saveDraft(D); location.reload(); }),
        btn("Taslağı sil, yayındakine dön", () => { if (confirm("Bu cihazdaki yayınlanmamış değişiklikler silinsin mi?")) { H.clearDraft(); location.reload(); } }, "ghost")),
    ];
  }

  // ── çerçeve ──
  const TABS = [["urun", "Ürünler", tabUrun], ["menu", "Haftalık menü", tabMenu], ["qr", "QR menü", tabQr], ["yayin", "Yayınla", tabYayin]];
  function render() {
    const top = body.scrollTop;
    box.querySelectorAll(".adm-tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
    body.replaceChildren(...TABS.find((t) => t[0] === tab)[2]());
    body.scrollTop = top;
  }
  function close() {
    document.documentElement.style.overflow = "";
    box.remove(); box = null;
    if (dirty) { H.saveDraft(D); location.reload(); }
  }

  // Panel şifresi: düz metin yerine SHA-256 özeti tutulur. Asıl koruma yayınlama anahtarıdır.
  const PASS_HASH = "caf8a006a0a67ad7c622e5a656cd4ee7e244b0e8275e85b16fa246511db84e1e";
  const PASS_OK = "hevra-panel-acik";
  async function sha256(s) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  function askPassword() {
    return new Promise((resolve) => {
      const inp = h("input", { type: "password", class: "adm-in", autocomplete: "current-password", "aria-label": "Panel şifresi", placeholder: "Şifre" });
      const msg = h("p", { class: "adm-log", role: "alert" });
      const done = (ok) => { document.documentElement.style.overflow = ""; gate.remove(); resolve(ok); };
      const form = h("form", { class: "adm-gate-box" },
        h("h3", null, "Hevra yönetim"),
        field("Şifre", inp), msg,
        h("div", { class: "adm-gate-btns" }, h("button", { type: "submit", class: "adm-btn primary" }, "Giriş"), btn("Vazgeç", () => done(false), "ghost")));
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if ((await sha256(inp.value)) === PASS_HASH) { try { sessionStorage.setItem(PASS_OK, "1"); } catch (err) {} done(true); }
        else { msg.dataset.kind = "err"; msg.textContent = "Şifre yanlış."; inp.select(); }
      });
      const gate = h("div", { class: "adm adm-gate", role: "dialog", "aria-modal": "true", "aria-label": "Yönetim girişi" }, form);
      document.body.append(gate);
      document.documentElement.style.overflow = "hidden";
      inp.focus();
    });
  }

  let opening = false;
  async function open(r) {
    if (box || opening) return;
    let ok = false; try { ok = sessionStorage.getItem(PASS_OK) === "1"; } catch (e) {}
    if (!ok) { opening = true; ok = await askPassword(); opening = false; if (!ok) return; }
    root = r || "";
    D = await H.load(root); delete D.isDraft;
    statusEl = h("span", { class: "adm-status", role: "status" });
    body = h("div", { class: "adm-body" });
    box = h("div", { class: "adm", role: "dialog", "aria-modal": "true", "aria-label": "Hevra yönetim paneli" },
      h("header", { class: "adm-top" }, h("b", null, "Hevra yönetim"), statusEl, btn("Kapat", close, "ghost")),
      h("nav", { class: "adm-tabs", "aria-label": "Bölümler" },
        TABS.map(([id, label]) => h("button", { type: "button", "data-tab": id, onclick: () => { tab = id; body.scrollTop = 0; render(); } }, label))),
      body);
    document.body.append(box);
    document.documentElement.style.overflow = "hidden";
    status(H.readDraft() ? "Bu cihazda yayınlanmamış taslak var." : "Yayındaki liste açıldı.");
    render();
  }

  window.HevraAdmin = { open };
})();
