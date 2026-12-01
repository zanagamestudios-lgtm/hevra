// Hevra ana sayfa. Ürünler, haftalık menü ve görseller data.js üzerinden gelir
// (yayındaki data/site.json; yönetim paneli logoya üç kez tıklayınca açılır).
(async () => {
const DATA = await Hevra.load("");
const PRODUCTS = DATA.products;
const MENU = DATA.menu;
const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

const PHONE = "905557540363";
const wa = (text) => `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;
const dayIndex = (d) => (d.getDay() + 6) % 7; // Pazartesi = 0
const todayIndex = dayIndex(new Date());
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const lower = (s) => s.toLocaleLowerCase("tr");
const bookMsg = (d) => `Merhaba Hevra, ${d.tr} günü menüsünden (${d.dishes.join(", ")}) ... porsiyon ayırtmak istiyorum.`;

// ── Ürünler ve sepet ─────────────────────────────────────────
const shelves = document.getElementById("shelves");
const itemTpl = document.getElementById("itemTpl");
const basketTotal = document.getElementById("basketTotal");
const basketCount = document.getElementById("basketCount");
const basketWa = document.getElementById("basketWa");
const lira = (v) => `${v.toLocaleString("tr-TR")} ₺`;
const cart = new Map(); // satır → adet

const basketList = document.getElementById("basketList");
const basketToggle = document.getElementById("basketToggle");
function openBasket(open) {
  basketList.hidden = !open;
  basketToggle.setAttribute("aria-expanded", String(open));
}
basketToggle.addEventListener("click", () => { if (!basketToggle.disabled) openBasket(basketList.hidden); });

function qtyBtn(label, text, fn) {
  const b = el("button", null, text); b.type = "button"; b.setAttribute("aria-label", label); b.addEventListener("click", fn); return b;
}

function updateBasket() {
  const lines = [...cart.entries()].filter(([, q]) => q > 0);
  if (!lines.length) {
    basketTotal.textContent = "Sepetiniz boş";
    basketCount.textContent = "Ürünlerin yanındaki + ile ekleyin.";
    basketWa.setAttribute("aria-disabled", "true");
    basketWa.href = `https://wa.me/${PHONE}`;
    basketToggle.disabled = true;
    basketList.replaceChildren();
    openBasket(false);
    return;
  }
  const total = lines.reduce((s, [p, q]) => s + p.price * q, 0);
  basketTotal.textContent = `Toplam ${lira(total)}`;
  basketCount.textContent = `${lines.length} çeşit ürün. Düzenlemek için dokunun.`;
  basketToggle.disabled = false;
  basketWa.removeAttribute("aria-disabled");
  basketWa.href = wa(
    "Merhaba Hevra, sipariş vermek istiyorum:\n" +
    lines.map(([p, q]) => `• ${q} × ${p.name}${p.unit ? ` (${p.unit})` : ""}: ${lira(p.price * q)}`).join("\n") +
    `\nToplam: ${lira(total)}`
  );

  // Sepet içeriği: ekle, çıkar, sil, boşalt
  const rows = lines.map(([p, q]) => {
    const row = el("div", "bl");
    const name = el("span", "bl-name"); name.append(el("b", null, p.name)); if (p.unit) name.append(el("small", null, p.unit));
    const qty = el("span", "bl-qty");
    qty.append(qtyBtn(`${p.name} azalt`, "−", () => p.set(q - 1)), el("output", null, String(q)), qtyBtn(`${p.name} ekle`, "+", () => p.set(Math.min(99, q + 1))));
    const del = qtyBtn(`${p.name} sepetten çıkar`, "×", () => p.set(0)); del.className = "bl-del";
    row.append(name, qty, el("span", "bl-sum", lira(p.price * q)), del);
    return row;
  });
  const foot = el("div", "bl-foot");
  const clear = el("button", "bl-clear", "Sepeti boşalt"); clear.type = "button";
  clear.addEventListener("click", () => { lines.forEach(([p]) => p.set(0)); });
  const close = el("button", "bl-close", "Kapat"); close.type = "button";
  close.addEventListener("click", () => openBasket(false));
  foot.append(clear, close);
  basketList.replaceChildren(...rows, foot);
}

