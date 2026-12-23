{
const CV = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const C = {}; function readColours() { Object.assign(C, { text: CV("--text"), muted: CV("--muted"), faint: CV("--faint"), ground: CV("--ground"), panel: CV("--panel"), iconbg: CV("--iconbg"), you: CV("--you"), hot: CV("--hot") }); }
readColours();
const DATA = JSON.parse(document.getElementById("vl-data").textContent), ICONS = (document.querySelector('script[src*="journey.js"]') || {}).src ? document.querySelector('script[src*="journey.js"]').src.replace(/journey\.js.*$/, "icons/") : DATA.base + "assets/icons/";
const D = DATA.tools, TAX = DATA.tax.groups, ORDER = ["bots", "agents", "builders", "pro", "hosting"];
const SCOL = { bots: "#C08FE8", agents: "#8E7CF0", builders: "#5E8FE8", pro: "#4FB3BF", hosting: C.muted };
const LCOL = ["#34A86F", "#8DBF4E", "#E0A23B", "#E8784E", "#E3565C"], NR = "#5B6370";
const LEVELS = ["Everything comes with you", "One exit closed", "Two exits closed", "Three exits closed", "Nothing comes with you"];
const EX = ["Code", "Data", "Hosting", "AI"], ST = { o: ["Open", "#34A86F", "✓"], c: ["Closed", "#E3565C", "✕"], n: ["Doesn't apply", "#5B6370", "–"], u: ["Not checked", "#9AA2AE", "?"] };
const CTRL = ["Open source", "Self-host", "Your AI key", "Git"];
const G = Object.fromEntries(TAX.map(g => [g.id, g])), subName = (g, s) => (G[g].subs.find(x => x.id === s) || {}).name, subAbout = (g, s) => (G[g].subs.find(x => x.id === s) || {}).about || "";
const LAB = DATA.tax.label_about || {};
const EXQ = ["Can you take the full source code out, to run or edit it elsewhere?", "Can you export your data (database, files, users) in a form you can use elsewhere?", "Can the app run somewhere other than this vendor's platform?", "Do the app's AI features run on a provider you choose, or only through this vendor?"];
const KEYS_Q = "Keys you hold: open source, self-host, your own AI key and Git. Each one is a way to keep control if the vendor changes.";
const svg = document.getElementById("svg"), fig = document.getElementById("fig"), tip = document.getElementById("tip");
const NS = "http://www.w3.org/2000/svg", el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const lvOf = d => d.l == null ? 6 : d.l, lcol = d => d.l ? LCOL[d.l - 1] : NR;
const initials = n => n.replace(/\(.*?\)/g, "").split(/[\s.\-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let glossOpen = false, names = (() => { try { const v = localStorage.getItem("vl-names"); if (v) return v === "1"; } catch (err) { /* storage blocked */ } return innerWidth >= 380; })(), pending = null, stage = "all", sub = null, picks = new Set(), query = "", view = "cards", sortKey = "l", sortDir = 1;

const norm = x => (x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
D.forEach(d => { d._n = norm(d.n); d._h = norm([d.n, d.s, G[d.g].name, subName(d.g, d.b), d.all.join(" "), d.p, d.u.replace(/^https?:\/\/(www\.)?/, "")].join(" ")); });
const toks = () => norm(query).split(/\s+/).filter(Boolean);
function score(d, tk) {
  let sc = 0;
  for (const t of tk) {
    if (!d._h.includes(t)) return 0;
    sc += d._n.startsWith(t) ? 60 : new RegExp("(^|[\\s(.-])" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(d._n) ? 40 : d._n.includes(t) ? 25 : norm(subName(d.g, d.b) + " " + G[d.g].name + " " + d.all.join(" ")).includes(t) ? 12 : 2;
  }
  return sc;
}
function inScope(d) { return (stage === "all" || d.g === stage) && (!sub || d.b === sub); }
function passes(d) {
  for (const p of picks) {
    if (p.startsWith("exit:")) { if (d.e[+p.slice(5)] !== "o") return false; }
    else if (p.startsWith("lv:")) { if (d.l == null || d.l > +p.slice(3)) return false; }
    else if (!d.all.includes(p)) return false;
  }
  if (query && !score(d, toks())) return false;
  return true;
}
const matches = d => inScope(d) && passes(d);

/* icons */
function logo(d, cls) {
  if (d.i) { const im = h("img"); im.src = ICONS + d.s + ".png"; im.alt = ""; im.loading = "lazy"; if (cls) im.className = cls; return im; }
  const m = h("span", "mg", initials(d.n)); return m;
}
function icon(g, d, r) {
  el("circle", { r: r + 1, fill: C.iconbg, class: "ring", stroke: lcol(d), "stroke-width": Math.max(2, r * .22) }, g);
  if (d.i) el("circle", { r: r * .8, fill: "#F2EEE4" }, g);
  if (d.i) el("image", { href: ICONS + d.s + ".png", x: -r * .78, y: -r * .78, width: r * 1.56, height: r * 1.56, "clip-path": "url(#cc)", preserveAspectRatio: "xMidYMid slice" }, g);
  else { const t = el("text", { "text-anchor": "middle", dy: ".35em", fill: C.text, "font-size": Math.max(6, r * .72), "font-weight": 700, class: "mono" }, g); t.textContent = initials(d.n); }
  if (d.t) { const b = el("g", { transform: `translate(${r * .78} ${-r * .78})` }, g), br = Math.max(5, r * .5); el("circle", { r: br, fill: "#E3565C", stroke: C.ground, "stroke-width": 1.5 }, b);
    const x = el("text", { "text-anchor": "middle", dy: ".36em", fill: "#fff", "font-size": br * 1.5, "font-weight": 700 }, b); x.textContent = "!"; }
}

/* tooltip, panel */
function showTip(d, ev) {
  tip.textContent = ""; tip.append(h("b", "", d.n), h("span", "", (d.l ? `Level ${d.l} of 5` : "Not rated") + " · " + G[d.g].name + " › " + subName(d.g, d.b)));
  const ex = h("div", "ex"); d.e.split("").forEach((c, i) => { const x = h("span", "", EX[i] + " " + ST[c][2]); x.style.color = ST[c][1]; ex.append(x); });
  tip.append(ex); tip.style.opacity = 1; moveTip(ev);
}
function moveTip(ev) { tip.style.left = Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 8) + "px"; tip.style.top = (ev.clientY + 16) + "px"; }
const panel = document.getElementById("panel"), pbody = document.getElementById("pbody");
function openPanel(d) {
  pbody.textContent = ""; tip.style.opacity = 0;
  const ph = h("div", "ph"); ph.append(logo(d), h("h2", "", d.n));
  pbody.append(h("div", "k", G[d.g].name + " › " + subName(d.g, d.b)), ph);
  if (subAbout(d.g, d.b)) pbody.append(h("p", "pabout", subAbout(d.g, d.b)));
  const big = h("div", "big", d.l ? `Level ${d.l} of 5` : "Not rated yet"); big.style.color = lcol(d); pbody.append(big, h("div", "k", d.l ? LEVELS[d.l - 1] : "Two or more exits not checked"));
  if (d.t) { const bx = h("div", "trapbox"); bx.append(h("div", "k", "Lock-in trap"), h("b", "", d.t.title)); const tu = h("ul"); d.t.points.forEach(x => tu.append(h("li", "", x))); bx.append(tu);
    if (d.t.route_level) { const via = D.find(x => x.s === d.t.via); bx.append(h("p", "tl", `On this route: level ${d.t.route_level} of 5` + (via ? ` (via ${via.n})` : ""))); }
    bx.append(h("p", "", "How to avoid it: " + d.t.avoid)); pbody.append(bx); }
  pbody.append(h("div", "k", "The four exits"));
  const ul = h("ul", "exits"); d.e.split("").forEach((c, i) => { const li = h("li"), top = h("div", "row"); const b = h("b", "", ST[c][0]); b.style.color = ST[c][1]; top.append(h("span", "", EX[i]), b); li.append(top, h("small", "", EXQ[i])); ul.append(li); }); pbody.append(ul);
  if (d.all.length) { const l = h("ul", "labdefs"); d.all.forEach(x => { const li = h("li"); li.append(h("b", "", x), " " + (LAB[x] || "")); l.append(li); }); pbody.append(h("div", "k", "Labels"), l); }
  if (d.p) pbody.append(h("p", "", d.p));
  if (d.w.length) { pbody.append(h("div", "k", "Works with")); const u = h("ul"); d.w.forEach(x => u.append(h("li", "", x))); pbody.append(u); }
  if (d.m) pbody.append(h("p", "", "Easiest move: " + d.m));
  if (d.u) { const a = h("a", "visit", "Visit " + d.u.replace(/^https?:\/\//, "").replace(/\/$/, "") + " ↗"); a.href = d.u; a.target = "_blank"; a.rel = "noopener"; pbody.append(a); }
  panel.classList.add("on"); document.getElementById("close").focus();
  const want = d.g + "/" + d.b + "/" + d.s; if (location.hash.slice(1) !== want) history.replaceState(null, "", "#" + want);
}
function closePanel() { if (!panel.classList.contains("on")) return; panel.classList.remove("on"); if (sub) history.replaceState(null, "", "#" + stage + "/" + sub); }
document.getElementById("close").onclick = closePanel;
addEventListener("keydown", e => { if (e.key === "Escape") closePanel(); });
function mark(g, d) {
  g.classList.add("mark"); g.dataset.s = d.s; g.setAttribute("tabindex", "0"); g.setAttribute("role", "button");
  g.setAttribute("aria-label", `${d.n}. ${d.l ? "Lock-in level " + d.l : "Not rated"}.`);
  g.addEventListener("pointerenter", ev => { if (ev.pointerType === "mouse") showTip(d, ev); }); g.addEventListener("pointermove", moveTip); g.addEventListener("pointerleave", () => tip.style.opacity = 0);
  const act = ev => { ev.stopPropagation(); if (sub === d.b && stage === d.g) openPanel(d); else { pending = d.s; go(d.g + "/" + d.b); } };
  g.addEventListener("click", act); g.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); act(ev); } });
}
function place(g, x, y, i, cx, cy) {
  const to = `translate(${x}px, ${y}px)`;
  if (reduce) { g.style.transform = to; return; }
  g.classList.add("fly"); g.style.transform = `translate(${cx}px, ${cy}px)`; g.style.transitionDelay = `${Math.min(i * 3, 400)}ms, 0ms`;
  requestAnimationFrame(() => requestAnimationFrame(() => { g.style.transform = to; }));
}
const txt = (p, a, s) => { const t = el("text", a, p); t.textContent = s; return t; };
function curved(p, id, r, a0, a1, flip, label, col, fs) {
  const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0, s = flip ? a1 : a0, e = flip ? a0 : a1;
  el("path", { id, d: `M${Math.cos(s) * r} ${Math.sin(s) * r}A${r} ${r} 0 ${large} ${flip ? 0 : 1} ${Math.cos(e) * r} ${Math.sin(e) * r}`, fill: "none" }, p);
  const t = el("text", { class: "slabel", fill: col, "font-size": fs, dy: flip ? fs * .8 : 0 }, p); const tp = el("textPath", { href: "#" + id, startOffset: "50%", "text-anchor": "middle" }, t); tp.textContent = label;
}
function zoneGroup(p, label, to, about) {
  const g = el("g", { class: "zg", tabindex: "0", role: "link", "aria-label": "Open " + label + (about ? ". " + about : "") }, p);
  if (about) el("title", {}, g).textContent = label + ": " + about;
  g.addEventListener("click", () => go(to)); g.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); go(to); } });
  return g;
}
function pill(layer, zg, x, y, label, col, phone, W0, W1) {
  const fs = phone ? 11 : 12.5, w = label.length * fs * .62 + (phone ? 26 : 32), hgt = phone ? 26 : 30;
  x = Math.max(W0 + w / 2 + 2, Math.min(W1 - w / 2 - 2, x));
  const pg = el("g", { class: "pill", transform: `translate(${x} ${y})`, "aria-hidden": "true" }, layer);
  pg.addEventListener("click", () => zg.dispatchEvent(new Event("click")));
  pg.addEventListener("pointerenter", () => zg.classList.add("hot")); pg.addEventListener("pointerleave", () => zg.classList.remove("hot"));
  zg.addEventListener("pointerenter", () => pg.classList.add("hot")); zg.addEventListener("pointerleave", () => pg.classList.remove("hot"));
  zg.addEventListener("focus", () => pg.classList.add("hot")); zg.addEventListener("blur", () => pg.classList.remove("hot"));
  el("rect", { x: -w / 2, y: -hgt / 2, width: w, height: hgt, rx: hgt / 2, fill: C.panel, stroke: col, "stroke-width": 1.5 }, pg);
  const t = el("text", { "text-anchor": "middle", dy: ".35em", fill: C.text, "font-size": fs }, pg); t.textContent = label + "  ›";
  return { x0: x - w / 2, x1: x + w / 2, y0: y - hgt / 2, y1: y + hgt / 2 };
}
function sun(p, r, phone) {
  const g = el("g", {}, p); el("circle", { r, fill: "#FDB913", stroke: C.hot, "stroke-width": 1.5 }, g);
  txt(g, { "text-anchor": "middle", y: -2, fill: "#241A00", "font-weight": 700, "font-size": phone ? 10 : 13 }, "Your");
  txt(g, { "text-anchor": "middle", y: phone ? 10 : 14, fill: "#241A00", "font-weight": 700, "font-size": phone ? 10 : 13 }, "project");
}

