/* Career desk (/me/): private dashboard for applications and tailored CVs.
   Signs in with the owner's password through the career function (the email stays on the server),
   or a one-time email link to reset it. All data comes from the `career` Edge Function,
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
  // The newest CV and letter per application, from the database or from the run that just finished.
  var results = {};
  // Ids arrive from the database as text ("12") and from buttons as numbers (12).
  function sameId(a, b) { return a != null && b != null && String(a) === String(b); }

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
    if (!s) { show("signin"); return Promise.reject(new Error("Sign in first.")); }
    if (s.expires_at - Date.now() > 60000) return Promise.resolve(s.access_token);
    return refresh(s).then(function (n) { return n.access_token; }, function () {
      save(null);
      show("signin");
      throw new Error("Your sign-in has expired. Sign in again.");
    });
  }

  // ---------- API ----------
  function call(op, body, raw) {
    return token().then(function (t) {
      return fetch(FN, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + t },
        body: JSON.stringify(Object.assign({ op: op }, body || {})),
      }).catch(function () {
        throw new Error(navigator.onLine === false
          ? "You are offline. Check the connection and try again."
          : "The server could not be reached. Try again in a moment.");
      });
    }).then(function (r) {
      if (r.status === 401) { save(null); show("signin"); throw new Error("Your sign-in has expired. Sign in again."); }
      if (raw && r.ok) return r;
      return r.text().then(function (t) {
        var d = null;
        try { d = JSON.parse(t); } catch (e) {}
        if (!r.ok) {
          if (d && d.error) throw new Error(d.error);
          if (r.status === 504 || r.status === 546) throw new Error("The server took too long. Try again; writing can take up to a minute.");
          throw new Error("The server returned an error (HTTP " + r.status + "). Try again.");
        }
        if (!d) throw new Error("The server's answer could not be read. Try again.");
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
    $("#tracker-link").hidden = view !== "desk";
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

  // ---------- Writing with live progress ----------
  // The server streams one JSON object per line: step, progress, then done or error.
  function tailorStream(id, panel, op, signal) {
    var steps = {};
    var order = [];
    var started = Date.now();
    var now = $(".me-progress-now", panel);
    var bar = $("progress", panel);
    var detail = $(".me-progress-detail", panel);
    var list = $(".me-steps", panel);
    var clock = $(".me-progress-time", panel);
    panel.hidden = false;
    panel.classList.remove("is-failed", "is-done");
    list.innerHTML = "";
    bar.value = 2;
    now.textContent = "Connecting";
    detail.textContent = "";
    var tick = setInterval(function () { clock.textContent = Math.round((Date.now() - started) / 1000) + " s"; }, 1000);
    clock.textContent = "0 s";

    function render() {
      list.innerHTML = order.map(function (k) {
        var st = steps[k];
        var mark = { active: "…", done: "✓", failed: "✕", skipped: "–" }[st.state] || "";
        var time = st.ms != null ? '<span class="me-step-time">' + (st.ms / 1000).toFixed(1) + " s</span>" : "";
        return '<li class="me-step is-' + st.state + '"><span class="me-step-mark" aria-hidden="true">' + mark + "</span>" +
          '<span class="me-step-body"><span class="me-step-label">' + esc(st.label) + "</span>" +
          (st.detail ? '<span class="me-step-detail">' + esc(st.detail) + "</span>" : "") + "</span>" + time + "</li>";
      }).join("");
    }

    function handle(ev) {
      if (ev.t === "step") {
        if (!steps[ev.id]) order.push(ev.id);
        var prev = steps[ev.id] || {};
        steps[ev.id] = { label: ev.label || prev.label || "", state: ev.state, detail: ev.detail || prev.detail, ms: ev.ms };
        if (ev.state === "active") now.textContent = ev.label;
        render();
      } else if (ev.t === "progress") {
        if (ev.pct != null) bar.value = Math.max(bar.value, ev.pct);
        if (ev.detail) detail.textContent = ev.detail;
      }
    }

    return token().then(function (t) {
      return fetch(FN, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + t },
        body: JSON.stringify({ op: op || "tailor", id: id, stream: true }),
        signal: signal,
      });
    }).then(function (r) {
      if (r.status === 401) { save(null); show("signin"); throw new Error("Your sign-in has expired. Sign in again."); }
      if (!r.ok || !r.body) {
        return r.text().then(function (t) {
          var d = null; try { d = JSON.parse(t); } catch (e) {}
          throw new Error((d && d.error) || "The server returned an error (HTTP " + r.status + "). Try again.");
        });
      }
      var reader = r.body.getReader();
      var dec = new TextDecoder();
      var buf = "";
      var result = null;
      var failure = null;
      function pump() {
        return reader.read().then(function (chunk) {
          if (chunk.done) return;
          buf += dec.decode(chunk.value, { stream: true });
          var cut;
          while ((cut = buf.indexOf("\n")) >= 0) {
            var line = buf.slice(0, cut).trim();
            buf = buf.slice(cut + 1);
            if (!line) continue;
            var ev; try { ev = JSON.parse(line); } catch (e) { continue; }
            if (ev.t === "done") result = ev.generation;
            else if (ev.t === "error") failure = ev.message;
            else handle(ev);
          }
          return pump();
        });
      }
      return pump().then(function () {
        if (failure) throw new Error(failure);
        if (!result) throw new Error("The connection closed before the work was finished. Try again.");
        return result;
      });
    }).then(function (g) {
      clearInterval(tick);
      clock.textContent = ((Date.now() - started) / 1000).toFixed(1) + " s";
      panel.classList.add("is-done");
      bar.value = 100;
      detail.textContent = "";
      now.textContent = "Done in " + Math.round((Date.now() - started) / 1000) + " s";
      return g;
    }, function (e) {
      clearInterval(tick);
      clock.textContent = ((Date.now() - started) / 1000).toFixed(1) + " s";
      order.forEach(function (k) { if (steps[k].state === "active") steps[k].state = "failed"; });
      render();
      panel.classList.add("is-failed");
      now.textContent = "Stopped";
      detail.textContent = "";
      if (signal && signal.aborted) e = new Error("Stopped by you. Nothing was saved.");
      else if (e instanceof TypeError) e = new Error("The connection dropped while writing. Try again.");
      throw e;
    });
  }

  // ---------- Job runner: one run at a time, shown pinned at the top of the dialog ----------
  var job = null; // { op, appId, company, started, running, failed, message }
  var toastTick = null;
  var NOUN = { tailor: "CV and cover letter", cv: "CV", research: "company brief", letter: "cover letter" };

  function reducedMotion() {
    return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function jobButtons(disabled) {
    ["#write", "#write-cv", "#write-letter", "#research-btn"].forEach(function (sel) { var b = $(sel); if (b) b.disabled = disabled; });
  }
  function jobActions(show, retry, details) {
    var p = $("#job");
    var running = Boolean(job && job.running);
    $('[data-job="stop"]', p).hidden = !running;
    $('[data-job="show"]', p).hidden = !show;
    $('[data-job="retry"]', p).hidden = !retry;
    $('[data-job="details"]', p).hidden = !details;
    $('[data-job="clear"]', p).hidden = running;
    $("#toast-stop").hidden = !running;
  }

  // Hard stop: closes the stream, the server cancels the model call, nothing is saved.
  function stopJob() {
    if (!job || !job.running || !job.abort) return;
    ask({ title: "Stop " + (job.op === "research" ? "the research" : "writing the CV") + "?", text: "The run ends now and nothing is saved. Tokens already used are still billed.",
      yes: "Yes, stop", no: "Keep going", danger: true }).then(function (ok) {
      if (!ok || !job || !job.running) return;
      job.stopped = true;
      job.abort.abort();
    });
  }

  // Clear: forget a finished, failed or stopped run and hide its status.
  function clearJob() {
    if (job && job.running) return;
    ask({ title: "Clear this status?", text: "Hides the progress panel. Saved CVs and briefs stay.", yes: "Yes, clear" }).then(function (ok) {
      if (ok) clearNow();
    });
  }
  function clearNow() {
    if (job && job.running) return;
    job = null;
    $("#job").hidden = true;
    $("#toast").hidden = true;
    clearInterval(toastTick);
    renderList();
  }

  function askRun(op) {
    var again = op === "research" ? Boolean($("#research")._brief) : Boolean($("#gen")._gen);
    if (op === "letter") {
      var hasLetter = Boolean($("#gen")._gen && $("#gen")._gen.cover_text);
      return ask({ title: hasLetter ? "Rewrite the cover letter?" : "Write the cover letter?", text: ((current && current.company) || "This job") +
        (hasLetter ? ". The CV on screen stays; the letter is replaced." : ". Only the letter is written."), cost: COST.letter,
        yes: hasLetter ? "Yes, rewrite" : "Yes, write" });
    }
    if (op === "cv") {
      var hasCv = Boolean($("#gen")._gen && $("#gen")._gen.cv);
      return ask({ title: hasCv ? "Write a new CV?" : "Write the CV only?", text: ((current && current.company) || "This job") +
        (hasCv ? ". The letter on screen stays; the CV is replaced." : ". No cover letter is written."), cost: COST.cv,
        yes: "Yes, write", header: headerGuess(current && current.jd, current && current.contact) });
    }
    return ask({
      title: op === "research" ? (again ? "Research again?" : "Research the company?") : (again ? "Write a new CV and letter?" : "Write the CV and cover letter?"),
      text: ((current && current.company) || "This job") + (op !== "research" && again ? ". Both replace what is on screen." : "."),
      cost: COST[op], yes: op === "research" ? "Yes, research" : "Yes, write",
      header: op === "tailor" ? headerGuess(current && current.jd, current && current.contact) : null,
    });
  }

  function runJob(op, appId, confirmed) {
    if (job && job.running) { say($("#app-msg"), "Wait for the current run to finish."); return Promise.resolve(); }
    if (!confirmed) {
      return askRun(op).then(function (ok) {
        if (!ok) return undefined;
        if ((op !== "tailor" && op !== "cv") || ok === true) return runJob(op, appId, true);
        return saveContact(appId, ok).then(function () { return runJob(op, appId, true); });
      });
    }
    var panel = $("#job");
    job = { op: op, appId: appId, company: (current && current.company) || "this job", started: Date.now(), running: true,
      abort: window.AbortController ? new AbortController() : null };
    jobButtons(true);
    // On a phone the panel starts compact (status, bar, Stop); Details opens the steps.
    var narrow = window.matchMedia && matchMedia("(max-width: 700px)").matches;
    panel.classList.toggle("is-compact", Boolean(narrow));
    jobActions(false, false, Boolean(narrow));
    $('[data-job="details"]', panel).setAttribute("aria-expanded", String(!narrow));
    $('[data-job="details"]', panel).textContent = narrow ? "Details" : "Hide details";
    $('[data-job="show"]', panel).textContent = op === "research" ? "Show the brief" : "Show the CV";
    $("#app-dialog").scrollTop = 0;
    renderList();
    return tailorStream(appId, panel, op, job.abort && job.abort.signal).then(function (r) {
      job.running = false;
      // The server stores and returns the merged latest version (a new CV keeps the letter and the other way round).
      if (r && op !== "research") results[appId] = r;
      // Show it at once if this application is open; nothing is stored, so this is the only copy.
      if (op !== "research" && current && sameId(current.id, appId)) renderGen([]);
      var secs = Math.round((Date.now() - job.started) / 1000);
      $(".me-progress-now", panel).textContent = (op === "research" ? "Brief ready" : op === "letter" ? "Cover letter ready" : op === "cv" ? "CV ready" : "CV and cover letter ready") +
        " in " + secs + " s" + (r && r.cost_usd != null ? ", cost USD " + Number(r.cost_usd).toFixed(2) : "");
      panel.classList.add("is-compact");
      jobActions(true, false, true);
      $('[data-job="details"]', panel).setAttribute("aria-expanded", "false");
      finishToast("Your " + NOUN[op] + " for " + job.company + " is ready.");
      return refreshDesk().then(function () {
        if ($("#app-dialog").open && current && sameId(current.id, appId)) {
          return openApp(appId).then(function () { showResult(); });
        }
      });
    }, function (e) {
      job.running = false;
      job.failed = true;
      job.message = e.message;
      $(".me-progress-now", panel).textContent = job.stopped ? "Stopped by you" : op === "research" ? "Research stopped" : "Writing stopped";
      $(".me-progress-detail", panel).textContent = job.stopped ? "Nothing was saved. Try again or clear this status." : e.message;
      jobActions(false, true, false);
      if (job.stopped) { $("#toast").hidden = true; clearInterval(toastTick); }
      else finishToast("The " + NOUN[op] + " for " + job.company + " stopped: " + e.message);
      renderList();
    }).then(function () { jobButtons(false); });
  }

  function showResult() {
    if (!job) return;
    var target = job.op === "research" ? $("#research") : $("#gen");
    if (target && !target.hidden) target.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  }

  // Bar at the bottom of the page while the dialog is closed during a run.
  function showToast() {
    if (!job) return;
    var t = $("#toast");
    t.hidden = false;
    clearInterval(toastTick);
    if (job.running) {
      var update = function () {
        $(".me-toast-text", t).textContent = "Writing the " + NOUN[job.op] + " for " + job.company + ", " +
          Math.round((Date.now() - job.started) / 1000) + " s";
      };
      update();
      toastTick = setInterval(update, 1000);
      $("#toast-open").textContent = "Watch";
    }
  }
  function finishToast(text) {
    clearInterval(toastTick);
    if ($("#app-dialog").open) { $("#toast").hidden = true; return; }
    $("#toast").hidden = false;
    $(".me-toast-text", $("#toast")).textContent = text;
    $("#toast-open").textContent = "Open";
  }

  function renderHeaderForm() {
    var f = $("#hdr-form"), h = headerCfg();
    if (!f || f.contains(document.activeElement)) return;
    f.phone_lt.value = h.phone_lt; f.phone_uk.value = h.phone_uk; f.email.value = h.email;
    f.locations.value = h.locations.join("\n");
  }

  // ---------- Yes / Cancel ----------
  // Every button that spends money, changes data or stops a run asks first. Escape or Cancel means no.
  function ask(o) {
    var d = $("#confirm-dialog");
    if (!d || !d.showModal) return Promise.resolve(true);
    $("#confirm-h").textContent = o.title;
    $("#confirm-text").textContent = o.text || "";
    $("#confirm-cost").textContent = o.cost || "";
    $("#confirm-cost").hidden = !o.cost;
    $("#confirm-yes").textContent = o.yes || "Yes";
    $("#confirm-no").textContent = o.no || "Cancel";
    d.classList.toggle("is-danger", Boolean(o.danger));
    var hb = $("#confirm-header");
    hb.hidden = !o.header;
    if (o.header) fillHeader(hb, o.header);
    d.returnValue = "cancel";
    return new Promise(function (resolve) {
      d.addEventListener("close", function done() {
        d.removeEventListener("close", done);
        var yes = d.returnValue === "yes";
        if (yes && o.header) {
          var choice = { phone: $("select[name=phone]", hb).value, location: $("select[name=location]", hb).value };
          try { localStorage.setItem("sv_me_header", JSON.stringify(choice)); } catch (e) {}
          resolve(choice);
        } else resolve(yes);
      });
      d.showModal();
      (o.danger ? $("#confirm-no") : $("#confirm-yes")).focus();
    });
  }
  // CV header choice: phone (Lithuania or UK) and a location line, asked each time a CV is written.
  function headerCfg() { return (state && state.header) || { phone_lt: "", phone_uk: "", email: "", locations: [] }; }
  function headerGuess(jd, saved) {
    var h = headerCfg(), last = null;
    try { last = JSON.parse(localStorage.getItem("sv_me_header") || "null"); } catch (e) {}
    var pick = null;
    try { pick = saved && saved.charAt(0) === "{" ? JSON.parse(saved) : null; } catch (e) {}
    pick = pick || last || {};
    var uk = /\b(UK|United Kingdom|London|England|Scotland|Wales|GBP)\b|£/.test(jd || "");
    var lt = /\b(Lithuania|Vilnius|Kaunas|Baltic|Baltics)\b/i.test(jd || "");
    var phone = uk && !lt ? "uk" : lt ? "lt" : pick.phone || (h.phone_lt ? "lt" : "uk");
    if (phone === "lt" && !h.phone_lt) phone = "uk";
    if (phone === "uk" && !h.phone_uk) phone = "lt";
    var loc = pick.location !== undefined && (pick.location === "" || h.locations.indexOf(pick.location) >= 0) ? pick.location : (h.locations[0] || "");
    return { phone: phone, location: loc };
  }
  function fillHeader(box, guess) {
    var h = headerCfg();
    var ps = $("select[name=phone]", box);
    Array.prototype.forEach.call(ps.options, function (o) {
      var num = o.value === "lt" ? h.phone_lt : h.phone_uk;
      o.disabled = !num;
      o.textContent = (o.value === "lt" ? "Lithuania" : "UK") + (num ? " (" + num + ")" : " (add it under CV header)");
    });
    ps.value = guess.phone;
    var ls = $("select[name=location]", box);
    ls.innerHTML = h.locations.map(function (l) { return "<option>" + esc(l) + "</option>"; }).join("") + '<option value="">No location line</option>';
    ls.value = guess.location;
  }

  var COST = {
    tailor: "About USD 0.06 to 0.12: the CV, then the cover letter written by Opus in your voice.",
    letter: "About USD 0.05 to 0.10: Opus writes the letter in your voice, using the research brief if there is one.",
    cv: "About USD 0.01. Up to USD 0.15 if the backup model has to write it.",
    research: "About USD 0.30 to 0.60: Opus with up to 8 web searches.",
  };
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  // ---------- Job matches and sources ----------
  var leadsData = null;
  var matchFilter = "all";
  var PROJECT = ["consultancy", "contract", "freelance"];
  function refreshLeads() {
    return call("leads").then(function (d) {
      leadsData = d;
      renderMatches();
      renderSources();
      var f = $("#kw-form");
      if (f && document.activeElement !== f.keywords) f.keywords.value = d.keywords || "";
      if (f && document.activeElement !== f.exclude) f.exclude.value = d.exclude || "";
    }).catch(function (e) { say($("#matches-msg"), e.message); });
  }

  function ago(d) {
    if (!d) return "never";
    var h = Math.round((Date.now() - new Date(d).getTime()) / 3600000);
    return h < 1 ? "within the hour" : h < 48 ? h + " h ago" : Math.round(h / 24) + " days ago";
  }

  function leadText(id) {
    var l = (leadsData && leadsData.leads || []).filter(function (x) { return sameId(x.id, id); })[0];
    return l ? [l.title, l.company, l.location].join(" ") : "";
  }

  function renderMatches() {
    var c = leadsData.counts || {};
    var L = leadsData.leads.filter(function (l) {
      var p = PROJECT.indexOf((l.verdict || {}).contract) >= 0;
      return matchFilter === "all" || (matchFilter === "projects" ? p : !p);
    });
    var waiting = c["new"] || 0;
    say($("#matches-meta"), L.length
      ? L.length + " to review" + (waiting ? ", " + waiting + " still being scored" : "") + ". Weak or ineligible listings are left out (" + ((c.weak || 0) + (c.ineligible || 0)) + " so far)."
      : (waiting ? waiting + " listings are being scored." : "Nothing to review. The scan runs on weekday mornings."));
    $("#matches").innerHTML = L.map(function (l) {
      var v = l.verdict || {};
      return '<li class="me-match" data-lead="' + l.id + '">' +
        '<div class="me-match-head"><span class="me-fit" aria-label="Fit ' + l.fit + ' of 5">' + l.fit + "/5</span>" +
        "<strong>" + esc(l.title) + "</strong>" + (l.company ? ", " + esc(l.company) : "") + "</div>" +
        '<p class="me-muted">' + esc([l.location || "Location not stated", v.contract && v.contract !== "unclear" ? v.contract : "",
          l.source, day(l.posted_at || l.created_at)].filter(Boolean).join(" · ")) + "</p>" +
        (v.why ? "<p>" + esc(v.why) + "</p>" : "") +
        (v.gaps && v.gaps.length ? '<p class="me-muted">Gaps: ' + esc(v.gaps.join("; ")) + "</p>" : "") +
        (v.eligibility_note ? '<p class="me-muted">' + (l.eligible === "unclear" ? "Check: " : "") + esc(v.eligibility_note) + "</p>" : "") +
        '<div class="sv-actions">' +
        '<button type="button" class="sv-btn" data-act="apply">Apply</button>' +
        '<button type="button" class="sv-btn-outline" data-act="dismiss">Dismiss</button>' +
        '<a class="sv-link" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">Open the ad on ' + esc(l.source) + "</a>" +
        "</div></li>";
    }).join("");
  }

  function renderSources() {
    var S = leadsData.sources;
    var fresh = function (s) { return s.last_run_at && Date.now() - new Date(s.last_run_at).getTime() < 20 * 3600000; };
    $("#due").innerHTML = S.filter(function (s) { return s.method === "manual" && s.due && !fresh(s); }).map(function (s) {
      var today = s.checked_at && day(s.checked_at) === day(new Date().toISOString());
      return '<li data-source="' + s.id + '"><a class="sv-link" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.name) + "</a>" +
        (s.notes ? ' <span class="me-muted">' + esc(s.notes) + "</span>" : "") +
        (today ? ' <span class="me-muted">checked today</span>' : ' <button type="button" class="sv-link" data-act="checked">Mark checked</button>') + "</li>";
    }).join("") || '<li class="me-muted">Nothing due today.</li>';
    $("#sources").innerHTML = S.map(function (s) {
      var how = s.method === "manual" ? (s.last_run_at ? "by hand or Claude" : "by hand") : !s.enabled ? "scanner off" : "scanned";
      var last = s.method === "manual"
        ? [s.last_run_at ? "read by Claude " + ago(s.last_run_at) + ", " + (s.last_new || 0) + " new" + (s.last_error ? ". " + s.last_error : "") : "",
           s.checked_at ? "checked " + ago(s.checked_at) : ""].filter(Boolean).join("; ")
        : s.last_run_at ? "read " + ago(s.last_run_at) + ", " + (s.last_new || 0) + " new" + (s.last_error ? ". Error: " + s.last_error : "") : "not read yet";
      return '<li><a class="sv-link" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.name) + "</a> " +
        '<span class="me-muted">' + esc([s.category, s.cadence, how, last].filter(Boolean).join(" · ")) + "</span></li>";
    }).join("");
  }

  var scanStop = false;
  function scanNow(btn) {
    var msg = $("#matches-msg");
    scanStop = false;
    $("#scan-stop").hidden = false;
    busy(btn, true, "Scanning");
    var total = 0;
    call("scan_plan").then(function (d) {
      return d.sources.reduce(function (p, s, i) {
        return p.then(function () {
          if (scanStop) return;
          say(msg, "Reading " + s.name + " (" + (i + 1) + " of " + d.sources.length + ")");
          return call("scan_source", { id: s.id }).then(function (r) { total += r["new"] || 0; })
            .catch(function () { /* the source row records its own error */ });
        });
      }, Promise.resolve());
    }).then(function () {
      var rounds = 0;
      function score() {
        say(msg, total + " new listings found. Scoring" + (rounds ? ", round " + (rounds + 1) : ""));
        if (scanStop) return Promise.resolve();
        return call("scan_score", { n: 4 }).then(function (r) {
          rounds++;
          if (r.remaining > 0 && r.scored > 0 && rounds < 30) return score();
          if (r.stopped) say(msg, "Scoring stopped: " + r.stopped + ".");
        });
      }
      return score();
    }).then(function () {
      if (scanStop) say(msg, "Scan stopped by you. " + total + " new listings kept; unscored ones are scored by the next scan.");
      else if (!/stopped/.test(msg.textContent)) say(msg, "Scan finished. " + total + " new listings found.");
      return refreshLeads();
    }).catch(function (e) { say(msg, e.message); })
      .then(function () { busy(btn, false); $("#scan-stop").hidden = true; });
  }

  // ---------- Desk ----------
  function refreshDesk() {
    return call("state").then(function (d) {
      state = d;
      renderSpend();
      renderFilters();
      renderList();
      renderProfile();
      renderHeaderForm();
      refreshLeads();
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
        (a.brain_pending ? ' <strong class="me-running">Check against metabrain</strong>' : "") +
        (a.generations ? " " + a.generations + (a.generations === 1 ? " version" : " versions") + "." : " No CV yet.") +
        (job && job.running && sameId(job.appId, a.id) ? ' <strong class="me-running">' + (job.op === "research" ? "Researching" : "Writing") + " now</strong>" : "") +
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
    if (write && job && job.running) { say($("#new-msg"), "Wait for the current run to finish."); return; }
    say($("#new-msg"), "");
    ask(write
      ? { title: "Save and write the CV?", text: (body.company || "This job") + ": the application is saved and the CV and cover letter are written now.", cost: COST.tailor, yes: "Yes, write",
          header: headerGuess(body.jd, null) }
      : { title: "Save this application?", text: (body.company || "This job") + " is saved as a draft. Nothing is written yet.", yes: "Yes, save" })
      .then(function (ok) {
        if (!ok) return;
        if (ok !== true) body.contact = JSON.stringify(ok);
        createNow(write, btn, body, f);
      });
  }
  function createNow(write, btn, body, f) {
    if (btn) busy(btn, true, "Saving"); else say($("#app-msg"), "Saving…");
    call("save", body).then(function (r) {
      f.reset();
      return refreshDesk().then(function () { return openApp(r.id); }).then(function () {
        busy(btn, false);
        if (write) return runJob("tailor", r.id, true);
      });
    }).catch(function (e) { say($("#new-msg"), e.message); busy(btn, false); });
  }

  // ---------- Application dialog ----------
  function openApp(id) {
    var dlg = $("#app-dialog");
    say($("#app-msg"), "");
    if (!job || !sameId(job.appId, id)) $("#job").hidden = true;
    $("#toast").hidden = true;
    clearInterval(toastTick);
    return call("get", { id: id }).then(function (d) {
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
      renderPending(current.brain_pending);
      renderMatched(d.matched || []);
      if (!d.research) $("#research-btn").textContent = "Research the company";
      renderResearch(d.research);
      renderGen(d.generations || []);
      if (!dlg.open) dlg.showModal();
    }).catch(function (e) { say($("#desk-msg"), e.message); });
  }

  var PENDING_NAMES = { company: "Company", role: "Role", status: "Status", applied_on: "Applied on" };
  function renderPending(p) {
    var box = $("#pending");
    var keys = p ? Object.keys(p) : [];
    box.hidden = !keys.length;
    $("#pending-list").innerHTML = keys.map(function (k) {
      var show = function (v) { return v ? esc(k === "status" ? label(v) : k === "applied_on" ? day(v) : v) : "empty"; };
      return "<li><strong>" + (PENDING_NAMES[k] || esc(k)) + ":</strong> " + show(p[k].desk) + " on the desk, " + show(p[k].brain) + " in metabrain</li>";
    }).join("");
  }
  function resolvePending(use) {
    if (!current) return;
    ask({
      title: use === "brain" ? "Use the metabrain values?" : "Keep your values?",
      text: use === "brain" ? "The fields listed are replaced with what metabrain has." : "Your values stay and the notice goes away.",
      yes: use === "brain" ? "Yes, use metabrain" : "Yes, keep mine",
    }).then(function (ok) {
      if (!ok) return;
      call("pending", { id: current.id, use: use })
        .then(function () { return refreshDesk(); })
        .then(function () { return openApp(current.id); })
        .catch(function (e) { say($("#app-msg"), e.message); });
    });
  }

  // Small, safe markdown: everything is escaped first, then headings, lists, bold, italics
  // and http(s) links are turned back into elements.
  function inline(t) {
    return t
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a class="sv-link" href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  }
  function markdown(src) {
    var out = [];
    var list = null;
    var para = [];
    function flushPara() { if (para.length) { out.push("<p>" + inline(para.join(" ")) + "</p>"); para = []; } }
    function flushList() { if (list) { out.push("</" + list + ">"); list = null; } }
    esc(src).split("\n").forEach(function (raw) {
      var line = raw.trim();
      var m;
      if (!line) { flushPara(); flushList(); return; }
      if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
        flushPara(); flushList();
        var lvl = Math.min(6, m[1].length + 2); // # becomes h3 inside the dialog
        out.push("<h" + lvl + ">" + inline(m[2]) + "</h" + lvl + ">");
        return;
      }
      if ((m = line.match(/^[-*]\s+(.*)$/)) || (m = line.match(/^\d+[.)]\s+(.*)$/))) {
        flushPara();
        var kind = /^\d/.test(line) ? "ol" : "ul";
        if (list !== kind) { flushList(); out.push("<" + kind + ">"); list = kind; }
        out.push("<li>" + inline(m[1]) + "</li>");
        return;
      }
      flushList();
      para.push(line);
    });
    flushPara(); flushList();
    return out.join("");
  }

  function renderResearch(r) {
    var box = $("#research");
    box.hidden = !r;
    if (!r) return;
    box._brief = r.brief;
    $("#research-meta").textContent = "Researched " + day(r.created_at) + " by Opus with " + (r.web_searches || 0) +
      " web searches, cost USD " + Number(r.cost_usd).toFixed(2) + "." +
      (r.partial ? " Cut short by the time limit, so later sections may be missing." : "") +
      " Check anything important against the sources before you rely on it.";
    $("#research-body").innerHTML = markdown(r.brief);
    $("#research-sources ol").innerHTML = (r.sources || []).map(function (s) {
      return '<li><a class="sv-link" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title || s.url) + "</a></li>";
    }).join("");
    $("#research-searches ul").innerHTML = (r.searches || []).map(function (q) { return "<li>" + esc(q) + "</li>"; }).join("");
    $("#research-btn").textContent = "Research again";
  }

  function researchCurrent() {
    say($("#app-msg"), "");
    runJob("research", current.id).then(function () {
      if ($("#research")._brief && !$("#research").hidden) $("#research-btn").textContent = "Research again";
    });
  }


  function renderMatched(items) {
    $("#matched").hidden = !items.length;
    $("#matched-list").innerHTML = items.map(function (w) {
      return '<li><a class="sv-link" href="' + esc(w.url) + '" target="_blank" rel="noopener">' + esc(w.title) + "</a> " +
        '<span class="me-muted">' + esc(w.kind) + ", " + esc(w.client) + "</span></li>";
    }).join("");
  }

  function renderGen(history) {
    var box = $("#gen");
    // The newest CV and letter are stored per application; the page also keeps what it just received.
    var stored = (history || []).filter(function (x) { return x.cv_text || x.cover_text; })[0];
    if (current && !results[current.id] && stored) results[current.id] = stored;
    var g = current && results[current.id];
    box._gen = g || null;
    if (!g) {
      box.innerHTML = '<p class="me-muted">No CV or letter yet for this application.</p>';
      $("#write").textContent = "Write CV and cover letter";
      return;
    }
    $("#write").textContent = "Write CV and cover letter";
    var removed = (g.removed || []).map(function (r) {
      return "<li>" + esc(r.text) + ' <span class="me-muted">(' + esc(r.why) + ")</span></li>";
    }).join("");
    box.innerHTML =
      '<p class="me-muted">Latest version, written ' + day(g.created_at) + ". Older versions are not kept.</p>" +
      (g.cv ? '<div class="me-doc"><div class="me-doc-head"><h3>CV</h3><div class="sv-actions">' +
        '<button type="button" class="sv-btn-outline" data-copy="cv">Copy text</button>' +
        '<button type="button" class="sv-btn-outline" data-docx="cv">Download .docx</button></div></div>' +
        '<textarea readonly rows="16" aria-label="CV text">' + esc(g.cv_text) + "</textarea></div>" : "") +
      (g.cover_text ? '<div class="me-doc"><div class="me-doc-head"><h3>Cover letter</h3><div class="sv-actions">' +
        '<button type="button" class="sv-btn-outline" data-copy="cover">Copy text</button>' +
        '<button type="button" class="sv-btn-outline" data-docx="cover">Download .docx</button>' +
        '<button type="button" class="sv-btn-outline" data-letter="rewrite">Rewrite letter</button></div></div>' +
        '<textarea readonly rows="14" aria-label="Cover letter text">' + esc(g.cover_text) + "</textarea></div>" : "") +
      (removed ? '<details class="me-removed"><summary>Lines the fact check took out (' + g.removed.length + ")</summary><ul>" + removed + "</ul></details>" : "");
  }

  function saveCurrent(btn) {
    var f = $("#app-form");
    var body = {
      id: current.id, company: f.company.value.trim(), role: f.role.value.trim(), url: f.url.value.trim(),
      status: f.status.value, applied_on: f.applied_on.value || null, notes: f.notes.value, jd: f.jd.value,
      contact: f.contact.value,
    };
    if (body.status === "applied" && !body.applied_on) body.applied_on = new Date().toISOString().slice(0, 10);
    if (btn) busy(btn, true, "Saving"); else say($("#app-msg"), "Saving…");
    return call("save", body).then(function () {
      say($("#app-msg"), "Saved.");
      return refreshDesk();
    }).catch(function (e) { say($("#app-msg"), e.message); })
      .then(function () { if (btn) busy(btn, false); });
  }

  function saveContact(appId, choice) {
    if (!current || !sameId(current.id, appId)) return Promise.resolve();
    var f = $("#app-form");
    f.contact.value = JSON.stringify(choice);
    return call("save", { id: current.id, company: f.company.value.trim(), role: f.role.value.trim(), url: f.url.value.trim(),
      status: f.status.value, applied_on: f.applied_on.value || null, notes: f.notes.value, jd: f.jd.value, contact: f.contact.value });
  }

  function writeCurrent(op) {
    op = op === "cv" ? "cv" : "tailor";
    say($("#app-msg"), "");
    if (job && job.running) { say($("#app-msg"), "Wait for the current run to finish."); return; }
    askRun(op).then(function (ok) { if (ok) writeNow(ok, op); });
  }
  function writeNow(choice, op) {
    var f = $("#app-form");
    if (choice && choice !== true) f.contact.value = JSON.stringify(choice);
    call("save", { id: current.id, company: f.company.value.trim(), role: f.role.value.trim(), url: f.url.value.trim(),
      status: f.status.value, applied_on: f.applied_on.value || null, notes: f.notes.value, jd: f.jd.value,
      contact: f.contact.value })
      .then(function () { return runJob(op || "tailor", current.id, true); })
      .catch(function (e) { say($("#app-msg"), e.message); });
  }


  function download(kind, btn) {
    var g = $("#gen")._gen;
    if (!g) { say($("#app-msg"), "Write it again; nothing is stored."); return; }
    busy(btn, true, "Preparing");
    call("docx", { kind: kind, cv: g.cv || g.head, cover: g.cover_text, company: g.company || (current && current.company) }, true).then(function (r) {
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
    function signedIn(d) {
      save({ access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() + d.expires_in * 1000 });
      say($("#signin-msg"), "");
      $("#signin-form").password.value = "";
      show("desk");
      refreshDesk();
    }

    // Unsigned calls for sign-in: the page sends only a password; the owner email stays on the server.
    function publicCall(op, body) {
      return fetch(FN, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: KEY },
        body: JSON.stringify(Object.assign({ op: op }, body)),
      }).catch(function () { throw new Error("Check your connection."); })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok) throw new Error(d.error || "Sign-in failed. Try again in a minute.");
            return d;
          });
        });
    }

    $("#signin-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var f = ev.target, btn = f.querySelector("button");
      busy(btn, true, "Signing in");
      publicCall("signin", { password: f.password.value }).then(signedIn)
        .catch(function (e) { say($("#signin-msg"), e.message); })
        .then(function () { busy(btn, false); });
    });

    $("#link-btn").addEventListener("click", function (ev) {
      var btn = ev.currentTarget;
      busy(btn, true, "Sending");
      publicCall("signin_link", { redirect: location.origin + location.pathname }).then(function () {
        say($("#signin-msg"), "A sign-in link is on its way to your email. Open it on this device, then set a new password.");
      }).catch(function (e) { say($("#signin-msg"), e.message); })
        .then(function () { busy(btn, false); });
    });

    $("#hdr-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var f = ev.target, btn = f.querySelector("button");
      ask({ title: "Save the CV header?", text: "New CVs use these phones, this email and these location lines.", yes: "Yes, save" }).then(function (ok) {
        if (!ok) return;
        if (btn) busy(btn, true, "Saving"); else say($("#app-msg"), "Saving…");
        call("header", { phone_lt: f.phone_lt.value, phone_uk: f.phone_uk.value, email: f.email.value, locations: f.locations.value })
          .then(function () { say($("#hdr-msg"), "Saved."); return refreshDesk(); })
          .catch(function (e) { say($("#hdr-msg"), e.message); })
          .then(function () { busy(btn, false); });
      });
    });


    $("#pw-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var f = ev.target, btn = f.querySelector("button");
      if (f.password.value !== f.again.value) { say($("#pw-msg"), "The two passwords differ."); return; }
      ask({ title: "Set this password?", text: "From now on you sign in with this password.", yes: "Yes, set it" }).then(function (ok) {
        if (!ok) return;
        if (btn) busy(btn, true, "Saving"); else say($("#app-msg"), "Saving…");
        token().then(function (tk) {
          return fetch(SUPA + "/auth/v1/user", {
            method: "PUT",
            headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + tk },
            body: JSON.stringify({ password: f.password.value }),
          });
        }).then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok) throw new Error(d.msg || d.error_description || d.message || "The password could not be set.");
            f.reset();
            say($("#pw-msg"), "Password set. Use it next time you sign in.");
          });
        }).catch(function (e) { say($("#pw-msg"), e.message); })
          .then(function () { busy(btn, false); });
      });
    });

    $("#signout").addEventListener("click", function () {
      ask({ title: "Sign out?", text: "You sign back in with your password.", yes: "Yes, sign out" }).then(function (ok) { if (ok) signOut(); });
    });
    function signOut() {
      var s = load();
      save(null);
      if (s) fetch(SUPA + "/auth/v1/logout", { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + s.access_token } });
      show("signin");
    }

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

    $("#match-filter").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-mf]");
      if (!b || !leadsData) return;
      matchFilter = b.dataset.mf;
      Array.prototype.forEach.call($("#match-filter").children, function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      renderMatches();
    });

    $("#scan-now").addEventListener("click", function (ev) {
      var btn = ev.currentTarget;
      ask({ title: "Run a scan now?", text: "Reads every automatic source due today, then scores the new listings. It takes a few minutes; keep this page open.",
        cost: "Scoring costs under USD 0.01 a listing.", yes: "Yes, scan" }).then(function (ok) { if (ok) scanNow(btn); });
    });
    $("#scan-stop").addEventListener("click", function (ev) {
      var btn = ev.currentTarget;
      ask({ title: "Stop the scan?", text: "It stops after the current step. Listings found so far stay and are scored by the next scan.", yes: "Yes, stop", danger: true })
        .then(function (ok) {
          if (!ok) return;
          scanStop = true;
          btn.hidden = true;
          say($("#matches-msg"), "Stopping after the current step.");
        });
    });

    $("#matches").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-act]");
      if (!b) return;
      var li = b.closest("[data-lead]");
      var id = Number(li.dataset.lead);
      var name = $("strong", li).textContent;
      var applying = b.dataset.act === "apply";
      ask(applying
        ? { title: "Apply for this?", text: name + ". It becomes an application and the CV and cover letter are written now.", cost: COST.tailor, yes: "Yes, write the CV",
            header: headerGuess(leadText(id), null) }
        : { title: "Dismiss this match?", text: name + " leaves New matches and will not come back.", yes: "Yes, dismiss", danger: true })
        .then(function (ok) { if (ok) act(ok); });
      function act(choice) {
      busy(b, true, applying ? "Starting" : "Dismissing");
      if (b.dataset.act === "dismiss") {
        call("lead_dismiss", { id: id }).then(refreshLeads).catch(function (e) { say($("#matches-msg"), e.message); busy(b, false); });
        return;
      }
      // Apply: the match becomes an application and the CV and cover letter start writing at once.
      call("lead_keep", { id: id, contact: choice && choice !== true ? JSON.stringify(choice) : null }).then(function (r) {
        return refreshLeads().then(refreshDesk)
          .then(function () { return openApp(r.application_id); })
          .then(function () { return runJob("tailor", r.application_id, true); });
      }).catch(function (e) { say($("#matches-msg"), e.message); busy(b, false); });
      }
    });

    $("#due").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-act=checked]");
      if (!b) return;
      var li = b.closest("[data-source]");
      ask({ title: "Mark as checked?", text: $("a", li).textContent + " leaves today's by-hand list.", yes: "Yes, checked" }).then(function (ok) {
        if (!ok) return;
        call("source_checked", { id: Number(li.dataset.source) }).then(refreshLeads)
          .catch(function (e) { say($("#matches-msg"), e.message); });
      });
    });

    $("#kw-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var btn = ev.submitter, form = ev.target;
      var nk = form.keywords.value.split("\n").filter(function (x) { return x.trim(); }).length;
      var nx = form.exclude.value.split("\n").filter(function (x) { return x.trim(); }).length;
      ask({ title: "Save the keywords?", text: nk + " keywords and " + nx + " exclusions. The next scan uses them.", yes: "Yes, save" }).then(function (ok) {
      if (!ok) return;
      if (btn) busy(btn, true, "Saving"); else say($("#app-msg"), "Saving…");
      call("keywords", { keywords: form.keywords.value, exclude: form.exclude.value }).then(function (r) {
        say($("#kw-msg"), r.keywords.length + " keywords and " + r.exclude.length + " exclusions saved. The next scan uses them.");
      }).catch(function (e) { say($("#kw-msg"), e.message); }).then(function () { busy(btn, false); });
      });
    });

    $("#apps").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-id]");
      if (b) openApp(Number(b.dataset.id));
    });

    $("#app-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var btn = ev.submitter;
      ask({ title: "Save the changes?", text: ((current && current.company) || "This application") + " is updated.", yes: "Yes, save" })
        .then(function (ok) { if (ok) saveCurrent(btn); });
    });
    // Status and date save on change; the Save button covers the other fields.
    ["status", "applied_on"].forEach(function (name) {
      $("#app-form")[name].addEventListener("change", function () {
        if (!current) return;
        var f = $("#app-form");
        if (name === "status" && f.status.value === "applied" && !f.applied_on.value) f.applied_on.value = new Date().toISOString().slice(0, 10);
        saveCurrent(null);
      });
    });
    $("#pending-mine").addEventListener("click", function () { resolvePending("desk"); });
    $("#pending-brain").addEventListener("click", function () { resolvePending("brain"); });
    $("#write").addEventListener("click", function () { writeCurrent("tailor"); });
    $("#write-cv").addEventListener("click", function () { writeCurrent("cv"); });
    $("#write-letter").addEventListener("click", function () { if (current) runJob("letter", current.id); });
    $("#research-btn").addEventListener("click", researchCurrent);
    $("#job").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-job]");
      if (!b || !job) return;
      if (b.dataset.job === "stop") stopJob();
      if (b.dataset.job === "clear") clearJob();
      if (b.dataset.job === "show") showResult();
      if (b.dataset.job === "retry") {
        if (job.op === "research") researchCurrent();
        else if (job.op === "letter") runJob("letter", job.appId);
        else writeCurrent(job.op);
      }
      if (b.dataset.job === "details") {
        var compact = $("#job").classList.toggle("is-compact");
        b.setAttribute("aria-expanded", String(!compact));
        b.textContent = compact ? "Details" : "Hide details";
      }
    });
    $("#app-dialog").addEventListener("close", function () { if (job && job.running) showToast(); });
    $("#toast-stop").addEventListener("click", stopJob);
    $("#toast-open").addEventListener("click", function () {
      if (!job) return;
      openApp(job.appId).then(function () { $("#app-dialog").scrollTop = 0; if (!job.running && !job.failed) showResult(); });
    });
    $("#research-copy").addEventListener("click", function (ev) { if ($("#research")._brief) copy($("#research")._brief, ev.currentTarget); });
    $("#delete").addEventListener("click", function () {
      if (!current) return;
      var id = current.id;
      ask({ title: "Delete this application?", text: (current.company || "This application") + ", with every CV, cover letter and brief written for it. This cannot be undone.",
        yes: "Yes, delete", danger: true }).then(function (ok) {
        if (!ok) return;
        call("delete", { id: id }).then(function () { $("#app-dialog").close(); refreshDesk(); })
          .catch(function (e) { say($("#app-msg"), e.message); });
      });
    });
    $("#close").addEventListener("click", function () { $("#app-dialog").close(); });

    $("#gen").addEventListener("click", function (ev) {
      var g = $("#gen")._gen;
      var c = ev.target.closest("[data-copy]");
      if (c && g) copy(c.dataset.copy === "cover" ? g.cover_text : g.cv_text, c);
      var d = ev.target.closest("[data-docx]");
      if (d && g) download(d.dataset.docx, d);
      if (ev.target.closest("[data-letter]") && current) runJob("letter", current.id);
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