PRODUCTS.forEach((g) => {
  const shelf = el("section", "shelf");
  if (g.img) shelf.style.setProperty("--img", `url("${Hevra.url(g.img, "")}")`);
  shelf.append(el("h3", null, g.group));
  const ul = el("ul");
  g.items.forEach(({ name, unit, price }) => {
    price = Number(price) || 0; unit = unit || "";
    const p = { name, unit, price };
    const li = itemTpl.content.firstElementChild.cloneNode(true);
    li.querySelector("b").textContent = name;
    li.querySelector("small").textContent = unit;
    li.querySelector(".it-price").textContent = lira(price);
    const out = li.querySelector("output");
    const set = (q) => {
      cart.set(p, q); out.textContent = q;
      li.classList.toggle("on", q > 0);
      updateBasket();
    };
    p.set = set;
    li.querySelector(".q-plus").setAttribute("aria-label", `${name} ekle`);
    li.querySelector(".q-minus").setAttribute("aria-label", `${name} azalt`);
    li.querySelector(".q-plus").addEventListener("click", () => set(Math.min(99, (cart.get(p) || 0) + 1)));
    li.querySelector(".q-minus").addEventListener("click", () => set(Math.max(0, (cart.get(p) || 0) - 1)));
    ul.append(li);
  });
  shelf.append(ul);
  shelves.append(shelf);
});
updateBasket();

// ── 2 · Haftanın sofrası ─────────────────────────────────────
const week = document.getElementById("week");
const tpl = document.getElementById("rowTpl");
MENU.forEach((d, i) => {
  const li = tpl.content.firstElementChild.cloneNode(true);
  li.querySelector(".wk-day b").textContent = d.tr;
  li.querySelector(".wk-day i").textContent = d.ku;
  if (!d.dishes || !d.dishes.length) return;
  li.querySelector(".wk-main").textContent = d.dishes[0];
  li.querySelector(".wk-sides").textContent = d.dishes.slice(1).map(lower).join(", ");
  const img = Hevra.dishImage(d.dishes, DATA);
  if (img) { li.classList.add("has-img"); li.style.setProperty("--img", `url("${Hevra.url(img, "")}")`); }
  const a = li.querySelector(".wk-book");
  if (i < todayIndex) {
    // Geçmiş gün: ayırtılamaz
    li.classList.add("is-past");
    a.replaceWith(el("span", "wk-past", "Geçti"));
  } else {
    a.href = wa(bookMsg(d));
    a.setAttribute("aria-label", `${d.tr} için porsiyon ayırt`);
    if (i === todayIndex) { li.classList.add("is-today"); a.querySelector("span").textContent = "Bugün için ayırt"; }
  }
  week.appendChild(li);
});

// ── 3 · Sipariş: tek cümle ───────────────────────────────────
const gun = document.getElementById("gun");
const tur = document.getElementById("tur");
const kisi = document.getElementById("kisi");
const plannerWa = document.getElementById("plannerWa");
const sentence = document.querySelector(".sentence p");

const longDate = (d) => `${d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} ${DAYS[dayIndex(d)]}`;
for (let i = 0; i < 8; i++) {
  const d = new Date(); d.setDate(d.getDate() + i);
  const o = el("option", null, i === 0 ? "Bugün" : i === 1 ? "Yarın" : longDate(d));
  o.value = i < 2 ? `${lower(o.textContent)} (${longDate(d)})` : longDate(d);
  gun.appendChild(o);
}
gun.selectedIndex = 1;

// Açılır alanların genişliğini seçili metne göre ayarla
const sizer = el("span", "sizer"); sentence.appendChild(sizer);
function fit(sel) { sizer.textContent = sel.options[sel.selectedIndex].textContent; sel.style.width = `${Math.ceil(sizer.getBoundingClientRect().width) + 6}px`; }
function fitAll() { fit(gun); fit(tur); }

