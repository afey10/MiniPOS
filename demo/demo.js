/* MiniKart POS — interactive browser demo.
   A faithful, self-contained recreation of the real MiniKart app's core screens
   (Dashboard, POS, Orders + void approval, Inventory, Reports), using sample
   café data kept in the visitor's own browser (localStorage). No server, no
   login, no build step. Cart maths mirrors the app's lib/pos/cart-math.ts. */
(function () {
  "use strict";

  /* =========================================================================
     Helpers
     ========================================================================= */
  const ICONS = window.MK_ICONS || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  function icon(name, cls) {
    return '<svg class="ico ' + (cls || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || "") + "</svg>";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const mvr = (n) => "MVR " + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const shortNum = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "") + "k" : String(Math.round(n)));
  const pad = (n, l) => String(n).padStart(l, "0");
  const DAY = 86400000;

  function startOfDay(offsetDays, from) {
    const d = from ? new Date(from) : new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (offsetDays || 0));
    return d.getTime();
  }
  const dayKey = (ts) => { const d = new Date(ts); return d.getFullYear() + "-" + pad(d.getMonth() + 1, 2) + "-" + pad(d.getDate(), 2); };
  const fmtDate = (ts) => new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(ts);
  const fmtTime = (ts) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(ts);
  const fmtDay = (ts) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric" }).format(ts);
  const typeLabel = (t) => ({ takeaway: "Takeaway", pickup: "Pickup", dine_in: "Dine-in" }[t] || t);
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  /* =========================================================================
     Static catalogue (sample café)
     ========================================================================= */
  const CATEGORIES = [
    { id: "coffee", name: "Coffee", icon: "coffee", tint: "rgba(180,120,70,.16)", ink: "#b7793f" },
    { id: "cold", name: "Cold drinks", icon: "cup-soda", tint: "rgba(14,165,233,.14)", ink: "#0ea5e9" },
    { id: "bakery", name: "Bakery", icon: "croissant", tint: "rgba(245,158,11,.16)", ink: "#d97706" },
    { id: "sandwiches", name: "Sandwiches", icon: "sandwich", tint: "rgba(34,197,94,.14)", ink: "#16a34a" },
    { id: "desserts", name: "Desserts", icon: "cake-slice", tint: "rgba(236,72,153,.14)", ink: "#db2777" },
  ];
  // [id, name, category, price, cost, trackStock, startStock, minStock, popularity, icon?, barcode?]
  const PRODUCT_ROWS = [
    ["espresso", "Espresso", "coffee", 25, 6, false, 0, 0, 5],
    ["americano", "Americano", "coffee", 30, 7, false, 0, 0, 8],
    ["cappuccino", "Cappuccino", "coffee", 38, 10, false, 0, 0, 10],
    ["latte", "Café latte", "coffee", 40, 11, false, 0, 0, 10],
    ["spanish", "Spanish latte", "coffee", 45, 13, false, 0, 0, 9],
    ["mocha", "Mocha", "coffee", 45, 13, false, 0, 0, 5],
    ["iced-latte", "Iced latte", "cold", 45, 12, false, 0, 0, 9],
    ["iced-americano", "Iced americano", "cold", 35, 8, false, 0, 0, 6],
    ["lime", "Fresh lime juice", "cold", 30, 7, false, 0, 0, 6, "citrus"],
    ["mango", "Mango smoothie", "cold", 50, 16, false, 0, 0, 4],
    ["water", "Bottled water 500ml", "cold", 10, 4, true, 46, 12, 6, "glass-water", "4791234500012"],
    ["soda", "Soft drink can", "cold", 15, 8, true, 31, 12, 5, "cup-soda", "4791234500029"],
    ["croissant", "Butter croissant", "bakery", 28, 11, true, 14, 6, 7],
    ["choc-croissant", "Chocolate croissant", "bakery", 32, 13, true, 11, 6, 6],
    ["muffin", "Blueberry muffin", "bakery", 30, 12, true, 5, 6, 4],
    ["cinnamon", "Cinnamon roll", "bakery", 35, 14, true, 9, 5, 4],
    ["club", "Chicken club sandwich", "sandwiches", 65, 30, true, 12, 4, 6],
    ["tuna", "Tuna melt", "sandwiches", 60, 27, true, 0, 4, 4],
    ["bagel", "Egg & cheese bagel", "sandwiches", 48, 20, true, 8, 4, 5],
    ["brownie", "Chocolate brownie", "desserts", 30, 11, true, 18, 6, 5, "cookie"],
    ["cheesecake", "Cheesecake slice", "desserts", 55, 24, true, 3, 5, 4],
    ["cookie", "Choc-chip cookie", "desserts", 18, 6, true, 26, 10, 5, "cookie"],
  ];
  const PAYMENT_METHODS = [
    { id: "cash", name: "Cash", icon: "banknote", weight: 42 },
    { id: "card", name: "Card", icon: "credit-card", weight: 30 },
    { id: "bank", name: "Bank transfer", icon: "landmark", weight: 22 },
    { id: "mobile", name: "Mobile wallet", icon: "smartphone", weight: 6 },
  ];
  const STAFF = {
    ibrahim: { name: "Ibrahim Naseem", role: "manager" },
    aisha: { name: "Aisha Rasheed", role: "cashier" },
    mariyam: { name: "Mariyam Shifa", role: "cashier" },
  };
  // Discount caps per role, like the app's discount_limits table.
  const DISCOUNT_CAP = { cashier: 10, manager: 50 };
  const BUSINESS = { name: "MiniKart Demo Café", address: "Demo Street, Malé, Maldives", phone: "+960 000 0000", footer: "Thank you! This is a demo receipt — no real sale was made." };
  const TOTAL_CUSTOMERS = 148;

  /* =========================================================================
     State (persisted per browser; regenerated daily so "today" is always live)
     ========================================================================= */
  const KEY = "mk-demo-v1";
  let S = null;

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function weighted(r, items, w) {
    const total = items.reduce((s, it) => s + w(it), 0);
    let x = r() * total;
    for (const it of items) { x -= w(it); if (x <= 0) return it; }
    return items[items.length - 1];
  }

  function seed() {
    const today = startOfDay(0);
    const r = rng(Math.floor(today / DAY));
    const products = PRODUCT_ROWS.map((p) => ({
      id: p[0], name: p[1], cat: p[2], price: p[3], cost: p[4], track: p[5], stock: p[6], min: p[7],
      pop: p[8], icon: p[9] || CATEGORIES.find((c) => c.id === p[2]).icon, barcode: p[10] || "",
      sku: "SKU-" + pad(PRODUCT_ROWS.indexOf(p) + 101, 4),
    }));
    const byId = Object.fromEntries(products.map((p) => [p.id, p]));
    const orders = [];
    const expenses = [];
    const moves = [];
    let seq = 1000;
    const now = Date.now();

    function makeOrder(ts, isToday) {
      const n = weighted(r, [1, 2, 3, 4], (k) => [34, 38, 20, 8][k - 1]);
      const lines = [];
      for (let i = 0; i < n; i++) {
        let p = weighted(r, products, (x) => x.pop);
        // Today's history must respect today's stock (seeded out-of-stock stays out).
        if (isToday && p.track && p.stock <= 0) p = byId.latte;
        const existing = lines.find((l) => l.pid === p.id);
        if (existing) existing.qty++;
        else lines.push({ pid: p.id, qty: r() < 0.82 ? 1 : 2 });
      }
      const odisc = r() < 0.07 ? { type: "percentage", value: 10 } : { type: null, value: 0 };
      const cart = lines.map((l) => ({ productId: l.pid, productName: byId[l.pid].name, unitPrice: byId[l.pid].price, quantity: l.qty, notes: "", discountType: null, discountValue: 0 }));
      const t = computeTotals(cart, odisc);
      const hour = new Date(ts).getHours();
      const cashier = r() < 0.12 ? "ibrahim" : hour < 14 ? "aisha" : "mariyam";
      const method = weighted(r, PAYMENT_METHODS, (m) => m.weight).id;
      let received = null, change = 0;
      if (method === "cash") {
        const notes = [t.total, Math.ceil(t.total / 50) * 50, Math.ceil(t.total / 100) * 100, 500];
        received = notes[Math.floor(r() * notes.length)];
        if (received < t.total) received = Math.ceil(t.total / 100) * 100;
        change = round2(received - t.total);
      }
      seq++;
      return {
        id: "o" + seq, no: "MK-" + pad(seq, 6), ts, type: r() < 0.76 ? "takeaway" : "pickup", cashier,
        lines: t.lines, subtotal: t.subtotal, discount: t.discountAmount, orderDiscount: odisc, tax: t.taxAmount, total: t.total,
        pay: { method, received, change, ref: method === "card" || method === "bank" ? "TXN" + Math.floor(100000 + r() * 899999) : "" },
        notes: "", voided: false, voidReason: "", voidedBy: null,
      };
    }

    for (let d = 29; d >= 0; d--) {
      const day = startOfDay(d);
      const dow = new Date(day).getDay();
      let count = 26 + (dow === 5 || dow === 6 ? 9 : 0) + Math.floor(r() * 12) - 6;
      let from = day + 7.5 * 3600000, to = day + 21.5 * 3600000;
      if (d === 0) {
        // Today: spread a proportional share of orders over the day so far.
        to = Math.min(to, now - 4 * 60000);
        if (to - from < 2 * 3600000) from = Math.max(day, to - 2 * 3600000);
        const frac = Math.max(0.25, Math.min(1, (to - from) / (14 * 3600000)));
        count = Math.max(6, Math.round(count * frac));
      }
      const stamps = [];
      for (let i = 0; i < count; i++) {
        // Two soft peaks (breakfast + late afternoon) by blending two uniforms.
        const u = r() < 0.5 ? (r() + r()) / 2 * 0.55 : 0.4 + (r() + r()) / 2 * 0.6;
        stamps.push(Math.floor(from + u * (to - from)));
      }
      stamps.sort((a, b) => a - b).forEach((ts) => orders.push(makeOrder(ts, d === 0)));
      const ex = [["Ingredients", 180, 420], ["Supplies", 40, 160], ["Utilities", 80, 220]];
      ex.forEach(([cat, lo, hi]) => { if (d === 0 || r() < 0.7) expenses.push({ ts: day + 10 * 3600000, cat, amount: round2(lo + r() * (hi - lo)) }); });
    }
    // A few historical voids, for realism.
    orders.slice(0, -40).forEach((o) => { if (r() < 0.012) { o.voided = true; o.voidReason = "Entered twice by mistake"; o.voidedBy = "ibrahim"; } });

    // Stock movements: recent purchases/adjustments + today's sales for tracked items.
    const tracked = products.filter((p) => p.track);
    [3, 2, 1].forEach((d, i) => {
      tracked.filter((_, k) => (k + i) % 3 === 0).forEach((p) => moves.push({ ts: startOfDay(d) + 9 * 3600000, pid: p.id, type: "purchase", change: 12 + Math.floor(r() * 12), reason: "Purchase PO-00" + (41 + i) + " received", by: "ibrahim" }));
    });
    moves.push({ ts: startOfDay(1) + 16 * 3600000, pid: "cheesecake", type: "damaged", change: -2, reason: "Dropped during delivery", by: "ibrahim" });
    moves.push({ ts: startOfDay(1) + 20 * 3600000, pid: "tuna", type: "wasted", change: -3, reason: "Past display time", by: "mariyam" });
    orders.filter((o) => o.ts >= today).forEach((o) => o.lines.forEach((l) => { if (byId[l.productId].track) moves.push({ ts: o.ts, pid: l.productId, type: "sale", change: -l.quantity, reason: o.no, by: o.cashier }); }));
    moves.sort((a, b) => a.ts - b.ts);
    // Work backwards from the target stock levels so every "resulting stock" is consistent.
    const running = {};
    tracked.forEach((p) => {
      const mine = moves.filter((m) => m.pid === p.id);
      let start = p.stock - mine.reduce((s, m) => s + m.change, 0);
      // Too many deliveries for the target level? Trim them so opening stock is never negative.
      mine.filter((m) => m.type === "purchase").forEach((m) => {
        if (start >= 2) return;
        const cut = Math.min(m.change, 2 - start);
        m.change -= cut; start += cut;
      });
      for (let i = moves.length - 1; i >= 0; i--) if (moves[i].change === 0) moves.splice(i, 1);
      running[p.id] = start;
    });
    moves.forEach((m) => { running[m.pid] += m.change; m.result = running[m.pid]; });

    // One pending void request from a cashier, so the approval flow is visible straight away.
    const todays = orders.filter((o) => o.ts >= today && o.cashier !== "ibrahim");
    const target = todays[Math.max(0, todays.length - 3)];
    const voidRequests = target ? [{ id: "vr1", orderId: target.id, reason: "Customer was charged twice — second payment refunded at the counter", by: STAFF[target.cashier] ? target.cashier : "mariyam", ts: target.ts + 6 * 60000, status: "pending" }] : [];

    const held = [{
      id: "h1", ts: now - 9 * 60000, type: "pickup", notes: "Collecting at 5:30 PM — Hassan",
      orderDiscount: { type: null, value: 0 },
      cart: [
        { lineId: uid(), productId: "cappuccino", productName: "Cappuccino", unitPrice: 38, quantity: 2, notes: "", discountType: null, discountValue: 0 },
        { lineId: uid(), productId: "cinnamon", productName: "Cinnamon roll", unitPrice: 35, quantity: 1, notes: "Warm it up", discountType: null, discountValue: 0 },
      ],
    }];

    return {
      v: 1, seededDay: dayKey(today), seq, products, orders, expenses, moves, voidRequests, held,
      role: (S && S.role) || "manager",
      pos: { cart: [], type: "takeaway", notes: "", odisc: { type: null, value: 0 } },
      guide: { done: {}, collapsed: false },
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && s.v === 1 && s.seededDay === dayKey(Date.now())) return s;
      }
    } catch (e) { /* storage blocked: fall through to fresh data */ }
    return seed();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* in-memory only */ } }

  const product = (id) => S.products.find((p) => p.id === id);
  const category = (id) => CATEGORIES.find((c) => c.id === id);
  const me = () => (S.role === "manager" ? "ibrahim" : "aisha");
  const isManager = () => S.role === "manager";
  const pendingFor = (orderId) => S.voidRequests.find((v) => v.orderId === orderId && v.status === "pending");

  /* =========================================================================
     Cart maths — same rules as the app (lib/pos/cart-math.ts).
     Tax is disabled in this demo's settings, so taxAmount is always 0.
     ========================================================================= */
  function itemDiscount(item) {
    const sub = round2(item.unitPrice * item.quantity);
    if (!item.discountType || !item.discountValue) return 0;
    const raw = item.discountType === "percentage" ? (sub * item.discountValue) / 100 : item.discountValue;
    return round2(Math.min(Math.max(raw, 0), sub));
  }
  function computeTotals(cart, odisc) {
    const subtotal = round2(cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0));
    const itemDiscountTotal = round2(cart.reduce((s, i) => s + itemDiscount(i), 0));
    const base = round2(Math.max(subtotal - itemDiscountTotal, 0));
    let orderDiscountAmount = 0;
    if (odisc && odisc.type && odisc.value) {
      const raw = odisc.type === "percentage" ? (base * odisc.value) / 100 : odisc.value;
      orderDiscountAmount = round2(Math.min(Math.max(raw, 0), base));
    }
    let allocated = 0;
    const lines = cart.map((item, idx) => {
      const lineSub = round2(item.unitPrice * item.quantity);
      const idisc = itemDiscount(item);
      const after = round2(lineSub - idisc);
      const share = base > 0 ? after / base : 0;
      const lod = idx === cart.length - 1 ? round2(orderDiscountAmount - allocated) : round2(orderDiscountAmount * share);
      allocated = round2(allocated + lod);
      return { productId: item.productId, productName: item.productName, unitPrice: item.unitPrice, quantity: item.quantity, itemDiscountAmount: round2(idisc + lod), lineTotal: round2(Math.max(after - lod, 0)), notes: item.notes || "" };
    });
    const total = round2(Math.max(base - orderDiscountAmount, 0));
    return { lines, subtotal, itemDiscountTotal, orderDiscountAmount, discountAmount: round2(itemDiscountTotal + orderDiscountAmount), taxAmount: 0, total };
  }

  /* =========================================================================
     Toasts & modal
     ========================================================================= */
  function toast(msg, kind) {
    kind = kind || "success";
    const el = document.createElement("div");
    el.className = "toast " + kind;
    el.innerHTML = icon(kind === "error" ? "circle-x" : kind === "info" ? "info" : "circle-check") + "<span>" + esc(msg) + "</span>";
    $("#toasts").appendChild(el);
    setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 220); }, 3200);
  }

  const modal = () => $("#modal");
  let modalCleanup = null;
  // Runs the closed dialog's onClose exactly once, synchronously. (The native
  // "close" event fires asynchronously — relying on it alone meant a dialog
  // opened right after another, e.g. payment → receipt, got wiped.)
  function finishClose() { const c = modalCleanup; modalCleanup = null; if (c) c(); }
  function openModal(title, body, opts) {
    opts = opts || {};
    const m = modal();
    if (m.open) m.close();
    finishClose();
    m.style.width = opts.wide ? "min(640px, calc(100vw - 32px))" : "";
    m.innerHTML =
      '<button type="button" class="btn btn-ghost btn-icon x" data-close aria-label="Close">' + icon("x") + "</button>" +
      (title ? "<h2>" + title + "</h2>" : "") + body;
    m.showModal();
    modalCleanup = opts.onClose || null;
    const f = opts.focus ? $(opts.focus, m) : null;
    if (f) { f.focus(); if (f.select) f.select(); }
    return m;
  }
  function closeModal() { const m = modal(); if (m.open) m.close(); finishClose(); }
  function initModal() {
    const m = modal();
    m.addEventListener("click", (e) => {
      if (e.target === m) closeModal(); // backdrop click
      if (e.target.closest("[data-close]")) closeModal();
    });
    // Esc / native close. Ignore it if another dialog has opened since.
    m.addEventListener("close", () => { if (m.open) return; finishClose(); m.innerHTML = ""; });
  }

  function confirmDialog(title, text, okLabel, danger) {
    return new Promise((resolve) => {
      let ok = false;
      const m = openModal(esc(title), '<p class="muted" style="margin:0">' + esc(text) + '</p><div class="foot"><button class="btn btn-outline" data-close>Cancel</button><button class="btn ' + (danger ? "btn-destructive" : "") + '" data-ok>' + esc(okLabel) + "</button></div>", { onClose: () => resolve(ok), focus: "[data-ok]" });
      $("[data-ok]", m).addEventListener("click", () => { ok = true; closeModal(); });
    });
  }

  /* =========================================================================
     Charts — single-series bars (hand-built SVG, hover tooltip, no library)
     ========================================================================= */
  function niceMax(v) {
    if (v <= 0) return 1;
    const e = Math.pow(10, Math.floor(Math.log10(v)));
    const f = v / e;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e;
  }
  const chartData = new Map();
  function chartSlot(id, data, fmt, summary) {
    chartData.set(id, { data, fmt });
    return '<div class="chart" data-chart="' + id + '" role="img" aria-label="' + esc(summary) + '"></div>';
  }
  function drawCharts() {
    $$(".chart[data-chart]").forEach((el) => {
      const spec = chartData.get(el.dataset.chart);
      if (!spec) return;
      const { data, fmt } = spec;
      const W = Math.max(el.clientWidth, 240), H = el.clientHeight || 240;
      const L = 48, B = 26, T = 22, R = 4;
      const max = niceMax(Math.max(...data.map((d) => d.value)));
      const band = (W - L - R) / data.length;
      const bw = Math.min(44, band * 0.62);
      const y = (v) => T + (H - T - B) * (1 - v / max);
      let svg = '<svg width="' + W + '" height="' + H + '" aria-hidden="true">';
      for (let i = 0; i <= 4; i++) {
        const v = (max / 4) * i, yy = y(v);
        svg += '<line class="gridline" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '"/>';
        svg += '<text class="axis" x="' + (L - 8) + '" y="' + (yy + 4) + '" text-anchor="end">' + shortNum(v) + "</text>";
      }
      data.forEach((d, i) => {
        const x = L + band * i + (band - bw) / 2;
        const top = y(d.value), h = H - B - top;
        const r = Math.min(4, h);
        if (h > 0) svg += '<path class="bar" data-i="' + i + '" d="M' + x + "," + (top + h) + " L" + x + "," + (top + r) + " Q" + x + "," + top + " " + (x + r) + "," + top + " L" + (x + bw - r) + "," + top + " Q" + (x + bw) + "," + top + " " + (x + bw) + "," + (top + r) + " L" + (x + bw) + "," + (top + h) + ' Z"/>';
        svg += '<text class="axis" x="' + (L + band * i + band / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(d.label) + "</text>";
        if (i === data.length - 1 && d.value > 0) svg += '<text class="axis" x="' + (x + bw / 2) + '" y="' + (top - 6) + '" text-anchor="middle" style="font-weight:600;fill:hsl(var(--foreground))">' + esc(fmt(d.value, true)) + "</text>";
        svg += '<rect class="hit" data-i="' + i + '" x="' + (L + band * i) + '" y="' + T + '" width="' + band + '" height="' + (H - T - B) + '"/>';
      });
      svg += "</svg>";
      el.innerHTML = svg + '<div class="tooltip"></div>';
      const tip = $(".tooltip", el);
      el.onpointermove = (e) => {
        const i = e.target.dataset && e.target.dataset.i;
        if (i == null) { el.classList.remove("hovering"); tip.classList.remove("on"); return; }
        const d = data[+i];
        el.classList.add("hovering");
        $$(".bar", el).forEach((b) => b.classList.toggle("on", b.dataset.i === i));
        tip.innerHTML = esc(d.full || d.label) + "<b>" + esc(fmt(d.value)) + "</b>";
        tip.style.left = (L + band * +i + band / 2) + "px";
        tip.style.top = Math.max(y(d.value), T + 30) + "px";
        tip.classList.add("on");
      };
      el.onpointerleave = () => { el.classList.remove("hovering"); tip.classList.remove("on"); };
    });
  }
  function hbars(rows, fmt) {
    if (!rows.length) return '<div class="empty">No sales in this period</div>';
    const max = Math.max(...rows.map((r) => r.value)) || 1;
    const total = rows.reduce((s, r) => s + r.value, 0) || 1;
    return '<div class="hbars">' + rows.map((r) =>
      '<div class="hbar-row"><span>' + esc(r.name) + '</span><div class="hbar-track"><div class="hbar-fill" style="transform:scaleX(' + (r.value / max).toFixed(4) + ')"></div></div><span class="val">' + esc(fmt(r.value)) + '<span class="pct">' + Math.round((r.value / total) * 100) + "%</span></span></div>"
    ).join("") + "</div>";
  }

  /* =========================================================================
     Shell: navigation, role, theme, clock
     ========================================================================= */
  const NAV = [
    { id: "dashboard", label: "Dashboard", icon: "layout-dashboard", roles: ["manager", "cashier"], demo: true, mobile: true },
    { id: "pos", label: "POS", icon: "shopping-cart", roles: ["manager", "cashier"], demo: true, mobile: true },
    { id: "orders", label: "Orders", icon: "receipt", roles: ["manager", "cashier"], demo: true, mobile: true },
    { id: "products", label: "Products", icon: "package", roles: ["manager"] },
    { id: "categories", label: "Categories", icon: "tags", roles: ["manager"] },
    { id: "inventory", label: "Inventory", icon: "boxes", roles: ["manager"], demo: true, mobile: true },
    { id: "purchases", label: "Purchases", icon: "truck", roles: ["manager"] },
    { id: "expenses", label: "Expenses", icon: "wallet", roles: ["manager"] },
    { id: "customers", label: "Customers", icon: "users", roles: ["manager", "cashier"] },
    { id: "kitchen", label: "Kitchen", icon: "chef-hat", roles: ["manager", "cashier"] },
    { id: "reports", label: "Reports", icon: "chart-column", roles: ["manager"], demo: true },
    { id: "staff", label: "Staff", icon: "user-cog", roles: ["manager"] },
    { id: "settings", label: "Settings", icon: "settings", roles: ["manager"] },
  ];
  const LOCKED_COPY = {
    products: "Add products with photos, SKUs, barcodes, cost and selling prices.",
    categories: "Organise your menu or catalogue into categories and quick-add groups.",
    purchases: "Record supplier purchase orders — received stock updates inventory automatically.",
    expenses: "Log rent, utilities and small purchases so reports show real profit.",
    customers: "Keep customer details and see each customer's order history.",
    kitchen: "A live preparation screen: New → Preparing → Ready → Completed.",
    staff: "Give each staff member their own login and see performance per cashier.",
    settings: "Business details, receipt layout, tax, payment methods and discount limits per role.",
    register: "Open the register with a cash float, record cash in/out, and close with an expected-vs-actual count.",
  };

  function route() {
    const h = (location.hash || "").replace(/^#\/?/, "");
    const [name, arg] = h.split("/");
    return { name: name || "dashboard", arg: arg || null };
  }
  function go(path) { location.hash = "#/" + path; }

  function renderShell() {
    const r = route().name;
    const items = NAV.filter((n) => n.roles.includes(S.role));
    const link = (n) => '<a class="nav-item' + (r === n.id ? " active" : "") + '" href="#/' + n.id + '"' + (r === n.id ? ' aria-current="page"' : "") + ">" + icon(n.icon) + esc(n.label) + (n.demo ? "" : '<span class="lock" title="Not included in the demo">' + icon("lock", "ico-xs") + "</span>") + "</a>";
    // Same items as the app's nav-config; screens that are live in this demo come first.
    $("#side-nav").innerHTML = items.filter((n) => n.demo).map(link).join("") +
      '<p class="nav-group">In the full version</p>' + items.filter((n) => !n.demo).map(link).join("");
    const prim = items.filter((n) => n.mobile);
    $("#mobile-nav").innerHTML = prim.map((n) =>
      '<a href="#/' + n.id + '" class="' + (r === n.id ? "active" : "") + '">' + icon(n.icon) + esc(n.label) + "</a>"
    ).join("") + '<button type="button" data-action="more">' + icon("ellipsis") + "More</button>";
    const u = STAFF[me()];
    $("#user-chip").innerHTML = '<span class="avatar">' + esc(u.name[0]) + '</span><span class="hide-sm">' + esc(u.name) + "</span>";
    $("#role-badge").textContent = isManager() ? "Manager" : "Cashier";
    $$(".role-switch button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.role === S.role)));
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    $("#theme-btn").innerHTML = icon(dark ? "moon" : "sun");
  }
  function tickClock() {
    $("#clock").textContent = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(Date.now());
  }

  /* =========================================================================
     Demo guide (checklist that ticks itself as visitors explore)
     ========================================================================= */
  const GUIDE = [
    { id: "sale", t: "Ring up a sale", h: "POS → tap products → Pay" },
    { id: "discount", t: "Apply a discount", h: "Pencil on a cart line, or Whole-order discount" },
    { id: "hold", t: "Hold an order, then resume it", h: "Hold (F6), then open Held" },
    { id: "dashboard", t: "Watch the dashboard update", h: "Open Dashboard after your sale" },
    { id: "void_request", t: "Request a void as a cashier", h: "Switch to Cashier → Orders → open a bill" },
    { id: "void_approve", t: "Approve a void as a manager", h: "Switch to Manager → Dashboard" },
    { id: "stock", t: "Check stock in Inventory", h: "Stock drops as you sell — try Adjust stock" },
  ];
  let justDone = null;
  function mark(id) {
    if (S.guide.done[id]) return;
    S.guide.done[id] = Date.now();
    justDone = id;
    save();
    renderGuide();
  }
  function renderGuide() {
    const done = GUIDE.filter((g) => S.guide.done[g.id]).length;
    const all = done === GUIDE.length;
    const next = GUIDE.find((g) => !S.guide.done[g.id]);
    const docked = window.matchMedia("(min-width: 768px)").matches;
    $(docked ? "#guide-root" : "#guide-dock").innerHTML = "";
    $(docked ? "#guide-dock" : "#guide-root").innerHTML =
      '<section class="guide' + (S.guide.collapsed ? " collapsed" : "") + '" aria-label="Demo guide">' +
      '<button type="button" class="guide-head" data-action="guide-toggle" aria-expanded="' + !S.guide.collapsed + '"><span><strong>' + (all ? "You've seen it all 🎉" : "Try this") + '</strong><span class="prog">' + done + "/" + GUIDE.length + "</span></span>" + icon(S.guide.collapsed ? "chevron-up" : "chevron-down", "ico-sm") + "</button>" +
      '<div class="guide-bar"><i style="transform:scaleX(' + (done / GUIDE.length).toFixed(3) + ')"></i></div>' +
      "<ol>" + GUIDE.map((g) => '<li class="' + (S.guide.done[g.id] ? "done" : "") + (next === g ? " next" : "") + (justDone === g.id ? " just" : "") + '">' + icon(S.guide.done[g.id] ? "circle-check" : "circle") + "<span>" + esc(g.t) + "<small>" + esc(g.h) + "</small></span></li>").join("") + "</ol>" +
      (all ? '<div class="guide-foot">That\'s the core of MiniKart. <a href="../contact.html">Get it set up for your business →</a></div>' : "") +
      "</section>";
    justDone = null;
  }

  /* =========================================================================
     Router
     ========================================================================= */
  let currentCleanup = null;
  function render() {
    if (currentCleanup) { currentCleanup(); currentCleanup = null; }
    chartData.clear();
    const { name, arg } = route();
    const nav = NAV.find((n) => n.id === name);
    const view = $("#view");
    renderShell();
    closeMore();
    document.body.classList.toggle("on-pos", name === "pos");
    if (name === "register") view.innerHTML = lockedView("register");
    else if (!nav) { go("dashboard"); return; }
    else if (!nav.roles.includes(S.role)) view.innerHTML = roleLockedView(nav);
    else if (!nav.demo) view.innerHTML = lockedView(name);
    else if (name === "dashboard") view.innerHTML = dashboardView();
    else if (name === "pos") { view.innerHTML = posView(); currentCleanup = mountPos(); }
    else if (name === "orders" && arg) view.innerHTML = orderDetailView(arg);
    else if (name === "orders") { view.innerHTML = ordersView(); mountOrders(); }
    else if (name === "inventory") view.innerHTML = inventoryView();
    else if (name === "reports") { view.innerHTML = reportsView(); }
    drawCharts();
    if (name === "dashboard" && S.guide.done.sale) mark("dashboard");
    if (name === "inventory" && isManager() && S.guide.done.sale) mark("stock");
    document.title = (nav ? nav.label : "Demo") + " — MiniKart POS demo";
  }

  function lockedView(name) {
    const nav = NAV.find((n) => n.id === name) || { label: "Cash register", icon: "lock" };
    return '<div class="locked card"><div class="big">' + icon(nav.icon, "ico-lg") + "</div><h1>" + esc(nav.label) + " is in the full version</h1><p>" + esc(LOCKED_COPY[name] || "") + " This screen isn't part of the demo.</p>" +
      '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><a class="btn" href="../contact.html">Request a full demo</a><a class="btn btn-outline" href="#/pos">Back to POS</a></div></div>';
  }
  function roleLockedView(nav) {
    return '<div class="locked card"><div class="big">' + icon("shield-alert", "ico-lg") + "</div><h1>Managers only</h1><p>In MiniKart, cashiers can't open " + esc(nav.label) + ". Every role only sees what it needs — and the database enforces it, not just the menu.</p>" +
      '<button class="btn" data-action="role" data-role="manager">Switch to Manager</button></div>';
  }

  /* =========================================================================
     Shared bits
     ========================================================================= */
  const live = (from, to) => S.orders.filter((o) => !o.voided && o.ts >= from && o.ts < (to || Infinity));
  const sum = (arr, f) => round2(arr.reduce((s, x) => s + f(x), 0));
  const methodName = (id) => (PAYMENT_METHODS.find((m) => m.id === id) || { name: id }).name;
  function stat(label, value, ico, tone, attrs) {
    return '<div class="card stat ' + (tone || "") + '"><div><p class="k">' + esc(label) + '</p><p class="v"' + (attrs || "") + ">" + esc(value) + "</p></div>" + (ico ? '<div class="i">' + icon(ico) + "</div>" : "") + "</div>";
  }
  function statusBadge(o) {
    if (o.voided) return '<span class="badge badge-destructive">Voided</span>';
    if (pendingFor(o.id)) return '<span class="badge badge-warning">Void requested</span>';
    return '<span class="badge badge-success">Completed</span>';
  }
  function stockStatus(p) { return p.stock <= 0 ? "out" : p.stock <= p.min ? "low" : "ok"; }
  function pageHead(title, desc, actions) {
    return '<div class="page-head"><div><h1>' + esc(title) + "</h1>" + (desc ? "<p>" + esc(desc) + "</p>" : "") + "</div>" + (actions || "") + "</div>";
  }

  /* =========================================================================
     Dashboard
     ========================================================================= */
  function dashboardView() {
    const t0 = startOfDay(0);
    const today = live(t0);
    const todaySales = sum(today, (o) => o.total);
    const exp = sum(S.expenses.filter((e) => e.ts >= t0), (e) => e.amount);
    const week = live(startOfDay(6)), month = live(startOfDay(29));
    const tracked = S.products.filter((p) => p.track);
    const low = tracked.filter((p) => stockStatus(p) === "low").length;
    const out = tracked.filter((p) => stockStatus(p) === "out").length;
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const a = startOfDay(i), os = live(a, a + DAY);
      days.push({ label: fmtDay(a), full: fmtDate(a), sales: sum(os, (o) => o.total), orders: os.length });
    }
    const catTotals = {}, pmTotals = {};
    week.forEach((o) => {
      o.lines.forEach((l) => { const c = category(product(l.productId).cat).name; catTotals[c] = (catTotals[c] || 0) + l.lineTotal; });
      pmTotals[methodName(o.pay.method)] = (pmTotals[methodName(o.pay.method)] || 0) + o.total;
    });
    const toRows = (obj) => Object.entries(obj).map(([name, value]) => ({ name, value: round2(value) })).sort((a, b) => b.value - a.value);
    const mgr = isManager();
    const pending = S.voidRequests.filter((v) => v.status === "pending");
    const recent = S.orders.slice(-8).reverse();
    const first = STAFF[me()].name.split(" ")[0];

    return '<div class="page">' +
      pageHead("Welcome back, " + first, "Here's how the café is doing.", '<a class="btn" href="#/pos">' + icon("shopping-cart") + "Open POS</a>") +
      '<div><h2 class="section-label">Today</h2><div class="grid ' + (mgr ? "g5" : "g3") + '">' +
        stat("Today's Sales", mvr(todaySales), "dollar-sign", "", ' data-live="sales"') +
        stat("Orders", String(today.length), "shopping-bag") +
        stat("Avg Order Value", mvr(today.length ? todaySales / today.length : 0), "trending-up") +
        (mgr ? stat("Today's Expenses", mvr(exp), "wallet", "warning") + stat("Net Sales", mvr(todaySales - exp), "dollar-sign", "success") : "") +
      "</div></div>" +
      '<div><h2 class="section-label">Quick stats</h2><div class="grid g4">' +
        stat("Total Products", String(S.products.length), "package") +
        stat("Low Stock", String(low), "triangle-alert", low ? "warning" : "") +
        stat("Out of Stock", String(out), "circle-x", out ? "destructive" : "") +
        stat("Total Customers", String(TOTAL_CUSTOMERS), "users") +
      "</div></div>" +
      '<div><h2 class="section-label">Sales summary</h2><div class="grid g3">' +
        stat("Today", mvr(todaySales)) + stat("This Week", mvr(sum(week, (o) => o.total))) + stat("This Month", mvr(sum(month, (o) => o.total))) +
      "</div></div>" +
      '<div class="grid g2 gap16">' +
        '<div class="card"><div class="card-head"><h3 class="card-title">Sales by day (last 7 days)</h3></div><div class="card-body">' +
          chartSlot("sales7", days.map((d) => ({ label: d.label, full: d.full, value: d.sales })), (v, short) => (short ? "MVR " + shortNum(v) : mvr(v)), "Sales by day for the last 7 days") + "</div></div>" +
        '<div class="card"><div class="card-head"><h3 class="card-title">Orders by day (last 7 days)</h3></div><div class="card-body">' +
          chartSlot("orders7", days.map((d) => ({ label: d.label, full: d.full, value: d.orders })), (v) => v + " orders", "Orders by day for the last 7 days") + "</div></div>" +
        '<div class="card"><div class="card-head"><h3 class="card-title">Sales by category (last 7 days)</h3></div><div class="card-body">' + hbars(toRows(catTotals), mvr) + "</div></div>" +
        '<div class="card"><div class="card-head"><h3 class="card-title">Payment methods (last 7 days)</h3></div><div class="card-body">' + hbars(toRows(pmTotals), mvr) + "</div></div>" +
      "</div>" +
      (mgr && pending.length ? '<div class="card pending-card"><div class="card-head"><h3 class="card-title" style="display:flex;align-items:center;gap:8px">' + icon("shield-alert") + 'Pending void requests</h3></div><div class="card-body">' +
        pending.map((v) => {
          const o = S.orders.find((x) => x.id === v.orderId);
          return '<div class="pending-row"><div><p><b>' + esc(o.no) + '</b> <span class="muted">· ' + mvr(o.total) + '</span></p><p class="muted" style="font-size:12px">Requested by ' + esc(STAFF[v.by].name) + " — “" + esc(v.reason) + '”</p></div><div style="display:flex;gap:8px"><button class="btn btn-outline btn-sm" data-action="reject-void" data-id="' + v.id + '">' + icon("x", "ico-sm") + 'Reject</button><button class="btn btn-sm" data-action="approve-void" data-id="' + v.id + '">' + icon("check", "ico-sm") + "Approve void</button></div></div>";
        }).join("") + "</div></div>" : "") +
      '<div class="card"><div class="card-head"><h3 class="card-title">Recent orders</h3><a class="btn btn-ghost btn-sm" href="#/orders">View all</a></div><div class="card-body flush table-wrap"><table class="table"><thead><tr><th>Order #</th><th>Time</th><th>Cashier</th><th class="num">Total</th><th>Status</th><th class="num">Actions</th></tr></thead><tbody>' +
        recent.map((o) => "<tr><td><b>" + esc(o.no) + "</b></td><td>" + fmtTime(o.ts) + "</td><td>" + esc(STAFF[o.cashier].name) + '</td><td class="num">' + mvr(o.total) + "</td><td>" + statusBadge(o) +
          '</td><td class="num"><a class="btn btn-ghost btn-icon" href="#/orders/' + o.id + '" aria-label="View bill">' + icon("eye", "ico-sm") + "</a>" +
          (!o.voided && !pendingFor(o.id) ? '<button class="btn btn-ghost btn-icon text-destructive" data-action="void" data-id="' + o.id + '" aria-label="' + (mgr ? "Void bill" : "Request void") + '">' + icon("ban", "ico-sm") + "</button>" : "") + "</td></tr>").join("") +
      "</tbody></table></div></div>" +
    "</div>";
  }

  /* =========================================================================
     Void flow (cashier requests → manager approves; managers can void directly)
     ========================================================================= */
  function doVoid(order, reason, by) {
    order.voided = true; order.voidReason = reason; order.voidedBy = by;
    S.voidRequests.forEach((v) => { if (v.orderId === order.id && v.status === "pending") { v.status = "approved"; v.reviewedBy = by; } });
    order.lines.forEach((l) => {
      const p = product(l.productId);
      if (p.track) { p.stock += l.quantity; S.moves.push({ ts: Date.now(), pid: p.id, type: "void_return", change: l.quantity, result: p.stock, reason: "Void " + order.no, by }); }
    });
  }
  function openVoid(orderId) {
    const o = S.orders.find((x) => x.id === orderId);
    if (!o || o.voided) return;
    const mgr = isManager();
    const m = openModal(mgr ? "Void bill " + esc(o.no) : "Request void — " + esc(o.no),
      '<div class="stack">' + (mgr ? '<p class="muted" style="margin:0">The bill stays in the history marked Voided, and tracked items go back into stock.</p>' : '<p class="muted" style="margin:0">This sends a request to a manager or administrator. The bill stays active until they approve it.</p>') +
      '<div class="field"><label class="label" for="void-reason">Reason</label><textarea id="void-reason" class="textarea" rows="3" placeholder="' + (mgr ? "Why is this bill being voided?" : "Why should this bill be voided?") + '"></textarea></div></div>' +
      '<div class="foot"><button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-destructive" data-ok>' + (mgr ? "Void bill" : "Send request") + "</button></div>", { focus: "#void-reason" });
    $("[data-ok]", m).addEventListener("click", () => {
      const reason = $("#void-reason", m).value.trim();
      if (!reason) { toast("A reason is required.", "error"); $("#void-reason", m).focus(); return; }
      if (mgr) { doVoid(o, reason, me()); toast("Bill voided."); }
      else {
        S.voidRequests.push({ id: "vr" + uid(), orderId: o.id, reason, by: me(), ts: Date.now(), status: "pending" });
        toast("Void request sent — a manager needs to approve it.");
        mark("void_request");
      }
      save(); closeModal(); render();
    });
  }
  function reviewVoid(reqId, approve) {
    const v = S.voidRequests.find((x) => x.id === reqId);
    if (!v || v.status !== "pending" || !isManager()) return;
    v.status = approve ? "approved" : "rejected";
    v.reviewedBy = me();
    if (approve) { doVoid(S.orders.find((o) => o.id === v.orderId), v.reason, me()); mark("void_approve"); }
    save();
    toast(approve ? "Void request approved — bill voided." : "Void request rejected.");
    render();
  }

  /* =========================================================================
     POS
     ========================================================================= */
  const ui = { cat: null, q: "", lastLine: null, bump: null };
  const pos = () => S.pos;
  const cartCount = () => pos().cart.reduce((s, i) => s + i.quantity, 0);

  function posView() {
    const u = STAFF[me()];
    return '<div class="pos">' +
      '<div class="register-bar"><span class="l"><span class="badge badge-success">Register open</span><span>since ' + fmtTime(Math.min(startOfDay(0) + 7.5 * 3600000, (live(startOfDay(0))[0] || { ts: Infinity }).ts - 20 * 60000)) + " · " + esc(u.name) + '</span></span><a class="btn btn-ghost btn-xs" href="#/register">' + icon("lock", "ico-xs") + "Manage register</a></div>" +
      '<div class="pos-body"><div class="pos-left">' +
        '<div class="pos-search"><div class="input-icon">' + icon("search") + '<input id="pos-search" class="input" type="search" placeholder="Search products by name, SKU… (F2)" autocomplete="off" value="' + esc(ui.q) + '" /></div>' +
        '<button class="btn btn-outline btn-sm" data-action="held" id="held-btn">' + icon("inbox", "ico-sm") + "Held" + (S.held.length ? " (" + S.held.length + ")" : "") + "</button></div>" +
        '<form id="barcode-form" class="input-icon" autocomplete="off">' + icon("scan-line") + '<input id="barcode" class="input" inputmode="numeric" placeholder="Scan or type barcode, then Enter — try 4791234500012" /></form>' +
        '<div class="chips" id="chips" role="tablist" aria-label="Categories"></div>' +
        '<div class="products" id="grid"></div>' +
        '<p class="kbd-hint">' + icon("keyboard", "ico-xs") + " Shortcuts: F2 search · F4 pay · F6 hold · F8 discount · Esc close</p>" +
      '</div><div class="cart" id="cart-desktop" aria-label="Cart"></div></div>' +
      '<button type="button" class="view-cart" id="view-cart" data-action="open-sheet"></button>' +
      '<div class="sheet" id="sheet"><div class="scrim" data-action="close-sheet"></div><div class="panel" role="dialog" aria-label="Cart"><div class="sheet-head">Cart<button class="btn btn-ghost btn-sm" data-action="close-sheet">Close</button></div><div class="cart" id="cart-sheet"></div></div></div>' +
    "</div>";
  }

  function renderChips() {
    const el = $("#chips"); if (!el) return;
    el.innerHTML = [{ id: null, name: "All" }].concat(CATEGORIES).map((c) =>
      '<button type="button" class="chip' + (ui.cat === c.id ? " active" : "") + '" data-action="cat" data-cat="' + (c.id || "") + '" role="tab" aria-selected="' + (ui.cat === c.id) + '">' + esc(c.name) + "</button>").join("");
  }
  function renderGrid() {
    const el = $("#grid"); if (!el) return;
    const q = ui.q.trim().toLowerCase();
    const list = S.products.filter((p) => (!ui.cat || p.cat === ui.cat) && (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.barcode.includes(q)));
    if (!list.length) { el.innerHTML = '<div class="empty" style="grid-column:1/-1">' + icon("search") + "<div>No products match “" + esc(ui.q) + "”</div></div>"; return; }
    el.innerHTML = list.map((p) => {
      const c = category(p.cat), st = p.track ? stockStatus(p) : "ok";
      return '<button type="button" class="product' + (ui.bump === p.id ? " bump" : "") + '" data-action="add" data-pid="' + p.id + '"' + (st === "out" ? " disabled" : "") + ' aria-label="Add ' + esc(p.name) + ", " + mvr(p.price) + '">' +
        '<div class="ph" style="--tint:' + c.tint + ";--tint-ink:" + c.ink + '">' + icon(p.icon) +
          (st === "low" ? '<span class="stockdot low">' + p.stock + " left</span>" : "") +
          (st === "out" ? '<div class="oos"><span class="badge badge-destructive">Out of stock</span></div>' : "") + "</div>" +
        '<div class="meta"><p class="name">' + esc(p.name) + '</p><p class="price">' + mvr(p.price) + "</p></div></button>";
    }).join("");
    ui.bump = null;
  }
  function cartHTML() {
    const P = pos(), t = computeTotals(P.cart, P.odisc);
    const lines = P.cart.length ? "<ul>" + P.cart.map((i) =>
      '<li class="line' + (ui.lastLine === i.lineId ? " enter" : "") + '"><div class="top"><div><p class="n">' + esc(i.productName) + '</p><p class="each">' + mvr(i.unitPrice) + " each</p>" +
        (i.notes ? '<p class="note">“' + esc(i.notes) + "”</p>" : "") +
        (i.discountType && i.discountValue > 0 ? '<span class="badge badge-secondary" style="margin-top:4px">' + icon("percent", "ico-xs") + (i.discountType === "percentage" ? i.discountValue + "% off" : mvr(i.discountValue) + " off") + "</span>" : "") +
        '</div><div class="acts"><button class="btn btn-ghost btn-icon" data-action="edit-line" data-line="' + i.lineId + '" aria-label="Edit note / discount for ' + esc(i.productName) + '">' + icon("pencil", "ico-sm") + '</button><button class="btn btn-ghost btn-icon text-destructive" data-action="remove-line" data-line="' + i.lineId + '" aria-label="Remove ' + esc(i.productName) + '">' + icon("trash-2", "ico-sm") + "</button></div></div>" +
        '<div class="bottom"><div class="qty"><button class="btn btn-outline btn-icon" data-action="qty" data-d="-1" data-line="' + i.lineId + '" aria-label="Decrease quantity">' + icon("minus", "ico-sm") + "</button><span>" + i.quantity + '</span><button class="btn btn-outline btn-icon" data-action="qty" data-d="1" data-line="' + i.lineId + '" aria-label="Increase quantity">' + icon("plus", "ico-sm") + '</button></div><p class="lt">' + mvr(i.unitPrice * i.quantity) + "</p></div></li>").join("") + "</ul>"
      : '<p class="empty" style="padding:40px 8px">Cart is empty. Tap a product to add it.</p>';
    const empty = !P.cart.length;
    return '<div class="cart-head"><select class="select" data-role="otype" aria-label="Order type">' +
        ["takeaway", "pickup", "dine_in"].map((v) => '<option value="' + v + '"' + (P.type === v ? " selected" : "") + ">" + typeLabel(v) + "</option>").join("") +
      '</select><button class="btn btn-ghost btn-sm muted" data-action="new-order">' + icon("rotate-ccw", "ico-sm") + "New order</button></div>" +
      '<div class="cart-items">' + lines + "</div>" +
      '<div class="cart-foot"><textarea class="textarea" rows="2" data-role="notes" placeholder="Order notes, e.g. Customer will collect at 7:30 PM" aria-label="Order notes">' + esc(P.notes) + "</textarea>" +
        '<button type="button" class="dashed" data-action="order-discount"><span>' + icon("percent", "ico-sm") + "Whole-order discount (F8)</span>" + (t.orderDiscountAmount > 0 ? "<b>-" + mvr(t.orderDiscountAmount) + "</b>" : "") + "</button>" +
        '<div class="totals"><div><span class="muted">Subtotal</span><span>' + mvr(t.subtotal) + "</span></div>" +
          (t.discountAmount > 0 ? '<div class="text-destructive"><span>Discount</span><span>-' + mvr(t.discountAmount) + "</span></div>" : "") +
          '<div class="grand"><span>Total</span><span data-role="total">' + mvr(t.total) + "</span></div></div>" +
        '<div class="cart-btns"><button class="btn btn-outline btn-lg" data-action="hold"' + (empty ? " disabled" : "") + ">" + icon("circle-pause") + 'Hold (F6)</button><button class="btn btn-lg" data-action="pay"' + (empty ? " disabled" : "") + ">Pay (F4)</button></div></div>";
  }
  function renderCart() {
    const html = cartHTML();
    ["#cart-desktop", "#cart-sheet"].forEach((s) => { const el = $(s); if (el) el.innerHTML = html; });
    ui.lastLine = null;
    const vc = $("#view-cart");
    if (vc) {
      const t = computeTotals(pos().cart, pos().odisc);
      vc.disabled = !pos().cart.length;
      vc.innerHTML = "<span>" + icon("shopping-cart") + "View cart (" + cartCount() + ")</span><b>" + mvr(t.total) + "</b>";
    }
    const hb = $("#held-btn");
    if (hb) hb.innerHTML = icon("inbox", "ico-sm") + "Held" + (S.held.length ? " (" + S.held.length + ")" : "");
  }
  function sheet(open) { const el = $("#sheet"); if (el) el.classList.toggle("open", open); if (open) renderCart(); }

  function addToCart(pid) {
    const p = product(pid);
    if (!p) return;
    const inCart = pos().cart.filter((i) => i.productId === pid).reduce((s, i) => s + i.quantity, 0);
    if (p.track && p.stock <= 0) { toast(p.name + " is out of stock.", "error"); return; }
    if (p.track && inCart + 1 > p.stock) { toast("Only " + p.stock + " × " + p.name + " left in stock.", "error"); return; }
    const existing = pos().cart.find((i) => i.productId === pid && !i.notes && !i.discountType);
    if (existing) existing.quantity++;
    else { const line = { lineId: uid(), productId: p.id, productName: p.name, unitPrice: p.price, quantity: 1, notes: "", discountType: null, discountValue: 0 }; pos().cart.push(line); ui.lastLine = line.lineId; }
    ui.bump = pid;
    save(); renderCart();
    const btn = $('.product[data-pid="' + pid + '"]');
    if (btn) { btn.classList.remove("bump"); void btn.offsetWidth; btn.classList.add("bump"); }
  }
  function changeQty(lineId, d) {
    const line = pos().cart.find((i) => i.lineId === lineId); if (!line) return;
    const p = product(line.productId);
    if (d > 0 && p.track) {
      const inCart = pos().cart.filter((i) => i.productId === p.id).reduce((s, i) => s + i.quantity, 0);
      if (inCart + 1 > p.stock) { toast("Only " + p.stock + " × " + p.name + " left in stock.", "error"); return; }
    }
    line.quantity += d;
    if (line.quantity <= 0) pos().cart = pos().cart.filter((i) => i.lineId !== lineId);
    save(); renderCart();
  }
  function resetOrder() { S.pos = { cart: [], type: "takeaway", notes: "", odisc: { type: null, value: 0 } }; save(); renderCart(); }

  function discountFields(type, value, cap) {
    return '<div class="row2"><div class="field"><label class="label" for="d-type">Discount</label><select id="d-type" class="select">' +
      [["none", "None"], ["percentage", "Percent (%)"], ["fixed", "Amount (MVR)"]].map(([v, l]) => '<option value="' + v + '"' + ((type || "none") === v ? " selected" : "") + ">" + l + "</option>").join("") +
      '</select></div><div class="field"><label class="label" for="d-val">Value</label><input id="d-val" class="input" type="number" min="0" step="0.01" value="' + (value || 0) + '"' + (!type ? " disabled" : "") + ' /></div></div>' +
      '<p class="muted" style="margin:0;font-size:12px">Your role (' + (isManager() ? "Manager" : "Cashier") + ") can discount up to " + cap + "%. " + (isManager() ? "" : "Switch to Manager in the demo bar to allow more.") + "</p>";
  }
  function readDiscount(m, cap) {
    const type = $("#d-type", m).value, val = Number($("#d-val", m).value);
    if (type === "none") return { type: null, value: 0 };
    if (!Number.isFinite(val) || val < 0) { toast("Enter a valid discount amount.", "error"); return null; }
    if (type === "percentage" && val > cap) { toast("Your role can discount at most " + cap + "%.", "error"); return null; }
    return { type, value: val };
  }
  function wireDiscountType(m) {
    $("#d-type", m).addEventListener("change", (e) => { const v = $("#d-val", m); v.disabled = e.target.value === "none"; if (!v.disabled) { v.focus(); v.select(); } });
  }
  function openLineEdit(lineId) {
    const item = pos().cart.find((i) => i.lineId === lineId); if (!item) return;
    const cap = DISCOUNT_CAP[S.role];
    const m = openModal(esc(item.productName), '<div class="stack"><div class="field"><label class="label" for="item-note">Note</label><textarea id="item-note" class="textarea" rows="2" placeholder="e.g. Oat milk, less sugar">' + esc(item.notes) + "</textarea></div>" + discountFields(item.discountType, item.discountValue, cap) + '</div><div class="foot"><button class="btn btn-outline" data-close>Cancel</button><button class="btn" data-ok>Save</button></div>', { focus: "#item-note" });
    wireDiscountType(m);
    $("[data-ok]", m).addEventListener("click", () => {
      const d = readDiscount(m, cap); if (!d) return;
      item.notes = $("#item-note", m).value.trim(); item.discountType = d.type; item.discountValue = d.value;
      if (d.type) mark("discount");
      save(); closeModal(); renderCart();
    });
  }
  function openOrderDiscount() {
    const cap = DISCOUNT_CAP[S.role], cur = pos().odisc;
    const m = openModal("Whole-order discount", '<div class="stack">' + discountFields(cur.type, cur.value, cap) +
      '<div class="presets">' + [5, 10, 15].filter((p) => p <= cap).map((p) => '<button class="btn btn-outline btn-xs" data-preset="' + p + '">' + p + "%</button>").join("") + "</div></div>" +
      '<div class="foot"><button class="btn btn-outline" data-close>Cancel</button><button class="btn" data-ok>Apply</button></div>', { focus: "#d-type" });
    wireDiscountType(m);
    $$("[data-preset]", m).forEach((b) => b.addEventListener("click", () => { $("#d-type", m).value = "percentage"; const v = $("#d-val", m); v.disabled = false; v.value = b.dataset.preset; }));
    $("[data-ok]", m).addEventListener("click", () => {
      const d = readDiscount(m, cap); if (!d) return;
      pos().odisc = d;
      if (d.type) mark("discount");
      save(); closeModal(); renderCart();
    });
  }
  function holdOrder() {
    if (!pos().cart.length) return;
    S.held.push({ id: uid(), ts: Date.now(), type: pos().type, notes: pos().notes, orderDiscount: pos().odisc, cart: pos().cart });
    resetOrder(); sheet(false);
    toast("Order held. Resume it anytime from Held orders.");
  }
  function openHeld() {
    const body = S.held.length ? '<div class="stack">' + S.held.slice().reverse().map((h) => {
      const t = computeTotals(h.cart, h.orderDiscount);
      const n = h.cart.reduce((s, i) => s + i.quantity, 0);
      return '<div class="pending-row"><div><p><b>' + mvr(t.total) + '</b> <span class="muted">· ' + n + " item" + (n === 1 ? "" : "s") + " · " + typeLabel(h.type) + " · held " + fmtTime(h.ts) + '</span></p><p class="muted" style="font-size:12px">' + esc(h.cart.map((i) => i.quantity + "× " + i.productName).join(", ")) + (h.notes ? " — “" + esc(h.notes) + "”" : "") + '</p></div><div style="display:flex;gap:8px"><button class="btn btn-ghost btn-sm text-destructive" data-discard="' + h.id + '">Discard</button><button class="btn btn-sm" data-resume="' + h.id + '">Resume</button></div></div>';
    }).join("") + "</div>" : '<div class="empty">' + icon("inbox") + "<div>No held orders.</div></div>";
    const m = openModal("Held orders", body, { wide: true });
    $$("[data-resume]", m).forEach((b) => b.addEventListener("click", () => {
      const h = S.held.find((x) => x.id === b.dataset.resume); if (!h) return;
      if (pos().cart.length) { S.held.push({ id: uid(), ts: Date.now(), type: pos().type, notes: pos().notes, orderDiscount: pos().odisc, cart: pos().cart }); toast("Your current order was held so nothing is lost.", "info"); }
      S.held = S.held.filter((x) => x.id !== h.id);
      S.pos = { cart: h.cart, type: h.type, notes: h.notes, odisc: h.orderDiscount };
      mark("hold");
      save(); closeModal(); renderCart();
    }));
    $$("[data-discard]", m).forEach((b) => b.addEventListener("click", () => { S.held = S.held.filter((x) => x.id !== b.dataset.discard); save(); closeModal(); renderCart(); openHeld(); }));
  }

  function openPayment() {
    if (!pos().cart.length) return;
    const t = computeTotals(pos().cart, pos().odisc);
    let method = "cash";
    const quick = Array.from(new Set([t.total, Math.ceil(t.total / 50) * 50, Math.ceil(t.total / 100) * 100, 500, 1000])).filter((v) => v >= t.total).slice(0, 4);
    const m = openModal("Payment",
      '<div class="stack"><div class="due"><p class="muted">Total due</p><p class="amt">' + mvr(t.total) + "</p></div>" +
      '<div><span class="label">Payment method</span><div class="pm-grid">' + PAYMENT_METHODS.map((pm) => '<button type="button" class="pm" data-pm="' + pm.id + '" aria-pressed="' + (pm.id === method) + '">' + icon(pm.icon, "ico-sm") + esc(pm.name) + "</button>").join("") + "</div></div>" +
      '<div id="pay-extra"></div></div>' +
      '<div class="foot"><button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-lg" data-ok>Confirm payment</button></div>', {});
    function extra() {
      const box = $("#pay-extra", m);
      if (method === "cash") {
        box.innerHTML = '<div class="row2"><div class="field"><label class="label" for="amount-received">Amount received</label><input id="amount-received" class="input" type="number" min="0" step="0.01" value="' + t.total.toFixed(2) + '" /></div><div class="field"><span class="label">Change</span><div class="change-box" id="change">' + mvr(0) + "</div></div></div>" +
          '<div class="quick-cash">' + quick.map((v) => '<button type="button" class="btn btn-outline btn-xs" data-cash="' + v + '">' + (v === t.total ? "Exact" : "MVR " + v) + "</button>").join("") + "</div>";
        const inp = $("#amount-received", m);
        const upd = () => { const v = Number(inp.value) || 0, ch = $("#change", m), bad = v < t.total; ch.classList.toggle("bad", bad); ch.textContent = bad ? "Short " + mvr(t.total - v) : mvr(round2(v - t.total)); $("[data-ok]", m).disabled = bad; };
        inp.addEventListener("input", upd);
        $$("[data-cash]", m).forEach((b) => b.addEventListener("click", () => { inp.value = Number(b.dataset.cash).toFixed(2); upd(); }));
        upd();
      } else {
        box.innerHTML = '<div class="field"><label class="label" for="payment-reference">Reference (optional)</label><input id="payment-reference" class="input" placeholder="Transaction / slip number" /></div>';
        $("[data-ok]", m).disabled = false;
      }
    }
    extra();
    const amt = $("#amount-received", m); if (amt) { amt.focus(); amt.select(); }
    $$("[data-pm]", m).forEach((b) => b.addEventListener("click", () => { method = b.dataset.pm; $$("[data-pm]", m).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); extra(); }));
    $("[data-ok]", m).addEventListener("click", (e) => {
      const btn = e.currentTarget;
      let received = null, change = 0, ref = "";
      if (method === "cash") {
        received = Number($("#amount-received", m).value) || 0;
        if (received < t.total) { toast("Amount received is less than the total due.", "error"); return; }
        change = round2(received - t.total);
      } else ref = ($("#payment-reference", m).value || "").trim();
      btn.disabled = true; btn.textContent = "Processing…";
      setTimeout(() => completeSale({ method, received, change, ref }), 420);
    });
  }
  function completeSale(pay) {
    const P = pos(), t = computeTotals(P.cart, P.odisc);
    S.seq++;
    const o = { id: "o" + S.seq, no: "MK-" + pad(S.seq, 6), ts: Date.now(), type: P.type, cashier: me(), lines: t.lines, subtotal: t.subtotal, discount: t.discountAmount, orderDiscount: P.odisc, tax: 0, total: t.total, pay, notes: P.notes.trim(), voided: false, voidReason: "", voidedBy: null };
    S.orders.push(o);
    t.lines.forEach((l) => {
      const p = product(l.productId);
      if (p.track) { p.stock = Math.max(0, p.stock - l.quantity); S.moves.push({ ts: o.ts, pid: p.id, type: "sale", change: -l.quantity, result: p.stock, reason: o.no, by: me() }); }
    });
    S.pos = { cart: [], type: "takeaway", notes: "", odisc: { type: null, value: 0 } };
    save();
    closeModal(); sheet(false); renderCart(); renderGrid();
    mark("sale");
    if (t.discountAmount > 0) mark("discount");
    toast("Sale completed.");
    openReceipt(o, true);
  }
  function receiptHTML(o) {
    return '<div class="receipt" id="receipt-print-area"><div class="hd"><img src="../assets/logo-mark.png" alt="" /><p class="bn">' + esc(BUSINESS.name) + "</p><p>" + esc(BUSINESS.address) + "</p><p>" + esc(BUSINESS.phone) + "</p></div>" +
      '<div class="kv"><span>Order #</span><b>' + esc(o.no) + '</b></div><div class="kv"><span>Date</span><span>' + fmtDate(o.ts) + " " + fmtTime(o.ts) + '</span></div><div class="kv"><span>Cashier</span><span>' + esc(STAFF[o.cashier].name) + '</span></div><div class="kv"><span>Order type</span><span>' + typeLabel(o.type) + "</span></div>" +
      (o.voided ? '<div class="kv"><span></span><span class="badge badge-destructive">VOIDED</span></div>' : "") +
      '<div class="rule"></div><table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Total</th></tr></thead><tbody>' +
      o.lines.map((l) => "<tr><td>" + esc(l.productName) + (l.notes ? '<br><i class="muted">' + esc(l.notes) + "</i>" : "") + '</td><td class="r">' + l.quantity + '</td><td class="r">' + mvr(l.unitPrice) + '</td><td class="r">' + mvr(l.lineTotal) + "</td></tr>").join("") +
      '</tbody></table><div class="rule"></div><div class="kv"><span>Subtotal</span><span class="r">' + mvr(o.subtotal) + "</span></div>" +
      (o.discount > 0 ? '<div class="kv"><span>Discount</span><span class="r">-' + mvr(o.discount) + "</span></div>" : "") +
      '<div class="kv tot"><span>Total</span><span class="r">' + mvr(o.total) + '</span></div><div class="rule"></div>' +
      '<div class="kv"><span>' + esc(methodName(o.pay.method)) + '</span><span class="r">' + mvr(o.total) + "</span></div>" +
      (o.pay.received != null ? '<div class="kv muted"><span>Received</span><span class="r">' + mvr(o.pay.received) + '</span></div><div class="kv muted"><span>Change</span><span class="r">' + mvr(o.pay.change) + "</span></div>" : "") +
      (o.pay.ref ? '<div class="kv muted"><span>Reference</span><span>' + esc(o.pay.ref) + "</span></div>" : "") +
      (o.notes ? '<div class="rule"></div><p style="margin:0"><i>Note: ' + esc(o.notes) + "</i></p>" : "") +
      '<p class="ft">' + esc(BUSINESS.footer) + "</p></div>";
  }
  function openReceipt(o, fresh) {
    const m = openModal(fresh ? "" : "Receipt " + esc(o.no),
      (fresh ? '<div class="sale-done"><div class="tick">' + icon("check") + '</div><div><h2 style="margin:0;padding:0">Sale complete</h2><p class="muted" style="margin:0">' + esc(o.no) + " · " + mvr(o.total) + (o.pay.change ? " · change " + mvr(o.pay.change) : "") + "</p></div></div>" : "") +
      receiptHTML(o) +
      '<div class="foot"><button class="btn btn-outline" data-print>' + icon("printer", "ico-sm") + "Print receipt</button>" + (fresh ? '<button class="btn" data-close>New order</button>' : '<button class="btn" data-close>Done</button>') + "</div>");
    $("[data-print]", m).addEventListener("click", () => window.print());
  }

  function mountPos() {
    renderChips(); renderGrid(); renderCart();
    let t = null;
    const search = $("#pos-search");
    search.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { ui.q = search.value; renderGrid(); }, 150); });
    $("#barcode-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = $("#barcode"), code = inp.value.trim();
      if (!code) return;
      const p = S.products.find((x) => x.barcode && x.barcode === code);
      if (!p) toast('Product not found for barcode "' + code + '".', "error");
      else { addToCart(p.id); toast("Added " + p.name); }
      inp.value = "";
    });
    const onKey = (e) => {
      if (modal().open) return;
      if (e.key === "F2") { e.preventDefault(); search.focus(); }
      else if (e.key === "F4") { e.preventDefault(); openPayment(); }
      else if (e.key === "F6") { e.preventDefault(); holdOrder(); }
      else if (e.key === "F8") { e.preventDefault(); openOrderDiscount(); }
      else if (e.key === "Escape" && $("#sheet.open")) sheet(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }

  /* =========================================================================
     Orders
     ========================================================================= */
  const of = { from: "", to: "", no: "", cashier: "all", method: "all", type: "all" };
  function filteredOrders() {
    const from = of.from ? new Date(of.from + "T00:00:00").getTime() : -Infinity;
    const to = of.to ? new Date(of.to + "T23:59:59").getTime() : Infinity;
    return S.orders.filter((o) => o.ts >= from && o.ts <= to &&
      (!of.no || o.no.toLowerCase().includes(of.no.toLowerCase())) &&
      (!isManager() || of.cashier === "all" || o.cashier === of.cashier) &&
      (of.method === "all" || o.pay.method === of.method) &&
      (of.type === "all" || o.type === of.type)).slice(-200).reverse();
  }
  function ordersRows() {
    const list = filteredOrders(), mgr = isManager();
    if (!list.length) return '<tr><td colspan="7"><div class="empty">' + icon("receipt") + "<div>No orders found — try widening your filters.</div></div></td></tr>";
    return list.map((o) => '<tr class="clickable" data-href="#/orders/' + o.id + '"><td><a href="#/orders/' + o.id + '"><b>' + esc(o.no) + "</b></a></td><td>" + fmtDate(o.ts) + " " + fmtTime(o.ts) + "</td>" + (mgr ? "<td>" + esc(STAFF[o.cashier].name) + "</td>" : "") + "<td>" + typeLabel(o.type) + "</td><td>" + esc(methodName(o.pay.method)) + '</td><td class="num">' + mvr(o.total) + "</td><td>" + statusBadge(o) + "</td></tr>").join("");
  }
  function ordersView() {
    const mgr = isManager();
    const sel = (key, opts) => '<select class="select" data-of="' + key + '">' + opts.map(([v, l]) => '<option value="' + v + '"' + (of[key] === v ? " selected" : "") + ">" + esc(l) + "</option>").join("") + "</select>";
    return '<div class="page">' + pageHead("Orders", "Sales history and receipts.") +
      '<div class="card"><div class="card-body" style="padding-top:16px"><div class="grid g6">' +
        '<div class="field"><label class="label label-xs">From</label><input class="input" type="date" data-of="from" value="' + of.from + '" /></div>' +
        '<div class="field"><label class="label label-xs">To</label><input class="input" type="date" data-of="to" value="' + of.to + '" /></div>' +
        '<div class="field"><label class="label label-xs">Order #</label><input class="input" data-of="no" placeholder="MK-001234" value="' + esc(of.no) + '" /></div>' +
        (mgr ? '<div class="field"><label class="label label-xs">Cashier</label>' + sel("cashier", [["all", "All cashiers"]].concat(Object.entries(STAFF).map(([k, v]) => [k, v.name]))) + "</div>" : "") +
        '<div class="field"><label class="label label-xs">Payment method</label>' + sel("method", [["all", "All methods"]].concat(PAYMENT_METHODS.map((p) => [p.id, p.name]))) + "</div>" +
        '<div class="field"><label class="label label-xs">Order type</label>' + sel("type", [["all", "All types"], ["takeaway", "Takeaway"], ["pickup", "Pickup"], ["dine_in", "Dine-in"]]) + "</div>" +
      '</div><div style="margin-top:8px"><button class="btn btn-ghost btn-sm muted" data-action="clear-filters">' + icon("x", "ico-sm") + "Clear filters</button></div></div></div>" +
      '<div class="card"><div class="card-body flush table-wrap"><table class="table"><thead><tr><th>Order #</th><th>Date/Time</th>' + (mgr ? "<th>Cashier</th>" : "") + '<th>Type</th><th>Payment</th><th class="num">Total</th><th>Status</th></tr></thead><tbody id="orders-body">' + ordersRows() + "</tbody></table></div></div></div>";
  }
  function mountOrders() {
    $$("[data-of]").forEach((el) => el.addEventListener(el.tagName === "SELECT" || el.type === "date" ? "change" : "input", () => { of[el.dataset.of] = el.value; $("#orders-body").innerHTML = ordersRows(); }));
  }
  function orderDetailView(id) {
    const o = S.orders.find((x) => x.id === id);
    if (!o) return '<div class="page"><a class="back" href="#/orders">' + icon("arrow-left", "ico-sm") + 'Orders</a><div class="card empty">Order not found.</div></div>';
    const mgr = isManager(), pend = pendingFor(o.id);
    const actions = '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-outline" data-action="receipt" data-id="' + o.id + '">' + icon("printer", "ico-sm") + "Receipt</button>" +
      (!o.voided && !pend ? '<button class="btn btn-destructive" data-action="void" data-id="' + o.id + '">' + icon("ban", "ico-sm") + (mgr ? "Void bill" : "Request void") + "</button>" : "") + "</div>";
    return '<div class="page"><a class="back" href="#/orders">' + icon("arrow-left", "ico-sm") + "Orders</a>" +
      pageHead("Order " + o.no, fmtDate(o.ts) + " at " + fmtTime(o.ts), actions) +
      '<div class="badges">' + (o.voided ? '<span class="badge badge-destructive">Voided: ' + esc(o.voidReason) + "</span>" : statusBadge(o)) + '<span class="badge badge-outline">' + typeLabel(o.type) + '</span><span class="badge badge-outline">Cashier: ' + esc(STAFF[o.cashier].name) + "</span></div>" +
      (pend ? '<div class="card pending-card"><div class="card-body" style="padding-top:16px"><div class="pending-row"><div><p><b>Void requested</b> by ' + esc(STAFF[pend.by].name) + '</p><p class="muted" style="font-size:12px">“' + esc(pend.reason) + "”</p></div>" +
        (mgr ? '<div style="display:flex;gap:8px"><button class="btn btn-outline btn-sm" data-action="reject-void" data-id="' + pend.id + '">Reject</button><button class="btn btn-sm" data-action="approve-void" data-id="' + pend.id + '">' + icon("check", "ico-sm") + "Approve void</button></div>" : '<span class="muted" style="font-size:12px">Waiting for a manager — switch to Manager in the demo bar to approve it.</span>') + "</div></div></div>" : "") +
      '<div class="grid g2 gap16" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)">' +
        '<div class="card"><div class="card-head"><h3 class="card-title">Items</h3></div><div class="card-body flush table-wrap"><table class="table"><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Discount</th><th class="num">Total</th></tr></thead><tbody>' +
          o.lines.map((l) => "<tr><td>" + esc(l.productName) + (l.notes ? '<br><span class="muted" style="font-size:12px">“' + esc(l.notes) + "”</span>" : "") + '</td><td class="num">' + l.quantity + '</td><td class="num">' + mvr(l.unitPrice) + '</td><td class="num">' + (l.itemDiscountAmount ? "-" + mvr(l.itemDiscountAmount) : "—") + '</td><td class="num">' + mvr(l.lineTotal) + "</td></tr>").join("") +
        "</tbody></table></div></div>" +
        '<div style="display:flex;flex-direction:column;gap:16px"><div class="card"><div class="card-head"><h3 class="card-title">Summary</h3></div><div class="card-body kv-list"><div><span class="muted">Subtotal</span><span>' + mvr(o.subtotal) + "</span></div>" + (o.discount ? '<div class="text-destructive"><span>Discount</span><span>-' + mvr(o.discount) + "</span></div>" : "") + '<div class="grand"><span>Total</span><span>' + mvr(o.total) + "</span></div></div></div>" +
        '<div class="card"><div class="card-head"><h3 class="card-title">Payment</h3></div><div class="card-body kv-list"><div><span class="muted">Method</span><span>' + esc(methodName(o.pay.method)) + '</span></div><div><span class="muted">Amount</span><span>' + mvr(o.total) + "</span></div>" +
          (o.pay.received != null ? '<div><span class="muted">Received</span><span>' + mvr(o.pay.received) + '</span></div><div><span class="muted">Change</span><span>' + mvr(o.pay.change) + "</span></div>" : "") + (o.pay.ref ? '<div><span class="muted">Reference</span><span>' + esc(o.pay.ref) + "</span></div>" : "") + "</div></div>" +
        (o.notes ? '<div class="card"><div class="card-head"><h3 class="card-title">Notes</h3></div><div class="card-body">' + esc(o.notes) + "</div></div>" : "") + "</div>" +
      "</div></div>";
  }

  /* =========================================================================
     Inventory
     ========================================================================= */
  let invFilter = "all";
  const MOVE_LABEL = { sale: "Sale", purchase: "Purchase", damaged: "Damaged", wasted: "Wasted", adjustment: "Adjustment", returned: "Returned", manual_correction: "Manual correction", void_return: "Void return" };
  function inventoryView() {
    const tracked = S.products.filter((p) => p.track);
    const value = sum(tracked, (p) => p.stock * p.cost);
    const rows = tracked.filter((p) => invFilter === "all" || stockStatus(p) === invFilter);
    const moves = S.moves.slice(-25).reverse();
    return '<div class="page">' + pageHead("Inventory", "Track stock levels and record adjustments.", '<button class="btn" data-action="adjust">' + icon("plus") + "Adjust stock</button>") +
      '<div class="grid g3">' + stat("Stock value", mvr(value), "boxes") + stat("Low stock", String(tracked.filter((p) => stockStatus(p) === "low").length), "triangle-alert", "warning") + stat("Out of stock", String(tracked.filter((p) => stockStatus(p) === "out").length), "circle-x", "destructive") + "</div>" +
      '<div class="card"><div class="card-head"><h3 class="card-title">Stock overview</h3><select class="select" style="width:180px" data-action-change="inv-filter" aria-label="Filter">' +
        [["all", "All products"], ["low", "Low stock"], ["out", "Out of stock"], ["ok", "OK"]].map(([v, l]) => '<option value="' + v + '"' + (invFilter === v ? " selected" : "") + ">" + l + "</option>").join("") + "</select></div>" +
      '<div class="card-body flush table-wrap"><table class="table"><thead><tr><th>Product</th><th>Current stock</th><th>Minimum</th><th>Stock value</th><th>Status</th><th class="num">Actions</th></tr></thead><tbody>' +
        (rows.length ? rows.map((p) => { const s = stockStatus(p); return "<tr><td>" + esc(p.name) + '</td><td class="tabular">' + p.stock + ' pc</td><td class="tabular">' + p.min + ' pc</td><td class="tabular">' + mvr(p.stock * p.cost) + "</td><td>" + (s === "out" ? '<span class="badge badge-destructive">Out of stock</span>' : s === "low" ? '<span class="badge badge-warning">Low</span>' : '<span class="badge badge-secondary">OK</span>') + '</td><td class="num"><button class="btn btn-outline btn-sm" data-action="adjust" data-pid="' + p.id + '">Adjust</button></td></tr>'; }).join("") : '<tr><td colspan="6"><div class="empty">No products match this filter</div></td></tr>') +
      "</tbody></table></div></div>" +
      '<div class="card"><div class="card-head"><h3 class="card-title">Stock movements</h3></div><div class="card-body flush table-wrap"><table class="table"><thead><tr><th>Date</th><th>Product</th><th>Type</th><th>Change</th><th>Resulting stock</th><th>Reason</th><th>By</th></tr></thead><tbody>' +
        moves.map((mv) => "<tr><td>" + fmtDate(mv.ts) + " " + fmtTime(mv.ts) + "</td><td>" + esc(product(mv.pid).name) + '</td><td><span class="badge badge-outline">' + esc(MOVE_LABEL[mv.type] || mv.type) + '</span></td><td class="tabular" style="color:hsl(var(--' + (mv.change < 0 ? "destructive" : "success") + '))">' + (mv.change > 0 ? "+" : "") + mv.change + '</td><td class="tabular">' + mv.result + "</td><td>" + esc(mv.reason) + "</td><td>" + esc(STAFF[mv.by] ? STAFF[mv.by].name : mv.by) + "</td></tr>").join("") +
      "</tbody></table></div></div></div>";
  }
  function openAdjust(pid) {
    const tracked = S.products.filter((p) => p.track);
    const m = openModal("Adjust stock", '<div class="stack"><div class="field"><label class="label" for="adj-p">Product</label><select id="adj-p" class="select">' + tracked.map((p) => '<option value="' + p.id + '"' + (p.id === pid ? " selected" : "") + ">" + esc(p.name) + " (" + p.stock + " in stock)</option>").join("") + "</select></div>" +
      '<div class="row2"><div class="field"><label class="label" for="adj-t">Type</label><select id="adj-t" class="select">' + [["purchase", "Stock received"], ["adjustment", "Adjustment"], ["damaged", "Damaged"], ["wasted", "Wasted"], ["returned", "Returned"], ["manual_correction", "Manual correction"]].map(([v, l]) => '<option value="' + v + '">' + l + "</option>").join("") + "</select></div>" +
      '<div class="field"><label class="label" for="adj-q">Quantity</label><div style="display:flex;gap:6px"><button type="button" class="btn btn-outline btn-icon" style="height:40px;width:40px" data-dir="-1" aria-label="Decrease">' + icon("minus", "ico-sm") + '</button><input id="adj-q" class="input" type="number" step="1" value="10" style="text-align:center" /><button type="button" class="btn btn-outline btn-icon" style="height:40px;width:40px" data-dir="1" aria-label="Increase">' + icon("plus", "ico-sm") + "</button></div></div></div>" +
      '<p class="muted" style="margin:0;font-size:12px" id="adj-hint"></p>' +
      '<div class="field"><label class="label" for="adj-r">Reason</label><input id="adj-r" class="input" placeholder="e.g. Morning bakery delivery" /></div></div>' +
      '<div class="foot"><button class="btn btn-outline" data-close>Cancel</button><button class="btn" data-ok>Save adjustment</button></div>', { focus: "#adj-q" });
    const neg = { damaged: true, wasted: true };
    const hint = () => {
      const p = product($("#adj-p", m).value), q = Math.abs(parseInt($("#adj-q", m).value, 10) || 0), t = $("#adj-t", m).value;
      const d = t === "adjustment" || t === "manual_correction" ? parseInt($("#adj-q", m).value, 10) || 0 : neg[t] ? -q : q;
      $("#adj-hint", m).textContent = "Stock will go from " + p.stock + " to " + Math.max(0, p.stock + d) + ".";
      return { p, d };
    };
    ["#adj-p", "#adj-t", "#adj-q"].forEach((s) => $(s, m).addEventListener("input", hint));
    $$("[data-dir]", m).forEach((b) => b.addEventListener("click", () => { const i = $("#adj-q", m); i.value = (parseInt(i.value, 10) || 0) + Number(b.dataset.dir); hint(); }));
    hint();
    $("[data-ok]", m).addEventListener("click", () => {
      const { p, d } = hint(), reason = $("#adj-r", m).value.trim();
      if (!d) { toast("Enter a quantity.", "error"); return; }
      if (!reason) { toast("A reason is required for every stock change.", "error"); $("#adj-r", m).focus(); return; }
      p.stock = Math.max(0, p.stock + d);
      S.moves.push({ ts: Date.now(), pid: p.id, type: $("#adj-t", m).value, change: d, result: p.stock, reason, by: me() });
      mark("stock");
      save(); closeModal(); toast("Stock updated — " + p.name + " now " + p.stock + "."); render();
    });
  }

  /* =========================================================================
     Reports
     ========================================================================= */
  let lastTable = null; // rows of the table on screen, for CSV export
  const rep = { preset: "7d", from: "", to: "", tab: "sales" };
  function repRange() {
    const t0 = startOfDay(0);
    if (rep.preset === "today") return [t0, t0 + DAY];
    if (rep.preset === "yesterday") return [t0 - DAY, t0];
    if (rep.preset === "30d") return [startOfDay(29), t0 + DAY];
    if (rep.preset === "custom" && rep.from && rep.to) return [new Date(rep.from + "T00:00:00").getTime(), new Date(rep.to + "T23:59:59").getTime() + 1];
    return [startOfDay(6), t0 + DAY];
  }
  function reportData() {
    const [a, b] = repRange();
    const all = S.orders.filter((o) => o.ts >= a && o.ts < b), os = all.filter((o) => !o.voided), voided = all.filter((o) => o.voided);
    const byDay = [];
    for (let d = startOfDay(0, a); d < b; d += DAY) { const x = os.filter((o) => o.ts >= d && o.ts < d + DAY); byDay.push({ d, orders: x.length, total: sum(x, (o) => o.total) }); if (byDay.length > 62) break; }
    const prod = {}, cat = {}, pay = {};
    os.forEach((o) => {
      o.lines.forEach((l) => {
        const p = product(l.productId), c = category(p.cat).name;
        prod[p.id] = prod[p.id] || { name: p.name, cat: c, qty: 0, rev: 0, cost: 0 };
        prod[p.id].qty += l.quantity; prod[p.id].rev += l.lineTotal; prod[p.id].cost += p.cost * l.quantity;
        cat[c] = cat[c] || { name: c, qty: 0, rev: 0 }; cat[c].qty += l.quantity; cat[c].rev += l.lineTotal;
      });
      const n = methodName(o.pay.method); pay[n] = pay[n] || { name: n, count: 0, amt: 0 }; pay[n].count++; pay[n].amt += o.total;
    });
    const gross = sum(os, (o) => o.subtotal), disc = sum(os, (o) => o.discount), net = sum(os, (o) => o.total);
    return { os, voided, byDay, gross, disc, net, prod: Object.values(prod).sort((x, y) => y.rev - x.rev), cat: Object.values(cat).sort((x, y) => y.rev - x.rev), pay: Object.values(pay).sort((x, y) => y.amt - x.amt) };
  }
  function reportsView() {
    lastTable = null;
    const R = reportData();
    const tabs = [["sales", "Sales"], ["products", "Products"], ["categories", "Categories"], ["payments", "Payments"], ["inventory", "Inventory"]];
    const presets = [["today", "Today"], ["yesterday", "Yesterday"], ["7d", "Last 7 days"], ["30d", "Last 30 days"]];
    let body = "";
    if (rep.tab === "sales") {
      body = '<div class="grid g6">' + stat("Gross sales", mvr(R.gross), "trending-up") + stat("Discounts", mvr(R.disc)) + stat("Voided bills", String(R.voided.length)) + stat("Net sales", mvr(R.net), "", "success") + stat("Orders", String(R.os.length)) + stat("Avg order value", mvr(R.os.length ? R.net / R.os.length : 0)) + "</div>" +
        (R.byDay.length > 1 ? '<div class="card"><div class="card-head"><h3 class="card-title">Net sales by day</h3></div><div class="card-body">' + chartSlot("repSales", R.byDay.map((d) => ({ label: R.byDay.length > 10 ? String(new Date(d.d).getDate()) : fmtDay(d.d), full: fmtDate(d.d), value: d.total })), (v, s) => (s ? "MVR " + shortNum(v) : mvr(v)), "Net sales by day") + "</div></div>" : "") +
        table(["Date", "Orders", "Total"], R.byDay.slice().reverse().map((d) => [fmtDate(d.d), d.orders, mvr(d.total)]), [0, 1, 1]);
    } else if (rep.tab === "products") {
      body = table(["Product", "Category", "Qty sold", "Revenue", "Est. cost", "Est. profit"], R.prod.map((p) => [p.name, p.cat, p.qty, mvr(p.rev), mvr(p.cost), mvr(p.rev - p.cost)]), [0, 0, 1, 1, 1, 1]) +
        '<p class="muted" style="margin:0;font-size:12px">Profit is an estimate using each product\'s current cost price.</p>';
    } else if (rep.tab === "categories") {
      body = '<div class="card"><div class="card-body" style="padding-top:20px">' + hbars(R.cat.map((c) => ({ name: c.name, value: round2(c.rev) })), mvr) + "</div></div>" + table(["Category", "Qty sold", "Revenue"], R.cat.map((c) => [c.name, c.qty, mvr(c.rev)]), [0, 1, 1]);
    } else if (rep.tab === "payments") {
      body = '<div class="card"><div class="card-body" style="padding-top:20px">' + hbars(R.pay.map((p) => ({ name: p.name, value: round2(p.amt) })), mvr) + "</div></div>" + table(["Payment method", "Count", "Amount"], R.pay.map((p) => [p.name, p.count, mvr(p.amt)]), [0, 1, 1]);
    } else {
      const tr = S.products.filter((p) => p.track);
      body = '<div class="grid g3">' + stat("Total stock value", mvr(sum(tr, (p) => p.stock * p.cost)), "boxes") + stat("Low stock items", String(tr.filter((p) => stockStatus(p) === "low").length), "", "warning") + stat("Out of stock items", String(tr.filter((p) => stockStatus(p) === "out").length), "", "destructive") + "</div>" +
        table(["Product", "Current stock", "Minimum", "Cost price", "Stock value"], tr.map((p) => [p.name, p.stock, p.min, mvr(p.cost), mvr(p.stock * p.cost)]), [0, 1, 1, 1, 1]);
    }
    return '<div class="page">' + pageHead("Reports", "Sales, products, payments and stock — for any date range.", '<button class="btn btn-outline" data-action="csv">' + icon("download", "ico-sm") + "Export CSV</button>") +
      '<div class="card"><div class="card-body" style="padding-top:16px;display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;justify-content:space-between">' +
        '<div class="presets">' + presets.map(([v, l]) => '<button class="btn btn-sm ' + (rep.preset === v ? "" : "btn-outline") + '" data-action="preset" data-v="' + v + '">' + l + "</button>").join("") + "</div>" +
        '<div style="display:flex;gap:8px;align-items:flex-end"><div class="field"><label class="label label-xs">From</label><input class="input" type="date" data-rep="from" value="' + rep.from + '" /></div><div class="field"><label class="label label-xs">To</label><input class="input" type="date" data-rep="to" value="' + rep.to + '" /></div></div>' +
      "</div></div>" +
      '<div class="tabs" role="tablist">' + tabs.map(([v, l]) => '<button class="tab" role="tab" aria-selected="' + (rep.tab === v) + '" data-action="tab" data-v="' + v + '">' + l + "</button>").join("") + "</div>" +
      body + "</div>";
  }
  function table(head, rows, numCols) {
    if (!rows.length) return '<div class="card"><div class="empty">' + icon("chart-column") + "<div>No data in this range</div></div></div>";
    lastTable = { head, rows };
    return '<div class="card"><div class="card-body flush table-wrap"><table class="table"><thead><tr>' + head.map((h, i) => "<th" + (numCols[i] ? ' class="num"' : "") + ">" + esc(h) + "</th>").join("") + "</tr></thead><tbody>" +
      rows.map((r) => "<tr>" + r.map((c, i) => "<td" + (numCols[i] ? ' class="num"' : "") + ">" + esc(c) + "</td>").join("") + "</tr>").join("") + "</tbody></table></div></div>";
  }
  function exportCsv() {
    if (!lastTable) { toast("Nothing to export in this range.", "error"); return; }
    const q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    const csv = [lastTable.head].concat(lastTable.rows).map((r) => r.map(q).join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "minikart-demo-" + rep.tab + "-report.csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast("CSV downloaded.");
  }

  /* =========================================================================
     Mobile "More" menu
     ========================================================================= */
  function closeMore() { const m = $(".more-menu"); if (m) m.remove(); }
  function toggleMore() {
    if ($(".more-menu")) { closeMore(); return; }
    const items = NAV.filter((n) => n.roles.includes(S.role) && !n.mobile);
    const el = document.createElement("div");
    el.className = "more-menu";
    el.innerHTML = items.map((n) => '<a href="#/' + n.id + '">' + icon(n.icon) + esc(n.label) + (n.demo ? "" : '<span class="muted" style="margin-left:auto">' + icon("lock", "ico-xs") + "</span>") + "</a>").join("");
    document.body.appendChild(el);
  }

  /* =========================================================================
     Global event delegation
     ========================================================================= */
  function onClick(e) {
    const row = e.target.closest("tr[data-href]");
    if (row && !e.target.closest("a,button")) { location.hash = row.dataset.href; return; }
    if (!e.target.closest(".more-menu") && !e.target.closest('[data-action="more"]')) closeMore();
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const a = el.dataset.action;
    switch (a) {
      case "role": {
        if (S.role === el.dataset.role) return;
        S.role = el.dataset.role; save(); render();
        toast("Now viewing as " + (isManager() ? "Manager — " : "Cashier — ") + STAFF[me()].name, "info");
        break;
      }
      case "theme": {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        try { localStorage.setItem("mk-demo-theme", next); } catch (err) { /* ignore */ }
        renderShell(); drawCharts();
        break;
      }
      case "reset-demo":
        confirmDialog("Reset the demo?", "This clears your sales, held orders and changes, and restores the starting sample data.", "Reset demo", true).then((ok) => {
          if (!ok) return;
          const role = S.role; S = seed(); S.role = role; save(); renderGuide();
          if (route().name === "dashboard") render(); else go("dashboard");
          toast("Demo reset.", "info");
        });
        break;
      case "guide-toggle": S.guide.collapsed = !S.guide.collapsed; save(); renderGuide(); break;
      case "more": toggleMore(); break;
      case "add": addToCart(el.dataset.pid); break;
      case "cat": ui.cat = el.dataset.cat || null; renderChips(); renderGrid(); break;
      case "qty": changeQty(el.dataset.line, Number(el.dataset.d)); break;
      case "remove-line": pos().cart = pos().cart.filter((i) => i.lineId !== el.dataset.line); save(); renderCart(); break;
      case "edit-line": openLineEdit(el.dataset.line); break;
      case "new-order": resetOrder(); break;
      case "order-discount": openOrderDiscount(); break;
      case "hold": holdOrder(); break;
      case "held": openHeld(); break;
      case "pay": openPayment(); break;
      case "open-sheet": sheet(true); break;
      case "close-sheet": sheet(false); break;
      case "void": openVoid(el.dataset.id); break;
      case "approve-void": reviewVoid(el.dataset.id, true); break;
      case "reject-void": reviewVoid(el.dataset.id, false); break;
      case "receipt": { const o = S.orders.find((x) => x.id === el.dataset.id); if (o) openReceipt(o, false); break; }
      case "clear-filters": Object.assign(of, { from: "", to: "", no: "", cashier: "all", method: "all", type: "all" }); render(); break;
      case "adjust": openAdjust(el.dataset.pid); break;
      case "preset": rep.preset = el.dataset.v; rep.from = rep.to = ""; render(); break;
      case "tab": rep.tab = el.dataset.v; render(); break;
      case "csv": exportCsv(); break;
    }
  }
  function onChange(e) {
    const t = e.target;
    if (t.dataset.role === "otype") { pos().type = t.value; save(); }
    if (t.dataset.actionChange === "inv-filter") { invFilter = t.value; render(); }
    if (t.dataset.rep) { rep[t.dataset.rep] = t.value; if (rep.from && rep.to) { rep.preset = "custom"; render(); } }
  }
  function onInput(e) {
    if (e.target.dataset.role === "notes") { pos().notes = e.target.value; save(); }
  }

  /* =========================================================================
     Boot
     ========================================================================= */
  function boot() {
    S = load();
    save();
    $$("[data-icon]").forEach((el) => { el.outerHTML = icon(el.dataset.icon, "ico-sm"); });
    initModal();
    document.addEventListener("click", onClick);
    document.addEventListener("change", onChange);
    document.addEventListener("input", onInput);
    window.addEventListener("hashchange", () => { render(); const v = $("#view"); if (v) { window.scrollTo(0, 0); } });
    let rt = null;
    window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(drawCharts, 120); });
    window.matchMedia("(min-width: 768px)").addEventListener("change", renderGuide);
    tickClock(); setInterval(tickClock, 30000);
    if (!location.hash) history.replaceState(null, "", "#/dashboard");
    render();
    renderGuide();
    if (window.matchMedia("(max-width: 767px)").matches && !S.guide.touched) { S.guide.collapsed = true; S.guide.touched = true; save(); renderGuide(); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