/* level 1: orbit of stages around your project */
function orbitAll(W, H) {
  const phone = W < 560, cx = W / 2, cy = H / 2 + 16, R = Math.min(W, H - 32) / 2 - (phone ? 28 : 52);
  const rr = l => R * (.3 + .135 * (l - 1)), root = el("g", { transform: `translate(${cx} ${cy})` }, svg);
  const n = ORDER.map(g => D.filter(d => d.g === g).length), w = n.map(x => Math.max(x, 16)), tot = w.reduce((a, b) => a + b), GAP = phone ? .07 : .06;
  const rn = Math.max(phone ? 5.5 : 8, Math.min(13, R / 30));
  let a0 = -Math.PI / 2 - w[0] / tot * Math.PI * 1.1; const pills = [];
  const sunL = el("g", {}, root);  /* drawn first so tool icons always sit on top of it */
  /* level bands: a soft tint per lock-in level, with a clear dashed line through each */
  const edge = l => l <= 0 ? rr(1) - (rr(2) - rr(1)) / 2 : l >= 5 ? R : (rr(l) + rr(l + 1)) / 2;
  for (let l = 1; l <= 5; l++) { const ro = edge(l), ri = edge(l - 1);
    el("path", { d: `M${ro} 0A${ro} ${ro} 0 1 0 ${-ro} 0A${ro} ${ro} 0 1 0 ${ro} 0ZM${ri} 0A${ri} ${ri} 0 1 1 ${-ri} 0A${ri} ${ri} 0 1 1 ${ri} 0Z`, fill: LCOL[l - 1], "fill-opacity": l % 2 ? .075 : .045, "fill-rule": "evenodd", "pointer-events": "none" }, root);
    el("circle", { r: ro, fill: "none", stroke: C.text, "stroke-opacity": .1, "pointer-events": "none" }, root); }
  for (let l = 1; l <= 5; l++) { el("circle", { r: rr(l), fill: "none", stroke: LCOL[l - 1], "stroke-opacity": .45, "stroke-width": 1.2, "stroke-dasharray": "3 5", "pointer-events": "none" }, root);
    txt(root, { x: Math.cos(a0) * rr(l), y: Math.sin(a0) * rr(l), dy: ".35em", "text-anchor": "middle", fill: LCOL[l - 1], "font-size": phone ? 9 : 11, "font-weight": 700, class: "mono" }, l); }
  ORDER.forEach((gid, k) => {
    const span = w[k] / tot * Math.PI * 2, sA = a0 + GAP / 2, eA = a0 + span - GAP / 2; a0 += span;
    const g = zoneGroup(root, G[gid].name, gid, G[gid].about), col = SCOL[gid], large = eA - sA > Math.PI ? 1 : 0, r0 = rr(1) - R * .1;
    const z = el("path", { class: "zone", d: `M${Math.cos(sA) * R} ${Math.sin(sA) * R}A${R} ${R} 0 ${large} 1 ${Math.cos(eA) * R} ${Math.sin(eA) * R}L${Math.cos(eA) * r0} ${Math.sin(eA) * r0}A${r0} ${r0} 0 ${large} 0 ${Math.cos(sA) * r0} ${Math.sin(sA) * r0}z`, fill: col, "fill-opacity": .05, stroke: col, "stroke-opacity": .3 }, g);
    const mid = (sA + eA) / 2; pills.push([g, Math.cos(mid) * (R + (phone ? 4 : 10)), Math.sin(mid) * (R + (phone ? 4 : 10)), G[gid].name + " " + n[k], col]);
    const items = D.filter(d => d.g === gid);
    for (let l = 1; l <= 6; l++) {
      const cell = items.filter(d => lvOf(d) === l).sort((a, b) => a.b.localeCompare(b.b) || a.n.localeCompare(b.n)); if (!cell.length) continue;
      const r = l === 6 ? R * .985 : rr(l), per = Math.max(1, Math.floor((eA - sA) * r / (rn * 2 + 3)));
      cell.forEach((d, i) => {
        const row = Math.floor(i / per), inRow = Math.min(per, cell.length - row * per), j = i % per;
        const rad = l === 1 ? r + row * (rn * 2 + 3) : r + (row ? (row % 2 ? 1 : -1) * Math.ceil(row / 2) * (rn * 2 + 3) : 0), a = sA + (eA - sA) * (j + .5) / inRow;
        const gm = el("g", {}, root); icon(gm, d, rn); mark(gm, d); place(gm, Math.cos(a) * rad, Math.sin(a) * rad, i + k * 20, 0, 0);
      });
    }
  });
  const sunR = Math.min(rr(1) * .5, rr(1) - rn - (phone ? 10 : 16)); sun(sunL, sunR, phone);
  const top = el("g", {}, root); pills.forEach(([g, x, y, lab, col]) => pill(top, g, x, y, lab, col, phone, -W / 2, W / 2));
}