const people = () => Math.min(500, Math.max(1, parseInt(kisi.value, 10) || 1));
function updateOrder() {
  kisi.style.width = `${String(kisi.value || "1").length + 0.4}ch`;
  plannerWa.href = wa(`Merhaba Hevra, ${gun.value} için ${people()} kişilik ${tur.value} istiyorum.`);
}
[gun, tur].forEach((s) => s.addEventListener("change", () => { fit(s); updateOrder(); }));
kisi.addEventListener("input", () => { kisi.value = kisi.value.replace(/\D/g, ""); updateOrder(); });
kisi.addEventListener("blur", () => { kisi.value = people(); updateOrder(); });
document.querySelectorAll(".num button").forEach((b) => b.addEventListener("click", () => {
  const n = people(), up = b.dataset.dir === "1";
  kisi.value = up ? (n < 5 ? 5 : Math.min(500, n + 5)) : (n <= 5 ? 1 : n - 5);
  updateOrder();
}));
document.getElementById("planner").addEventListener("submit", (e) => e.preventDefault());
fitAll(); updateOrder();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
addEventListener("resize", fitAll);

// ── Kadın Matinesi ───────────────────────────────────────────
const priceEl = document.getElementById("price");
const perHead = document.getElementById("perHead");
const matineWa = document.getElementById("matineWa");
const tl = (v) => `${v.toLocaleString("tr-TR")} ₺`;
function updateMatine() {
  const r = document.querySelector('input[name="grup"]:checked');
  const n = Number(r.value), p = Number(r.dataset.price);
  priceEl.textContent = tl(p);
  perHead.textContent = n === 1 ? "tek kişi" : `kişi başı ${tl(Math.round(p / n))}, ${tl(600 * n - p)} avantaj`;
  matineWa.href = wa(`Merhaba Hevra, 5 Aralık Cumartesi Kadın Matinesi için ${n} kişilik yer ayırtmak istiyorum.`);
}
document.querySelectorAll('input[name="grup"]').forEach((r) => r.addEventListener("change", updateMatine));
updateMatine();

// ── Hazır mesajlı WhatsApp bağlantıları ──────────────────────
document.querySelectorAll("[data-wa]").forEach((a) => (a.href = wa(a.dataset.wa)));

// ── Üst menü ─────────────────────────────────────────────────
const topBar = document.querySelector(".top");
addEventListener("scroll", () => topBar.classList.toggle("scrolled", scrollY > 30), { passive: true });
const links = [...document.querySelectorAll(".nav a")];
const io = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (en.isIntersecting) links.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === `#${en.target.id}`));
  });
}, { rootMargin: "-45% 0px -50% 0px" });
document.querySelectorAll("main section[id]").forEach((s) => io.observe(s));

document.getElementById("year").textContent = new Date().getFullYear();

// ── Yönetim paneli: logoya art arda üç tıklama ──────────────
let clicks = 0, clickTimer = null;
document.querySelector(".brand").addEventListener("click", (e) => {
  clicks += 1; clearTimeout(clickTimer);
  clickTimer = setTimeout(() => (clicks = 0), 700);
  if (clicks < 3) return;
  clicks = 0; e.preventDefault();
  if (window.HevraAdmin) return window.HevraAdmin.open("");
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "admin.css?v=3"; document.head.append(css);
  const js = document.createElement("script"); js.src = "admin.js?v=6"; js.onload = () => window.HevraAdmin.open(""); document.body.append(js);
});
if (DATA.isDraft) {
  const chip = el("button", "draft-chip", "Taslak görünümü: yalnızca bu cihazda. Düzenlemek için dokunun.");
  chip.type = "button"; chip.addEventListener("click", () => { clicks = 2; document.querySelector(".brand").click(); });
  document.body.append(chip);
}
})();
