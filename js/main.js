// Deeaura Arch Studio — landing page interactions
(() => {
  const $ =(s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // ---------- Sending forms to the studio ----------
  // Posts the form to the Google Apps Script in js/config.js, which notifies the studio.
  // The visitor's WhatsApp is never opened. Returns true only when the studio has received it.
  const SEND_ERROR = "Sorry, this could not be sent right now. Please try again in a few minutes.";
  let lastTry = {}; // a retry of the same form keeps its id, so the studio never gets it twice
  const sendToStudio = async (data) => {
    const url = window.SITE_CONFIG?.sendUrl;
    if (!url) {
      console.warn("Forms are not connected yet: add sendUrl in js/config.js (see backend/SETUP.md).");
      return false;
    }
    const content = JSON.stringify(data);
    if (lastTry.content !== content) {
      lastTry = { content, id: Date.now().toString(36) + Math.random().toString(36).slice(2) };
    }
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 30000);
    try {
      // A plain-text body, because Apps Script does not support the browser's CORS preflight
      const body = JSON.stringify({ ...data, id: lastTry.id });
      const res = await fetch(url, { method: "POST", body, signal: abort.signal });
      const ok = (await res.json()).ok === true;
      if (ok) lastTry = {};
      return ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };
  const setBusy = (btn, busy) => {
    if (busy) btn.dataset.label = btn.textContent;
    btn.disabled = busy;
    btn.textContent = busy ? "Sending…" : btn.dataset.label;
  };

  // ---------- Mobile menu ----------
  const menuBtn = $("#menuBtn");
  const menu = $("#mainNav");
  const setMenu = (open) => {
    menu.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  menuBtn.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("click", (e) => { if (!e.target.closest("#header")) setMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.classList.contains("open")) { setMenu(false); menuBtn.focus(); }
  });

  // ---------- Pill groups (single-select) ----------
  $$(".pills").forEach((group) => {
    group.addEventListener("click", (e) => {
      const pill = e.target.closest(".pill");
      if (!pill) return;
      $$(".pill", group).forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      group.dispatchEvent(new Event("change", { bubbles: true }));
    });
  });

  // ---------- Two-step lead form ----------
  const form = $("#lead");
  const ring = $("#stepRing");
  const label = $("#stepLabel");
  const error = $("#formError");
  let leadNote = ""; // extra line for the enquiry, set by the button the visitor came from

  const showStep = (n) => {
    $$(".step", form).forEach((s) => s.classList.toggle("active", s.dataset.step === String(n)));
    if (n <= 2) {
      ring.style.setProperty("--p", n * 50);
      label.textContent = `${n}/2`;
    } else {
      ring.style.setProperty("--p", 100);
      label.textContent = "✓";
    }
    error.textContent = "";
  };

  const validateStep1 = () => {
    const name = form.elements["name"];
    const phone = form.elements["phone"];
    const city = form.elements["city"];
    phone.value = phone.value.replace(/\D/g, "");
    const checks = [
      [name, name.value.trim().length >= 2, "Please enter your name."],
      [phone, /^[6-9]\d{9}$/.test(phone.value), "Please enter a valid 10-digit mobile number."],
      [city, city.value !== "", "Please select your city."],
    ];
    let msg = "";
    checks.forEach(([field, ok, m]) => {
      field.classList.toggle("invalid", !ok);
      if (!ok && !msg) msg = m;
    });
    error.textContent = msg;
    return !msg;
  };

  const goToStep2 = () => { if (validateStep1()) showStep(2); };
  $("#nextStep").addEventListener("click", goToStep2);
  $("#prevStep").addEventListener("click", () => showStep(1));
  form.addEventListener("input", (e) => e.target.classList.remove("invalid"));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = $("[type=submit]", form);
    if (submitBtn.disabled) return; // already sending
    // Pressing Enter in step 1 submits the form: treat it as "Next" so step 2 isn't skipped.
    if ($(".step.active", form).dataset.step === "1") { goToStep2(); return; }
    const pick = (name) => $(`.pills[data-name="${name}"] .pill.active`, form)?.textContent.trim();
    const lead = {
      name: form.elements["name"].value.trim(),
      phone: "+91" + form.elements["phone"].value,
      whatsapp: form.elements["whatsapp"].checked,
      city: form.elements["city"].value,
      property: pick("property"),
      scope: pick("scope"),
      when: pick("when"),
    };
    error.textContent = "";
    setBusy(submitBtn, true);
    const sent = await sendToStudio({
      type: "enquiry",
      website: form.elements["website"].value,
      name: lead.name,
      phone: lead.phone,
      city: lead.city,
      property: lead.property,
      requirement: lead.scope,
      start: lead.when,
      whatsappUpdates: lead.whatsapp ? "Yes" : "No",
      note: leadNote,
    });
    setBusy(submitBtn, false);
    if (!sent) { error.textContent = SEND_ERROR; return; } // keep the details so they can retry
    $("#doneName").textContent = lead.name.split(" ")[0];
    showStep(3);
  });

  // Select the form pill with this text, e.g. selectPill("property", "3 BHK")
  const selectPill = (group, text) => {
    const pills = $$(`.pills[data-name="${group}"] .pill`, form);
    const match = pills.find((p) => p.textContent.trim() === text);
    if (match) pills.forEach((p) => p.classList.toggle("active", p === match));
  };

  // "Get Free Quote" buttons → scroll to form and highlight it.
  // data-property / data-scope preselect the form, data-note is added to the enquiry message.
  $$(".js-quote").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if ($(".step.active", form).dataset.step === "3") showStep(1); // allow another enquiry
      if (btn.dataset.property) selectPill("property", btn.dataset.property);
      if (btn.dataset.scope) selectPill("scope", btn.dataset.scope);
      leadNote = btn.dataset.note || "";
      form.scrollIntoView({ behavior: "smooth", block: "center" });
      form.classList.remove("pulse");
      void form.offsetWidth;
      form.classList.add("pulse");
      setTimeout(() => form.elements["name"].focus({ preventScroll: true }), 600);
    });
  });

  // ---------- Stat counters ----------
  const animateCount = (el) => {
    const target = parseFloat(el.dataset.count);
    const decimals = Number(el.dataset.decimals || 0);
    const suffix = el.dataset.suffix || "";
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / 1400, 1);
      el.textContent = (target * (1 - Math.pow(1 - p, 3))).toFixed(decimals) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { animateCount(en.target); io.unobserve(en.target); }
    });
  }, { threshold: 0.4 });
  $$("[data-count]").forEach((el) => io.observe(el));

  // ---------- Budget carousel ----------
  const carousel = $("#budgetCarousel");
  $$(".car-btns .round").forEach((b) => {
    b.addEventListener("click", () => {
      const card = $(".b-card", carousel);
      const step = card.offsetWidth + 18;
      carousel.scrollBy({ left: step * Number(b.dataset.dir), behavior: "smooth" });
    });
  });

  // ---------- Cost estimator ----------
  // Indicative ranges in lakhs (₹). Adjust these to match your real pricing.
  const RATES = {
    home:     { essential: [2.2, 3.0], premium: [3.2, 4.5], luxe: [5.0, 7.0] }, // per BHK
    kitchen:  { essential: [1.5, 2.2], premium: [2.5, 3.5], luxe: [4.0, 6.0] }, // flat
    wardrobe: { essential: [0.6, 0.9], premium: [0.9, 1.3], luxe: [1.5, 2.2] }, // per bedroom
  };
  const NOTES = {
    home: "Covers modular kitchen, wardrobes, living & dining, false ceiling and painting.",
    kitchen: "Includes cabinets, countertop, hardware and installation.",
    wardrobe: "One wardrobe per bedroom, with fittings and installation.",
  };
  const fmt = (l) => (l >= 1 ? `₹${(Math.round(l * 10) / 10).toString()}L` : `₹${Math.round(l * 100)}K`);
  const calcVal = (k) => $(`.pills[data-calc="${k}"] .pill.active`).dataset.val;
  const updateCalc = () => {
    const scope = calcVal("scope");
    const size = Number(calcVal("size"));
    const [lo, hi] = RATES[scope][calcVal("pkg")];
    const mult = scope === "kitchen" ? 1 + (size - 1) * 0.15 : size;
    $("#calcRange").textContent = `${fmt(lo * mult)} – ${fmt(hi * mult)}`;
    $("#calcNote").textContent = NOTES[scope];

    // Carry the chosen options into the enquiry form when "Get Exact Quote" is clicked
    const picked = (k) => $(`.pills[data-calc="${k}"] .pill.active`).textContent.trim();
    const quote = $("#calcQuote").dataset;
    quote.property = size === 4 ? "4+ BHK / Villa" : `${size} BHK`;
    quote.scope = { home: "Full interiors", kitchen: "Modular kitchen", wardrobe: "Wardrobes" }[scope];
    quote.note = `Website estimate for ${picked("scope")}, ${picked("size")}, ${picked("pkg")}: ${$("#calcRange").textContent}`;
  };
  $(".calc").addEventListener("change", updateCalc);
  updateCalc();

  // ---------- Reviews: show approved reviews ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const starText = (n) => "★".repeat(n) + "☆".repeat(5 - n);
  const grid = $("#reviewGrid");
  const showReviews = (reviews) => { grid.innerHTML = reviews.length
    ? reviews.map((r) => {
        const rating = Math.max(1, Math.min(5, Math.round(r.rating || 5)));
        const meta = [r.project, r.city].filter(Boolean).map(esc).join(" · ");
        return `<blockquote>
          <span class="rv-stars" aria-label="${rating} out of 5 stars">${starText(rating)}</span>
          <p>"${esc(r.text)}"</p>
          <cite><b>${esc(r.name)}</b>${meta}</cite>
        </blockquote>`;
      }).join("")
    : `<p class="rv-empty">No reviews yet. Be the first to share your experience!</p>`;
  };
  // The Google script returns only the reviews the studio has approved.
  const loadReviews = async () => {
    try {
      const res = await fetch(`${window.SITE_CONFIG.sendUrl}?action=reviews`);
      showReviews((await res.json()).reviews);
    } catch {
      grid.innerHTML = `<p class="rv-empty">Reviews could not be loaded right now.</p>`;
    }
  };
  loadReviews();

  // ---------- Reviews: write-a-review popup ----------
  const dialog = $("#reviewDialog");
  const rForm = $("#reviewForm");
  const rError = $("#reviewError");
  const starBtns = $$("#starInput button");
  let rating = 0;

  const paintStars = (n) => starBtns.forEach((b) => {
    const on = Number(b.dataset.v) <= n;
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", String(Number(b.dataset.v) === rating));
  });
  starBtns.forEach((b) => {
    b.addEventListener("click", () => { rating = Number(b.dataset.v); paintStars(rating); rError.textContent = ""; });
    b.addEventListener("mouseenter", () => paintStars(Number(b.dataset.v)));
    b.addEventListener("mouseleave", () => paintStars(rating));
  });

  const openReview = () => {
    rForm.reset();
    rForm.classList.remove("sent");
    rating = 0;
    paintStars(0);
    rError.textContent = "";
    dialog.showModal();
  };
  $("#openReview").addEventListener("click", openReview);
  // A link ending in #review opens the review form directly, to send to clients
  const openFromLink = () => { if (location.hash === "#review" && !dialog.open) openReview(); };
  window.addEventListener("hashchange", openFromLink);
  openFromLink();
  $("#closeReview").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

  rForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = $("[type=submit]", rForm);
    if (submitBtn.disabled) return; // already sending
    const name = rForm.elements["rname"].value.trim();
    const text = rForm.elements["rtext"].value.trim();
    let msg = "";
    if (!rating) msg = "Please choose a star rating.";
    else if (name.length < 2) msg = "Please enter your name.";
    else if (text.length < 10) msg = "Please write a few words about your experience.";
    rForm.elements["rname"].classList.toggle("invalid", !!rating && name.length < 2);
    rForm.elements["rtext"].classList.toggle("invalid", !!rating && name.length >= 2 && text.length < 10);
    rError.textContent = msg;
    if (msg) return;

    setBusy(submitBtn, true);
    const sent = await sendToStudio({
      type: "review",
      website: rForm.elements["website"].value,
      rating,
      name,
      project: rForm.elements["rproject"].value,
      area: rForm.elements["rcity"].value.trim(),
      review: text,
    });
    setBusy(submitBtn, false);
    if (!sent) { rError.textContent = SEND_ERROR; return; }
    rForm.classList.add("sent");
  });

  document.getElementById("year").textContent = new Date().getFullYear();
})();
