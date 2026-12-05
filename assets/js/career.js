/* Career desk (/me/): private dashboard for applications and tailored CVs.
   Signs in with a Supabase magic link. All data comes from the `career` Edge Function,
   which only answers the owner. No framework, no other libraries. */
(function () {
  "use strict";
  var SUPA = "https://bmtnfhppzrkztmqzwrhx.supabase.co";
  var KEY = "sb_publishable_A8RWHL2jW7DWAlSM78ikJA_nchtZbRR";
  var FN = SUPA + "/functions/v1/career";
  var STORE = "sv_me_session";
  var STATUSES = ["draft", "applied", "interview", "offer", "rejected", "withdrawn"];

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var state = null;
  var filter = "all";
  var current = null; // application open in the dialog
  var lastEmail = "";

  // ---------- Session ----------
  function load() {
    try { return JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) { return null; }
  }
  function save(s) {
    try { s ? localStorage.setItem(STORE, JSON.stringify(s)) : localStorage.removeItem(STORE); } catch (e) {}
  }
  function fromHash() {
    if (!location.hash || location.hash.length < 2) return null;
    var p = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, "", location.pathname + location.search);
    if (p.get("error_description")) {
      say($("#signin-msg"), p.get("error_description").replace(/\+/g, " "));
      return null;
    }
    if (!p.get("access_token")) return null;
    return {
      access_token: p.get("access_token"),
      refresh_token: p.get("refresh_token"),
      expires_at: Date.now() + Number(p.get("expires_in") || 3600) * 1000,
    };
  }
  function refresh(s) {
    return fetch(SUPA + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: KEY },
      body: JSON.stringify({ refresh_token: s.refresh_token }),
    }).then(function (r) {
      if (!r.ok) throw new Error("expired");
      return r.json();
    }).then(function (d) {
      var n = { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() + d.expires_in * 1000 };
      save(n);
      return n;
    });
  }
  function token() {
    var s = load();
    if (!s) return Promise.reject(new Error("signed out"));
    if (s.expires_at - Date.now() > 60000) return Promise.resolve(s.access_token);
    return refresh(s).then(function (n) { return n.access_token; });
  }

  // ---------- API ----------
  function call(op, body, raw) {
    return token().then(function (t) {
      return fetch(FN, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + t },
        body: JSON.stringify(Object.assign({ op: op }, body || {})),
      });
    }).then(function (r) {
      if (r.status === 401) { save(null); show("signin"); throw new Error("Sign in again."); }
      if (raw && r.ok) return r;
      return r.json().then(function (d) {
        if (!r.ok) throw new Error(d.error || "Something went wrong.");
        return d;
      });
    });
  }

  // ---------- Helpers ----------
  function say(el, msg) { if (el) el.textContent = msg || ""; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function day(d) { return d ? String(d).slice(0, 10) : ""; }
  function label(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function show(view) {
    $("#view-signin").hidden = view !== "signin";
    $("#view-desk").hidden = view !== "desk";
    $("#signout").hidden = view !== "desk";
  }
  function busy(btn, on, text) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = text || "Working"; btn.disabled = true; }
    else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
  }
  function copy(text, btn) {
    navigator.clipboard.writeText(text).then(function () {
      var l = btn.textContent; btn.textContent = "Copied"; setTimeout(function () { btn.textContent = l; }, 1500);
    });
  }

  // ---------- Desk ----------
  function refreshDesk() {
    return call("state").then(function (d) {
      state = d;
      renderSpend();
      renderFilters();
      renderList();
      renderProfile();
    }).catch(function (e) { say($("#desk-msg"), e.message); });
  }

  function renderSpend() {
    say($("#spend"), "Writing costs this month: USD " + state.month_usd.toFixed(2) + " of " + state.monthly_cap_usd);
  }

  function renderFilters() {
    var counts = { all: state.applications.length };
    STATUSES.forEach(function (s) { counts[s] = 0; });
    state.applications.forEach(function (a) { counts[a.status]++; });
    $("#filters").innerHTML = ["all"].concat(STATUSES).map(function (s) {
      return '<button type="button" class="sv-btn-outline" aria-pressed="' + (filter === s) + '" data-filter="' + s + '">' +
        (s === "all" ? "All" : label(s)) + " <span>" + counts[s] + "</span></button>";
    }).join("");
  }

  function renderList() {
    var rows = state.applications.filter(function (a) { return filter === "all" || a.status === filter; });
    if (!rows.length) {
      $("#apps").innerHTML = '<p class="me-empty">No applications here yet. Paste a job description above to start.</p>';
      return;
    }
    $("#apps").innerHTML = rows.map(function (a) {
      return '<li class="me-app"><button type="button" class="me-app-open" data-id="' + a.id + '">' +
        '<span class="me-app-title">' + esc(a.role || "Untitled role") + '</span>' +
        '<span class="me-app-org">' + esc(a.company || "Company not set") + '</span>' +
        '<span class="me-app-meta"><span class="me-status me-status-' + a.status + '">' + label(a.status) + '</span>' +
        (a.applied_on ? " Applied " + day(a.applied_on) + "." : "") +
        (a.generations ? " " + a.generations + (a.generations === 1 ? " version" : " versions") + "." : " No CV yet.") +
        "</span></button></li>";
    }).join("");
  }

  function renderProfile() {
    var p = state.profile;
    $("#roles").innerHTML = p.roles.map(function (r) {
      return "<li><strong>" + esc(r.role) + "</strong>, " + esc(r.org) + ' <span class="me-muted">' + esc(r.dates) + "</span></li>";
    }).join("");
    $("#products").innerHTML = p.products.map(function (x) {
      return "<li><strong>" + esc(x.name) + "</strong>. " + esc(x.what) + "</li>";
    }).join("");
  }

  // ---------- New application ----------
  function createApp(write, btn) {
    var f = $("#new-app");
    var body = {
      company: f.company.value.trim(), role: f.role.value.trim(), url: f.url.value.trim(),
      jd: f.jd.value.trim(), status: "draft",
    };
    if (body.jd.length < 200) { say($("#new-msg"), "Paste the full job description, at least a few paragraphs."); return; }
    say($("#new-msg"), write ? "Writing the CV and cover letter. This takes about 20 seconds." : "");
    busy(btn, true, write ? "Writing" : "Saving");
    call("save", body).then(function (r) {
      return write ? call("tailor", { id: r.id }).then(function () { return r.id; }) : r.id;
    }).then(function (id) {
      f.reset();
      say($("#new-msg"), "");
      return refreshDesk().then(function () { openApp(id); });
    }).catch(function (e) { say($("#new-msg"), e.message); })
      .then(function () { busy(btn, false); });
  }

  // ---------- Application dialog ----------
  function openApp(id) {
    var dlg = $("#app-dialog");
    say($("#app-msg"), "");
    call("get", { id: id }).then(function (d) {
      current = d.application;
      var f = $("#app-form");
      f.company.value = current.company;
      f.role.value = current.role;
      f.url.value = current.url;
      f.status.value = current.status;
      f.applied_on.value = day(current.applied_on);
      f.notes.value = current.notes;
      f.contact.value = current.contact || "auto";
      f.jd.value = current.jd;
      $("#app-heading").textContent = (current.role || "Untitled role") + (current.company ? ", " + current.company : "");
      var link = $("#app-link");
      link.hidden = !current.url;
      if (current.url) link.href = current.url;
      renderMatched(d.matched || []);
      renderGen(d.generations[0], d.generations.length);
      if (!dlg.open) dlg.showModal();
    }).catch(function (e) { say($("#desk-msg"), e.message); });
  }

  function renderMatched(items) {
    $("#matched").hidden = !items.length;
    $("#matched-list").innerHTML = items.map(function (w) {
      return '<li><a class="sv-link" href="' + esc(w.url) + '" target="_blank" rel="noopener">' + esc(w.title) + "</a> " +
        '<span class="me-muted">' + esc(w.kind) + ", " + esc(w.client) + "</span></li>";
    }).join("");
  }

  function renderGen(g, total) {
    var box = $("#gen");
    if (!g) {
      box.innerHTML = '<p class="me-muted">No CV written for this job yet.</p>';
      $("#write").textContent = "Write CV and cover letter";
      return;
    }
    $("#write").textContent = "Write a new version";
    var removed = (g.removed || []).map(function (r) {
      return "<li>" + esc(r.text) + ' <span class="me-muted">(' + esc(r.why) + ")</span></li>";
    }).join("");
    box.innerHTML =
      '<p class="me-muted">Version from ' + day(g.created_at) + (total > 1 ? ", newest of " + total : "") + ".</p>" +
      '<div class="me-doc"><div class="me-doc-head"><h3>CV</h3><div class="sv-actions">' +
      '<button type="button" class="sv-btn-outline" data-copy="cv">Copy text</button>' +
      '<button type="button" class="sv-btn-outline" data-docx="cv">Download .docx</button></div></div>' +
      '<textarea readonly rows="16" aria-label="CV text">' + esc(g.cv_text) + "</textarea></div>" +
      '<div class="me-doc"><div class="me-doc-head"><h3>Cover letter</h3><div class="sv-actions">' +
      '<button type="button" class="sv-btn-outline" data-copy="cover">Copy text</button>' +
      '<button type="button" class="sv-btn-outline" data-docx="cover">Download .docx</button></div></div>' +
      '<textarea readonly rows="12" aria-label="Cover letter text">' + esc(g.cover_text) + "</textarea></div>" +
      (removed ? '<details class="me-removed"><summary>Lines the fact check took out (' + g.removed.length + ")</summary><ul>" + removed + "</ul></details>" : "");
    box.dataset.gen = g.id;
    box._gen = g;
  }

  function saveCurrent(btn) {
    var f = $("#app-form");
    var body = {
      id: current.id, company: f.company.value.trim(), role: f.role.value.trim(), url: f.url.value.trim(),
      status: f.status.value, applied_on: f.applied_on.value || null, notes: f.notes.value, jd: f.jd.value,
      contact: f.contact.value,
    };
    if (body.status === "applied" && !body.applied_on) body.applied_on = new Date().toISOString().slice(0, 10);
    busy(btn, true, "Saving");
    return call("save", body).then(function () {
      say($("#app-msg"), "Saved.");
      return refreshDesk();
    }).catch(function (e) { say($("#app-msg"), e.message); })
      .then(function () { busy(btn, false); });
  }

  function writeCurrent(btn) {
    busy(btn, true, "Writing");
    say($("#app-msg"), "Writing. This takes about 20 seconds.");
    var f = $("#app-form");
    call("save", { id: current.id, company: f.company.value.trim(), role: f.role.value.trim(), url: f.url.value.trim(),
      status: f.status.value, applied_on: f.applied_on.value || null, notes: f.notes.value, jd: f.jd.value,
      contact: f.contact.value })
      .then(function () { return call("tailor", { id: current.id }); })
      .then(function () { say($("#app-msg"), ""); openApp(current.id); return refreshDesk(); })
      .catch(function (e) { say($("#app-msg"), e.message); })
      .then(function () { busy(btn, false); });
  }

  function download(kind, btn) {
    var g = $("#gen")._gen;
    busy(btn, true, "Preparing");
    call("docx", { generation_id: g.id, kind: kind }, true).then(function (r) {
      var cd = r.headers.get("content-disposition") || "";
      var name = (cd.match(/filename="([^"]+)"/) || [])[1] || kind + ".docx";
      return r.blob().then(function (b) {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(b);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      });
    }).catch(function (e) { say($("#app-msg"), e.message); })
      .then(function () { busy(btn, false); });
  }

  // ---------- Wiring ----------
  function wire() {
    $("#signin-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var email = ev.target.email.value.trim();
      var btn = ev.target.querySelector("button");
      busy(btn, true, "Sending");
      fetch(SUPA + "/auth/v1/otp?redirect_to=" + encodeURIComponent(location.origin + location.pathname), {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: KEY },
        body: JSON.stringify({ email: email, create_user: true }),
      }).then(function (r) {
        if (r.ok) {
          lastEmail = email;
          $("#code-form").hidden = false;
          $("#code-form").code.focus();
          say($("#signin-msg"), "Check your inbox. Type the code here, or open the link on this device.");
        } else {
          say($("#signin-msg"), r.status === 429 ? "Too many emails. Wait a minute, then try again." : "The email could not be sent. Try again in a minute.");
        }
      }).catch(function () { say($("#signin-msg"), "The link could not be sent. Check your connection."); })
        .then(function () { busy(btn, false); });
    });

    // A typed code survives mail scanners (Outlook Safe Links) that open and use up one-time links.
    $("#code-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var btn = ev.target.querySelector("button");
      var code = ev.target.code.value.replace(/\D/g, "");
      busy(btn, true, "Checking");
      fetch(SUPA + "/auth/v1/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: KEY },
        body: JSON.stringify({ type: "email", email: lastEmail, token: code }),
      }).then(function (r) {
        return r.json().then(function (d) {
          if (!r.ok || !d.access_token) throw new Error("That code did not work. Codes expire after an hour and work once.");
          save({ access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() + d.expires_in * 1000 });
          say($("#signin-msg"), "");
          ev.target.reset();
          ev.target.hidden = true;
          show("desk");
          refreshDesk();
        });
      }).catch(function (e) { say($("#signin-msg"), e.message); })
        .then(function () { busy(btn, false); });
    });

    $("#signout").addEventListener("click", function () {
      var s = load();
      save(null);
      if (s) fetch(SUPA + "/auth/v1/logout", { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + s.access_token } });
      show("signin");
    });

    $("#new-app").addEventListener("submit", function (ev) {
      ev.preventDefault();
      createApp(ev.submitter && ev.submitter.value === "write", ev.submitter);
    });

    $("#filters").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-filter]");
      if (!b) return;
      filter = b.dataset.filter;
      renderFilters();
      renderList();
    });

    $("#apps").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-id]");
      if (b) openApp(Number(b.dataset.id));
    });

    $("#app-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      saveCurrent(ev.submitter);
    });
    $("#write").addEventListener("click", function (ev) { writeCurrent(ev.currentTarget); });
    $("#delete").addEventListener("click", function () {
      if (!current) return;
      if (!window.confirm("Delete this application and every CV written for it?")) return;
      call("delete", { id: current.id }).then(function () { $("#app-dialog").close(); refreshDesk(); })
        .catch(function (e) { say($("#app-msg"), e.message); });
    });
    $("#close").addEventListener("click", function () { $("#app-dialog").close(); });

    $("#gen").addEventListener("click", function (ev) {
      var g = $("#gen")._gen;
      var c = ev.target.closest("[data-copy]");
      if (c && g) copy(c.dataset.copy === "cover" ? g.cover_text : g.cv_text, c);
      var d = ev.target.closest("[data-docx]");
      if (d && g) download(d.dataset.docx, d);
    });
  }

  function start() {
    wire();
    var s = fromHash();
    if (s) save(s);
    if (!load()) { show("signin"); return; }
    show("desk");
    refreshDesk();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