/* level 2: one stage as a hemicycle of its types */
function hemi(W, H) {
  const phone = W < 560, items = D.filter(d => d.g === stage), subs = G[stage].subs.filter(s => items.some(d => d.b === s.id));
  const sorted = items.slice().sort((a, b) => subs.findIndex(s => s.id === a.b) - subs.findIndex(s => s.id === b.b) || lvOf(a) - lvOf(b) || a.n.localeCompare(b.n));
  const N = sorted.length, rows = N <= 14 ? 1 : N <= 32 ? 2 : N <= 54 ? 3 : 4;
  const CX = W / 2, CY = Math.min(H - 46, W / 2 + 90), rOut = Math.min(W / 2 - (phone ? 40 : 70), CY - (phone ? 96 : 110)), rIn = rows === 1 ? rOut : rOut * (rows === 2 ? .7 : rows === 3 ? .55 : .45);
  const radii = [...Array(rows)].map((_, i) => rows === 1 ? rOut : rIn + (rOut - rIn) * i / (rows - 1)), sum = radii.reduce((a, b) => a + b);
  const counts = radii.map(r => Math.max(1, Math.round(N * r / sum))); counts[rows - 1] += N - counts.reduce((a, b) => a + b);
  const P = []; radii.forEach((r, i) => { for (let k = 0; k < counts[i]; k++) { const a = Math.PI - Math.PI * (k + .5) / counts[i]; P.push({ x: CX + Math.cos(a) * r, y: CY - Math.sin(a) * r, a, r }); } });
  P.sort((u, v) => v.a - u.a || u.r - v.r);
  const gap = rows > 1 ? (rOut - rIn) / (rows - 1) : 40, arcStep = Math.PI * rOut / counts[rows - 1];
  const rs = Math.max(phone ? 7 : 9, Math.min(phone ? 15 : 22, gap * .42, arcStep * .42));
  const root = el("g", {}, svg), pq = [];
  let i0 = 0;
  subs.forEach(s => {
    const n = sorted.filter(d => d.b === s.id).length, a1 = P[i0].a, a2 = P[i0 + n - 1].a, pa = Math.max(a1, a2) + Math.min(.06, (Math.PI / N) * .45), pb = Math.min(a1, a2) - Math.min(.06, (Math.PI / N) * .45);
    const ri = rIn - rs - 12, ro = rOut + rs + 10, col = SCOL[stage], g = zoneGroup(root, s.name, stage + "/" + s.id, s.about), X = (r, a) => CX + Math.cos(a) * r, Y = (r, a) => CY - Math.sin(a) * r;
    const z = el("path", { class: "zone", d: `M${X(ri, pa)} ${Y(ri, pa)}L${X(ro, pa)} ${Y(ro, pa)}A${ro} ${ro} 0 0 1 ${X(ro, pb)} ${Y(ro, pb)}L${X(ri, pb)} ${Y(ri, pb)}A${ri} ${ri} 0 0 0 ${X(ri, pa)} ${Y(ri, pa)}z`, fill: col, "fill-opacity": .05, stroke: col, "stroke-opacity": .3 }, g);
    const am = (pa + pb) / 2; pq.push([g, X(ro + 18, am), Y(ro + 18, am), s.name + " " + n, col, am]);
    i0 += n;
  });
  const marksL = el("g", {}, root), namesL = el("g", { "pointer-events": "none" }, root);
  sorted.forEach((d, i) => {
    const p = P[i], g = el("g", {}, marksL); icon(g, d, rs); mark(g, d); place(g, p.x, p.y, i, CX, CY);
    if (rows === 1 && names) { const deg = -p.a * 180 / Math.PI, left = Math.cos(p.a) < 0; const t = txt(namesL, { "font-size": phone ? 10 : 12.5, fill: C.text, class: "nm", "text-anchor": left ? "start" : "end", transform: `translate(${CX} ${CY}) rotate(${deg + (left ? 180 : 0)}) translate(${left ? -(rOut - rs - 8) : rOut - rs - 8} 4)` }, d.n.replace(/\s*\(.*\)/, "")); t.dataset.s = d.s; }
  });
  const boxes = [];
  const top = el("g", {}, root);
  if (!phone) pq.forEach(([g, x, y, lab, col, am]) => { let b, k = 0, yy = y; do { b = pill(top, g, x, yy, lab, col, phone, 0, W); if (!boxes.some(o => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0)) break; top.lastChild.remove(); yy -= 36; } while (++k < 3); boxes.push(b); });
  txt(root, { x: CX, y: CY - (phone ? 8 : 12), "text-anchor": "middle", fill: C.text, "font-size": phone ? 30 : 46, "font-weight": 700 }, N);
  txt(root, { x: CX, y: CY + (phone ? 10 : 14), "text-anchor": "middle", fill: C.muted, "font-size": 13 }, "tools");
}

