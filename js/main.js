/* Georgetown Donuts — site behaviour. No dependencies, no inline handlers (CSP-safe). */
(function () {
  "use strict";
  document.documentElement.classList.add("js");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  document.addEventListener("DOMContentLoaded", function () {
    initHeader();
    initNav();
    initReveals();
    initCounters();
    initMarquee();
    initHours();
    initPreorder();
    var y = document.querySelector("[data-year]");
    if (y) y.textContent = String(new Date().getFullYear());
  });

  function initHeader() {
    var header = document.querySelector("[data-header]");
    if (!header) return;
    var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 12); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  function initNav() {
    var toggle = document.querySelector("[data-nav-toggle]");
    var nav = document.querySelector("[data-nav]");
    if (!toggle || !nav) return;
    var setOpen = function (open) {
      toggle.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
    };
    toggle.addEventListener("click", function () { setOpen(toggle.getAttribute("aria-expanded") !== "true"); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") { setOpen(false); toggle.focus(); }
    });
  }

  /* Scroll-triggered reveals, staggered 100ms within each parent */
  function initReveals() {
    var items = document.querySelectorAll(".reveal");
    var groups = new Map();
    items.forEach(function (el) {
      var p = el.parentElement;
      var n = groups.get(p) || 0;
      el.style.setProperty("--i", String(n));
      groups.set(p, n + 1);
    });
    if (reduceMotion.matches || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-in"); });
      return;
    }
    var watchers = new Map();
    items.forEach(function (el) {
      var target = el.matches(".display .line") ? el.parentElement : el;
      if (!watchers.has(target)) watchers.set(target, []);
      watchers.get(target).push(el);
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        watchers.get(entry.target).forEach(function (el) { el.classList.add("is-in"); });
        io.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.12 });
    watchers.forEach(function (_, target) { io.observe(target); });
  }

  /* Count-ups: 0 -> data-count when scrolled into view. Real value stays in the HTML. */
  function initCounters() {
    var els = document.querySelectorAll("[data-count]");
    if (!els.length || reduceMotion.matches || !("IntersectionObserver" in window)) return;
    var format = function (el, v) {
      var d = parseInt(el.dataset.decimals || "0", 10);
      return (el.dataset.prefix || "") + v.toFixed(d) + (el.dataset.suffix || "");
    };
    var run = function (el) {
      var target = parseFloat(el.dataset.count);
      var duration = 1800, start = null;
      var step = function (t) {
        if (start === null) start = t;
        var p = Math.min((t - start) / duration, 1);
        el.textContent = format(el, target * (1 - Math.pow(1 - p, 4)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { run(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.6 });
    els.forEach(function (el) {
      var sr = document.createElement("span");
      sr.className = "visually-hidden";
      sr.textContent = format(el, parseFloat(el.dataset.count));
      el.after(sr);
      el.setAttribute("aria-hidden", "true");
      el.textContent = format(el, 0);
      io.observe(el);
    });
  }

  function initMarquee() {
    var btn = document.querySelector("[data-marquee-toggle]");
    if (!btn) return;
    var wrap = btn.closest(".marquee");
    btn.addEventListener("click", function () {
      var paused = wrap.classList.toggle("is-paused");
      btn.setAttribute("aria-pressed", String(paused));
      btn.textContent = paused ? "Play scrolling menu" : "Pause scrolling menu";
    });
  }

  /* ---------------------------------------------------------------------
     Live hours. The shop edits data/hours.json; the page works out
     "open now / closes in / opens at" in Central Time for every visitor.
     --------------------------------------------------------------------- */
  var DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  var DAY_NAMES = { sun: "Sunday", mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday" };
  var FALLBACK = {
    timezone: "America/Chicago",
    weekly: { mon: { open: "05:00", close: "13:00" }, tue: { open: "05:00", close: "13:00" }, wed: { open: "05:00", close: "13:00" },
      thu: { open: "05:00", close: "13:00" }, fri: { open: "05:00", close: "13:00" }, sat: { open: "05:00", close: "13:00" }, sun: { open: "05:00", close: "13:00" } },
    exceptions: [], notice: ""
  };

  function initHours() {
    var render = function (cfg) {
      update(cfg);
      setInterval(function () { update(cfg); }, 30000);
    };
    if (!window.fetch) { render(FALLBACK); return; }
    fetch("data/hours.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (cfg) { render(sanitizeHours(cfg)); })
      .catch(function () { render(FALLBACK); });
  }

  var TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  function sanitizeHours(cfg) {
    var out = { timezone: "America/Chicago", weekly: {}, exceptions: [], notice: "", soldOutNote: "" };
    if (!cfg || typeof cfg !== "object") return FALLBACK;
    DAYS.forEach(function (d) {
      var h = cfg.weekly && cfg.weekly[d];
      out.weekly[d] = h && TIME_RE.test(h.open) && TIME_RE.test(h.close) ? { open: h.open, close: h.close } : null;
    });
    (Array.isArray(cfg.exceptions) ? cfg.exceptions : []).forEach(function (e) {
      if (!e || !DATE_RE.test(e.date)) return;
      out.exceptions.push({
        date: e.date, closed: !!e.closed,
        open: TIME_RE.test(e.open) ? e.open : null, close: TIME_RE.test(e.close) ? e.close : null,
        label: typeof e.label === "string" ? e.label.slice(0, 60) : ""
      });
    });
    if (typeof cfg.notice === "string") out.notice = cfg.notice.slice(0, 200);
    if (typeof cfg.soldOutNote === "string") out.soldOutNote = cfg.soldOutNote.slice(0, 300);
    return out;
  }

  /* Current date/time parts in Central Time, regardless of visitor's zone */
  function centralNow(offsetDays) {
    var d = new Date(Date.now() + (offsetDays || 0) * 864e5);
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short"
    }).formatToParts(d);
    var o = {};
    parts.forEach(function (p) { o[p.type] = p.value; });
    return {
      date: o.year + "-" + o.month + "-" + o.day,
      day: o.weekday.toLowerCase().slice(0, 3),
      minutes: parseInt(o.hour, 10) * 60 + parseInt(o.minute, 10)
    };
  }
  function toMin(t) { var p = t.split(":"); return parseInt(p[0], 10) * 60 + parseInt(p[1], 10); }
  function fmt(t) {
    var m = toMin(t), h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return h + (mm ? ":" + String(mm).padStart(2, "0") : "") + " " + ap;
  }
  function dur(mins) {
    var h = Math.floor(mins / 60), m = mins % 60;
    return (h ? h + " hr " : "") + (m ? m + " min" : "").trim();
  }
  function hoursFor(cfg, info) {
    var ex = cfg.exceptions.filter(function (e) { return e.date === info.date; })[0];
    if (ex) {
      if (ex.closed) return { closed: true, label: ex.label };
      if (ex.open && ex.close) return { open: ex.open, close: ex.close, label: ex.label };
    }
    var w = cfg.weekly[info.day];
    return w ? { open: w.open, close: w.close } : { closed: true };
  }

  function update(cfg) {
    var now = centralNow(0);
    var today = hoursFor(cfg, now);
    var state, sub, isOpen = false;

    if (!today.closed && now.minutes >= toMin(today.open) && now.minutes < toMin(today.close)) {
      isOpen = true;
      var left = toMin(today.close) - now.minutes;
      state = "Open now";
      sub = "Closes at " + fmt(today.close) + (left <= 90 ? " (in " + dur(left) + ")" : "") + ". Case may sell out sooner.";
    } else if (!today.closed && now.minutes < toMin(today.open)) {
      state = "Closed, opens at " + fmt(today.open);
      sub = "Opens in " + dur(toMin(today.open) - now.minutes) + ". Fryers are already on.";
    } else {
      var next = null, label = "";
      for (var i = 1; i <= 7; i++) {
        var info = centralNow(i), h = hoursFor(cfg, info);
        if (!h.closed) { next = h; label = i === 1 ? "tomorrow" : DAY_NAMES[info.day]; break; }
      }
      state = today.closed && today.label ? "Closed today for " + today.label : "Closed for today";
      sub = next ? "Back " + label + " at " + fmt(next.open) + "." : "Check back soon.";
    }

    var live = document.querySelector("[data-live]");
    if (live) {
      live.classList.toggle("is-open", isOpen);
      live.classList.toggle("is-closed", !isOpen);
      live.querySelector("[data-live-state]").textContent = state;
      live.querySelector("[data-live-sub]").textContent = sub;
    }
    var pill = document.querySelector("[data-status]");
    if (pill) {
      pill.classList.toggle("is-open", isOpen);
      pill.classList.toggle("is-closed", !isOpen);
      pill.querySelector("[data-status-text]").textContent = isOpen ? "Open now · until " + fmt(today.close) : state;
    }

    /* weekly table: highlight today, show this week's exceptions */
    document.querySelectorAll("[data-week] tr").forEach(function (tr) { tr.classList.remove("is-today", "is-exception"); });
    for (var d = 0; d < 7; d++) {
      var info2 = centralNow(d), h2 = hoursFor(cfg, info2);
      var row = document.querySelector('[data-week] tr[data-day="' + info2.day + '"]');
      if (!row) continue;
      var cell = row.querySelector("td");
      if (h2.closed) cell.textContent = "Closed" + (h2.label ? " (" + h2.label + ")" : "");
      else cell.textContent = fmt(h2.open) + " – " + fmt(h2.close) + (h2.label ? " (" + h2.label + ")" : "");
      if (h2.label) row.classList.add("is-exception");
      if (d === 0) row.classList.add("is-today");
    }

    var notice = document.querySelector("[data-notice]");
    if (notice) { notice.textContent = cfg.notice || ""; notice.hidden = !cfg.notice; }
    var so = document.querySelector("[data-soldout]");
    if (so && cfg.soldOutNote) so.textContent = cfg.soldOutNote;
  }

  /* ---------------------------------------------------------------------
     Pre-order form: steppers, live box count, validation (UX only).
     --------------------------------------------------------------------- */
  function initPreorder() {
    var form = document.querySelector("[data-form]");
    if (!form) return;
    var status = form.querySelector("[data-form-status]");
    var total = form.querySelector("[data-total]");
    var qtys = form.querySelectorAll(".stepper input");

    var clamp = function (input) {
      var v = parseInt(input.value, 10);
      if (isNaN(v) || v < 0) v = 0;
      if (v > 20) v = 20;
      input.value = String(v);
      return v;
    };
    var recount = function () {
      var n = 0;
      qtys.forEach(function (q) { n += clamp(q); });
      total.textContent = n === 1 ? "1 box" : n + " boxes";
      return n;
    };
    form.querySelectorAll("[data-step]").forEach(function (b) {
      b.addEventListener("click", function () {
        var input = b.parentElement.querySelector("input");
        input.value = String(clamp(input) + parseInt(b.dataset.step, 10));
        recount();
      });
    });
    qtys.forEach(function (q) { q.addEventListener("change", recount); });

    /* earliest pickup: tomorrow (Central Time) */
    var date = form.elements.date;
    var tomorrow = centralNow(1).date;
    date.min = tomorrow;
    date.max = centralNow(60).date;

    var phoneRe = /^[0-9()+.\-\s]{10,20}$/;
    var rules = {
      name: function (v) { return v.length >= 2 ? "" : "Please enter your name."; },
      phone: function (v) { return phoneRe.test(v) && v.replace(/\D/g, "").length >= 10 ? "" : "Please enter a 10-digit phone number, like 512-555-0123."; },
      date: function (v) { return v && v >= tomorrow ? "" : "Pick a pickup date from tomorrow on. For today, give us a call."; },
      time: function (v) { return v ? "" : "Choose a pickup time."; }
    };
    var check = function (name) {
      var field = form.elements[name];
      var msg = rules[name](field.value.trim());
      field.setAttribute("aria-invalid", msg ? "true" : "false");
      document.getElementById(name + "-err").textContent = msg;
      return !msg;
    };
    Object.keys(rules).forEach(function (name) {
      form.elements[name].addEventListener("blur", function () { if (form.elements[name].value) check(name); });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.elements.website.value) return; // honeypot
      var firstBad = null;
      var orderErr = document.getElementById("order-err");
      if (recount() === 0) {
        orderErr.textContent = "Add at least one box to your order.";
        firstBad = qtys[0];
      } else {
        orderErr.textContent = "";
      }
      Object.keys(rules).forEach(function (name) {
        if (!check(name) && !firstBad) firstBad = form.elements[name];
      });
      if (firstBad) { firstBad.focus(); status.textContent = ""; return; }
      // TODO before launch: POST to a form service or the shop's email, and validate again on the server.
      status.textContent = "Thanks! In the live site, the shop would text you to confirm. This demo didn't send anything.";
      form.reset();
      recount();
    });
  }
})();
