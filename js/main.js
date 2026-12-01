// Deeaura Arch Studio — landing page interactions
(() => {
  // Studio WhatsApp number that receives enquiries (country code + number, no "+" or spaces)
  const STUDIO_WHATSAPP = "917339419037";

  const $ =(s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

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

  $("#nextStep").addEventListener("click", () => { if (validateStep1()) showStep(2); });
  $("#prevStep").addEventListener("click", () => showStep(1));
  form.addEventListener("input", (e) => e.target.classList.remove("invalid"));

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validateStep1()) { showStep(1); return; }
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
    // Send the enquiry to the studio's WhatsApp as a ready-to-send message.
    const message = [
      "*New enquiry: Deeaura Arch Studio website*",
      "",
      `Name: ${lead.name}`,
      `Phone: ${lead.phone}`,
      `City: ${lead.city}`,
      `Property: ${lead.property}`,
      `Requirement: ${lead.scope}`,
      `Start: ${lead.when}`,
      `WhatsApp updates: ${lead.whatsapp ? "Yes" : "No"}`,
    ].join("\n");
    const waUrl = `https://wa.me/${STUDIO_WHATSAPP}?text=${encodeURIComponent(message)}`;
    $("#waSend").href = waUrl;
    $("#doneName").textContent = lead.name.split(" ")[0];
    showStep(3);
    window.open(waUrl, "_blank", "noopener");
  });

  // "Get Free Quote" buttons → scroll to form and highlight it
  $$(".js-quote").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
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
  };
  $(".calc").addEventListener("change", updateCalc);
  updateCalc();

  // ---------- Reviews: show approved reviews ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const starText = (n) => "★".repeat(n) + "☆".repeat(5 - n);
  const grid = $("#reviewGrid");
  const reviews = Array.isArray(window.REVIEWS) ? window.REVIEWS : [];
  grid.innerHTML = reviews.length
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
  $("#closeReview").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

  rForm.addEventListener("submit", (e) => {
    e.preventDefault();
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

    const message = [
      "*New review: Deeaura Arch Studio website*",
      "",
      `Rating: ${starText(rating)} (${rating}/5)`,
      `Name: ${name}`,
      `Project: ${rForm.elements["rproject"].value}`,
      `Area: ${rForm.elements["rcity"].value.trim() || "-"}`,
      "",
      `Review: ${text}`,
    ].join("\n");
    const url = `https://wa.me/${STUDIO_WHATSAPP}?text=${encodeURIComponent(message)}`;
    $("#reviewWa").href = url;
    rForm.classList.add("sent");
    window.open(url, "_blank", "noopener");
  });

  document.getElementById("year").textContent = new Date().getFullYear();
})();