/* level 3: one type as a quadrant, easy to leave versus how much you control */
function quad(W, H) {
  const phone = W < 560, items = D.filter(d => d.g === stage && d.b === sub), rated = items.filter(d => d.l != null && d.k), unrated = items.filter(d => d.l == null || !d.k);
  const L = phone ? 8 : 40, Rm = phone ? 8 : 40, T = 30, B = unrated.length ? (phone ? 90 : 120) : (phone ? 44 : 70), pw = W - L - Rm, ph = H - T - B, cw = pw / 5, ch = ph / 5;
  const root = el("g", {}, svg), cx = L + pw / 2, cy = T + ph / 2, ax = C.text;
  for (let k = 0; k <= 5; k++) { el("line", { x1: L + cw * k, x2: L + cw * k, y1: T, y2: T + ph, stroke: ax, "stroke-opacity": .04 }, root); el("line", { x1: L, x2: L + pw, y1: T + ch * k, y2: T + ch * k, stroke: ax, "stroke-opacity": .04 }, root); }
  el("defs", {}, root).innerHTML = '<marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="' + C.text + '"/></marker>';
  el("line", { x1: L + 2, x2: L + pw - 2, y1: cy, y2: cy, stroke: ax, "stroke-width": 1.5, "marker-start": "url(#ar)", "marker-end": "url(#ar)", "stroke-opacity": .7 }, root);
  el("line", { x1: cx, x2: cx, y1: T + 2, y2: T + ph - 2, stroke: ax, "stroke-width": 1.5, "marker-start": "url(#ar)", "marker-end": "url(#ar)", "stroke-opacity": .7 }, root);
  const fs = phone ? 10.5 : 13, cap = phone ? 9.5 : 12;
  txt(root, { x: cx, y: T - 10, "text-anchor": "middle", "font-weight": 700, "font-size": fs, fill: ax }, "you hold the keys");
  txt(root, { x: cx, y: T + ph + (phone ? 34 : 18), "text-anchor": "middle", "font-weight": 700, "font-size": fs, fill: ax }, phone ? "platform holds the keys" : "the platform holds the keys");
  txt(root, { x: L, y: T + ph + 18, "font-weight": 700, "font-size": fs, fill: "#34A86F" }, "← easy to leave");
  txt(root, { x: L + pw, y: T + ph + 18, "text-anchor": "end", "font-weight": 700, "font-size": fs, fill: "#E3565C" }, "hard to leave →");
  if (!phone) {
    const c = (x, y, a, s) => txt(root, { x, y, "text-anchor": a, "font-style": "italic", "font-size": cap, fill: C.faint }, s);
    /* corner captions sit outside the plot, so tool names can never cover them */
    c(L, T - 10, "start", "yours, and you can walk away"); c(L + pw, T - 10, "end", "your keys, their house");
    c(L, T + ph + 54, "start", "their stack, but the door is open"); c(L + pw, T + ph + 54, "end", "their stack, and you stay");
    for (let k = 0; k < 5; k++) txt(root, { x: L + cw * (k + .5), y: T + ph + 34, "text-anchor": "middle", "font-size": 10.5, fill: C.faint, class: "mono" }, k + " closed");
  }
  const r = names ? (phone ? 7 : 10) : (phone ? 10 : 12), rowH = phone ? 19 : 25, fsz = phone ? 9.5 : 12.5, chw = fsz * .56;
  let idx = 0;
  const marksL = el("g", {}, root);
  const lay = (list, x0, y0, w, hgt) => {
    if (!names) {
      const step = r * 2 + 6, perRow = Math.max(1, Math.floor((w - 4) / step)), rowsN = Math.ceil(list.length / perRow);
      list.forEach((d, i) => { const rw = Math.floor(i / perRow), inRow = Math.min(perRow, list.length - rw * perRow), j = i % perRow;
        const x = x0 + w / 2 - (inRow - 1) * step / 2 + j * step, y = y0 + hgt / 2 - (rowsN - 1) * step / 2 + rw * step;
        const g = el("g", {}, marksL); icon(g, d, r); mark(g, d); place(g, x, y, idx++, cx, cy); });
      return;
    }
    const perCol = Math.max(1, Math.floor((hgt - 6) / rowH)), cols = Math.ceil(list.length / perCol), colW = w / cols, used = Math.min(list.length, perCol);
    list.forEach((d, i) => {
      const col = Math.floor(i / perCol), row = i % perCol, x = x0 + col * colW + r + 4, y = y0 + hgt / 2 - (used - 1) * rowH / 2 + row * rowH;
      const g = el("g", {}, marksL); icon(g, d, r); mark(g, d);
      const max = Math.floor((colW - r * 2 - 10) / chw), nm = d.n.replace(/\s*\(.*\)/, ""); if (max >= 5) txt(g, { x: r + 5, dy: ".35em", "font-size": fsz, "font-weight": 600, fill: C.text }, nm.length > max ? nm.slice(0, max - 1) + "…" : nm);
      place(g, x, y, idx++, cx, cy);
    });
  };
  for (let x = 0; x <= 4; x++) for (let y = 0; y <= 4; y++) {
    const cell = rated.filter(d => Math.min(4, d.x) === x && Math.min(4, d.c) === y).sort((a, b) => a.n.localeCompare(b.n)); if (!cell.length) continue;
    lay(cell, L + cw * x, T + ch * (4 - y), cw, ch);
  }
  if (unrated.length) { const y0 = T + ph + (phone ? 50 : 90); txt(root, { x: L, y: y0 + 2, "font-size": 11, fill: C.muted, class: "mono" }, "NOT CHECKED"); lay(unrated.sort((a, b) => a.n.localeCompare(b.n)), L + (phone ? 70 : 84), y0 - 12, pw - 84, 28); }
}

/* chrome: stage chips, trail, filters, list */
const stagesEl = document.getElementById("stages");
function stageChips() {
  stagesEl.textContent = "";
  const all = h("button", "stg"); all.append(h("span", "", "All"), h("small", "", D.length)); all.setAttribute("aria-pressed", String(stage === "all")); all.onclick = () => go("all"); stagesEl.append(all);
  ORDER.forEach(id => { const b = h("button", "stg"), i = h("i"); i.style.background = SCOL[id]; b.append(i, h("span", "", G[id].name), h("small", "", D.filter(d => d.g === id).length)); b.setAttribute("aria-pressed", String(stage === id)); b.onclick = () => go(id); stagesEl.append(b); });
}
function trail() {
  const T = document.getElementById("trail"); T.textContent = "";
  const link = (label, to) => { const b = h("button", "", label); b.onclick = () => go(to); T.append(b); };
  link("All tools", "all");
  const single = stage !== "all" && G[stage].subs.filter(x => D.some(d => d.g === stage && d.b === x.id)).length === 1;
  if (stage !== "all") { T.append(" › "); if (sub && !single) link(G[stage].name, stage); else T.append(G[stage].name); }
  if (sub) T.append(" › " + subName(stage, sub));
  const title = document.getElementById("title"), q = document.getElementById("q");
  if (stage === "all") { title.textContent = "Vibecoding? Understand the lock-in and don't get locked out"; q.textContent = "All tools categorised and explained. Closer to the centre means easier to migrate."; }
  else if (!sub) { title.textContent = G[stage].name; q.textContent = G[stage].question + ". " + (G[stage].about || ""); }
  else { title.textContent = subName(stage, sub) + " · " + G[stage].name; q.textContent = subAbout(stage, sub) + " Left to right: how many of the four exits (code, data, hosting, AI) are closed. Bottom to top: how many keys you hold (open source, self-host, your own AI key, Git)."; }
}
const frows = document.getElementById("frows");
function chip(key, label, n) {
  const b = h("button", "chip"); b.append(label); if (n != null) b.append(h("small", "", n));
  const tip2 = LAB[key] || (key.startsWith("exit:") ? EXQ[+key.slice(5)] : key.startsWith("sub:") ? subAbout(stage, key.slice(4)) : ""); if (tip2) b.title = tip2;
  b.setAttribute("aria-pressed", String(key === "sub:" + sub || picks.has(key)));
  b.onclick = () => {
    if (key.startsWith("sub:")) { const v = key.slice(4); go(sub === v ? stage : stage + "/" + v); return; }
    if (picks.has(key)) picks.delete(key); else { if (key.startsWith("lv:")) [...picks].filter(p => p.startsWith("lv:")).forEach(p => picks.delete(p)); picks.add(key); }
    refresh();
  };
  return b;
}
function filters() {
  frows.textContent = "";
  const pool = D.filter(inScope), row = (title, items) => { if (!items.length) return; const r = h("div", "frow"); r.append(h("h3", "", title)); items.forEach(x => r.append(x)); frows.append(r); };
  if (stage !== "all") row("Type", G[stage].subs.filter(s => D.some(d => d.g === stage && d.b === s.id)).map(s => chip("sub:" + s.id, s.name, D.filter(d => d.g === stage && d.b === s.id && passes(d)).length)));
  row("Lock-in", [1, 2, 3].map(l => chip("lv:" + l, "Level " + l + (l > 1 ? " or lower" : ""))));
  row("Exits open", EX.map((x, i) => pool.some(d => d.e[i] !== "n") ? chip("exit:" + i, x) : null).filter(Boolean));
  row("Labels", DATA.tax.labels.filter(l => pool.some(d => d.all.includes(l))).map(l => chip(l, l, pool.filter(d => d.all.includes(l) && passes(d)).length)));
  const gl = h("details", "gloss"), sm = h("summary", "", "What do these mean?"), body = h("div", "gbody"); gl.append(sm, body);
  const sec = (t, items) => { body.append(h("h4", "", t)); const u = h("dl"); items.forEach(([k, v]) => { u.append(h("dt", "", k), h("dd", "", v)); }); body.append(u); };
  sec("Lock-in level", LEVELS.map((t, i) => ["Level " + (i + 1), t + (i === 0 ? ": you can take code, data, hosting and AI with you." : i === 4 ? ": none of the four exits is open." : ".")]).concat([["Not rated", "Two or more exits have not been checked yet."]]));
  sec("Exits", EX.map((x, i) => [x, EXQ[i]]));
  sec("Keys", [["Keys you hold", KEYS_Q]]);
  sec("Labels", DATA.tax.labels.map(l => [l, LAB[l] || ""]));
  sec("Lock-in trap", [["!", "An easy exit with a shortcut that is hard to leave. Open the tool to see the trap and how to avoid it."]]);
  if (glossOpen) gl.open = true; gl.addEventListener("toggle", () => { glossOpen = gl.open; }); frows.append(gl);
  const n = pool.filter(passes).length;
  const elsewhere = query ? D.filter(d => !inScope(d) && passes(d)).length : 0;
  document.getElementById("count").textContent = `${n} of ${pool.length} match` + (query ? ` for \u201c${query}\u201d` : "") + (elsewhere ? ` · ${elsewhere} more in other stages` : "");
  document.getElementById("clear").hidden = !(picks.size || query);
}
const doorSpans = d => { const dr = h("div", "doors"); d.e.split("").forEach((x, i) => { const s = h("span", "", EX[i] + " " + ST[x][2]); s.style.color = ST[x][1]; dr.append(s); }); return dr; };
function list() {
  const Lt = document.getElementById("list"); Lt.textContent = "";
  const shown = D.filter(matches);
  if (!shown.length) { Lt.append(h("p", "count", "No tools match. Remove a filter.")); return; }
  if (view === "table") {
    const cols = [["n", "Tool"], ["b", "Stage › type"], ["l", "Level"], ["e0", "Code"], ["e1", "Data"], ["e2", "Hosting"], ["e3", "AI"], ["c", "Keys"], ["lab", "Labels"]];
    const val = (d, k) => k === "l" ? lvOf(d) : k === "b" ? ORDER.indexOf(d.g) + subName(d.g, d.b) : k[0] === "e" && k.length === 2 ? "ocun".indexOf(d.e[+k[1]]) : k === "lab" ? d.all.join(", ") : k === "c" ? -d.c : d[k];
    shown.sort((a, b) => { const x = val(a, sortKey), y = val(b, sortKey); return (x > y ? 1 : x < y ? -1 : a.n.localeCompare(b.n)) * sortDir; });
    const w = h("div", "tw"), t = h("table", "tbl"), hr = h("tr");
    cols.forEach(([k, lab]) => { const th = h("th", "", lab + (sortKey === k ? (sortDir > 0 ? " ↑" : " ↓") : "")); th.scope = "col"; if (sortKey === k) th.setAttribute("aria-sort", sortDir > 0 ? "ascending" : "descending"); th.onclick = () => { sortDir = sortKey === k ? -sortDir : 1; sortKey = k; list(); }; hr.append(th); });
    const th = h("thead"); th.append(hr); t.append(th); const tb = h("tbody");
    shown.forEach(d => { const tr = h("tr", "row"), nm = h("td"), dv = h("div", "nm"); dv.append(logo(d), d.n); if (d.t) dv.append(h("span", "tbadge", "TRAP")); nm.append(dv); tr.append(nm, h("td", "", G[d.g].name + " › " + subName(d.g, d.b)));
      const lv = h("td", "d", d.l ? String(d.l) : "–"); lv.style.color = lcol(d); tr.append(lv);
      d.e.split("").forEach(x => { const c = h("td", "d", ST[x][2]); c.style.color = ST[x][1]; tr.append(c); });
      tr.append(h("td", "d", String(d.c)), h("td", "", d.all.join(", "))); tr.onclick = () => openPanel(d); tr.tabIndex = 0; tr.onkeydown = e => { if (e.key === "Enter") openPanel(d); }; tb.append(tr); });
    t.append(tb); w.append(t); Lt.append(w); return;
  }
  shown.sort((a, b) => lvOf(a) - lvOf(b) || a.n.localeCompare(b.n));
  for (let l = 1; l <= 6; l++) {
    const grp = shown.filter(d => lvOf(d) === l); if (!grp.length) continue;
    const t = h("h2", "", (l < 6 ? `Level ${l} · ${LEVELS[l - 1].toLowerCase()}` : "Not rated yet") + ` (${grp.length})`); t.style.color = l < 6 ? LCOL[l - 1] : NR; Lt.append(t);
    const cs = h("div", "cards");
    grp.slice(0, 60).forEach(d => { const c = h("button", "card"), hd = h("div", "h"); hd.append(logo(d), h("b", "", d.n)); if (d.t) hd.append(h("span", "tbadge", "TRAP")); const where = h("span", "lv"), dot = h("i"); dot.style.background = SCOL[d.g]; where.append(dot, (stage === "all" ? G[d.g].name + " › " : "") + subName(d.g, d.b)); hd.append(where); c.append(hd, doorSpans(d));
      if (d.p) c.append(h("p", "", d.p)); if (d.lab.length) { const lb = h("div", "labs"); d.lab.forEach(x => { const sp = h("span", "", x); if (LAB[x]) sp.title = LAB[x]; lb.append(sp); }); c.append(lb); }
      c.onclick = () => openPanel(d); cs.append(c); });
    Lt.append(cs);
  }
}
function legend() {
  const Lg = document.getElementById("legend"); Lg.textContent = "";
  LEVELS.forEach((t, i) => { const s = h("span"), c = h("i"); c.style.borderColor = LCOL[i]; s.append(c, `${i + 1} ${t.toLowerCase()}`); Lg.append(s); });
  const s = h("span"), c = h("i"); c.style.borderColor = NR; s.append(c, "not rated"); Lg.append(s);
  const s2 = h("span"), c2 = h("i"); c2.style.cssText = "background:#E3565C;border-color:#E3565C;width:10px;height:10px"; s2.append(c2, "! lock-in trap, see details"); Lg.append(s2);
}
function marks() { svg.querySelectorAll("[data-s]").forEach(m => m.classList.toggle("dim", !passes(D.find(d => d.s === m.dataset.s)))); }
function draw() {
  svg.textContent = ""; tip.style.opacity = 0;
  el("defs", {}, svg).innerHTML = '<clipPath id="cc" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5"/></clipPath>';
  const W = fig.clientWidth, phone = W < 560;
  fig.style.height = stage !== "all" && !sub && phone ? Math.round(W * .64 + 60) + "px" : sub ? Math.max(phone ? 520 : 560, Math.min(780, 150 + D.filter(d => d.g === stage && d.b === sub).length * (phone ? 12 : 14))) + "px" : "";
  fig.style.minHeight = phone && stage !== "all" && !sub ? "0" : "";
  const H = fig.clientHeight; svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  (stage === "all" ? orbitAll : sub ? quad : hemi)(W, H); marks();
}
function typeRow() {
  const T = document.getElementById("types"); T.textContent = "";
  T.hidden = !(stage !== "all" && !sub && fig.clientWidth < 560); if (T.hidden) return;
  G[stage].subs.forEach(x => { const n = D.filter(d => d.g === stage && d.b === x.id).length; if (!n) return;
    const b = h("button"); b.style.setProperty("--c", SCOL[stage]); b.append(x.name, h("small", "", n + " ›")); b.onclick = () => go(stage + "/" + x.id); T.append(b); });
}
function hint() {
  const H = document.getElementById("hint"); H.textContent = "";
  if (stage !== "all") { const single = G[stage].subs.filter(x => D.some(d => d.g === stage && d.b === x.id)).length === 1, up = sub && !single ? stage : "all";
    const b = h("button", "back", "‹ " + (up === "all" ? "All tools" : G[stage].name)); b.onclick = () => go(up); H.append(b); }
  const k1 = h("span", "k1"), k2 = h("span", "k2"); k1.append(h("i"), sub ? "" : fig.clientWidth < 560 && stage !== "all" ? "Tap an area, or a type below, to zoom in" : "Tap an area or its label to zoom in"); k2.append(h("i"), sub ? "Tap a tool for its details" : "Tap a tool to jump to it");
  if (!sub) H.append(k1); H.append(k2);
  if (stage !== "all") { const nb = h("button", "back", names ? "Hide names" : "Show names"); nb.setAttribute("aria-pressed", String(names)); nb.style.marginLeft = "auto";
    nb.onclick = () => { names = !names; try { localStorage.setItem("vl-names", names ? "1" : "0"); } catch (err) { /* storage blocked */ } hint(); draw(); }; H.append(nb); }
}
function refresh() { filters(); list(); marks(); }
function render() { stageChips(); trail(); legend(); hint(); typeRow(); refresh(); draw(); }
function go(s) {
  if (G[s]) { const used = G[s].subs.filter(x => D.some(d => d.g === s && d.b === x.id)); if (used.length === 1) s = s + "/" + used[0].id; }
  if (location.hash.slice(1) === s) { route(); return; } location.hash = s;
}
function route() {
  let [s, b, t] = location.hash.slice(1).split("/"); if (s === "dest") s = "hosting"; /* old name */ if (t && D.some(d => d.s === t)) pending = t; stage = G[s] ? s : "all"; sub = stage !== "all" && G[stage].subs.some(x => x.id === b) ? b : null;
  if (stage !== "all" && !sub) { const used = G[stage].subs.filter(x => D.some(d => d.g === stage && d.b === x.id)); if (used.length === 1) sub = used[0].id; }
  panel.classList.remove("on"); render();
  if (pending) { const d = D.find(x => x.s === pending); pending = null; if (d) setTimeout(() => openPanel(d), reduce ? 0 : 450); }
}
const find = document.getElementById("find"), res = document.getElementById("findres"); let hits = [], act = -1;
const esc = x => x.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function hl(name) { let out = esc(name); toks().forEach(t => { const i = norm(name).indexOf(t); if (i >= 0) { const raw = name.slice(i, i + t.length); out = out.replace(esc(raw), "<mark>" + esc(raw) + "</mark>"); } }); return out; }
function showRes() {
  const tk = toks(); res.textContent = ""; act = -1;
  if (!tk.length) { res.hidden = true; find.setAttribute("aria-expanded", "false"); return; }
  hits = D.map(d => [score(d, tk), d]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || a[1].n.localeCompare(b[1].n)).map(x => x[1]);
  if (!hits.length) { const li = h("li", "none", "No tool matches \u201c" + query + "\u201d"); res.append(li); }
  hits.slice(0, 8).forEach((d, i) => {
    const li = h("li", "opt"); li.id = "opt-" + i; li.setAttribute("role", "option"); li.append(logo(d));
    const tx = h("span", "tx"), nm = h("b"); nm.innerHTML = hl(d.n); tx.append(nm, h("small", "", G[d.g].name + " › " + subName(d.g, d.b) + (d.t ? " · trap" : "")));
    const lv = h("span", "lvb", d.l ? "L" + d.l : "–"); lv.style.borderColor = lcol(d); lv.style.color = lcol(d);
    li.append(tx, lv); li.onmousedown = ev => { ev.preventDefault(); pick(d); }; res.append(li);
  });
  if (hits.length > 8 || hits.length) { const all = h("li", "more", hits.length + (hits.length === 1 ? " tool matches" : " tools match") + " · show them all in the list"); all.onmousedown = ev => { ev.preventDefault(); showAll(); }; res.append(all); }
  res.hidden = false; find.setAttribute("aria-expanded", "true");
}
function setAct(i) { const o = res.querySelectorAll(".opt"); if (!o.length) return; act = (i + o.length) % o.length; o.forEach((x, k) => x.classList.toggle("on", k === act)); find.setAttribute("aria-activedescendant", o[act].id); o[act].scrollIntoView({ block: "nearest" }); }
function closeRes() { res.hidden = true; find.setAttribute("aria-expanded", "false"); find.removeAttribute("aria-activedescendant"); }
function pick(d) { closeRes(); find.blur(); find.value = ""; query = ""; refresh(); if (sub === d.b && stage === d.g) openPanel(d); else { pending = d.s; go(d.g + "/" + d.b); } }
function showAll() { closeRes(); find.blur(); if (stage !== "all") go("all"); setTimeout(() => document.getElementById("list").scrollIntoView({ behavior: reduce ? "auto" : "smooth" }), 300); }
find.addEventListener("input", () => { query = find.value.trim(); refresh(); showRes(); });
find.addEventListener("focus", () => { if (query) showRes(); });
find.addEventListener("blur", () => setTimeout(closeRes, 120));
find.addEventListener("keydown", e => {
  if (e.key === "ArrowDown") { e.preventDefault(); if (res.hidden) showRes(); setAct(act + 1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); setAct(act - 1); }
  else if (e.key === "Enter") { e.preventDefault(); if (hits.length) pick(hits[Math.max(act, 0)]); }
  else if (e.key === "Escape") { if (!res.hidden) closeRes(); else { find.value = ""; query = ""; refresh(); } }
});
addEventListener("keydown", e => { if (e.key === "/" && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); find.focus(); } });
document.getElementById("clear").onclick = () => { picks.clear(); query = ""; find.value = ""; closeRes(); refresh(); };
const vC = document.getElementById("vCards"), vT = document.getElementById("vTable");
const setView = v => { view = v; vC.setAttribute("aria-pressed", String(v === "cards")); vT.setAttribute("aria-pressed", String(v === "table")); list(); };
vC.onclick = () => setView("cards"); vT.onclick = () => setView("table");
document.getElementById("foot").textContent = `${D.length} tools. Icons come from each tool's own site; initials where none was found. Labels come from the tool data and from sourced monthly checks.`;
addEventListener("hashchange", route);
addEventListener("vl-theme", () => { readColours(); draw(); });
let rt, lastW = 0; new ResizeObserver(() => { if (fig.clientWidth === lastW) return; lastW = fig.clientWidth; clearTimeout(rt); rt = setTimeout(draw, 120); }).observe(fig);
route();
}
