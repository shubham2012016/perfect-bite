/**
 * ==========================================================================
 * DENTIST WEBSITE TEMPLATE — CORE APPLICATION ENGINE
 * Zero-dependency vanilla JS.
 * Loads all clinic data from ./data/site-data.json and hydrates all 6 pages,
 * Google Maps integrations, and WhatsApp autofill booking forms.
 * ==========================================================================
 */

(function () {
  "use strict";

  const DATA_URL = "./data/site-data.json";
  let SITE_DATA = null;

  /* --------------------------------------------------------------------------
     UTILITIES
     -------------------------------------------------------------------------- */
  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function cleanDigits(phone) {
    return String(phone || "").replace(/[^\d]/g, "");
  }

  function buildWhatsAppUrl(number, message) {
    const cleanNum = cleanDigits(number);
    return `https://wa.me/${cleanNum}?text=${encodeURIComponent(message)}`;
  }

  function getMapsDirectionsUrl(contact) {
    const gm = contact && contact.googleMaps ? contact.googleMaps : {};
    if (gm.directionsUrl && gm.directionsUrl.trim()) {
      return gm.directionsUrl.trim();
    }
    if (gm.latitude && gm.longitude) {
      return `https://www.google.com/maps/search/?api=1&query=${gm.latitude},${gm.longitude}`;
    }
    const addr = contact && (contact.addressFull || contact.addressShort) ? contact.addressFull || contact.addressShort : "";
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
  }

  function getMapsEmbedUrl(contact) {
    const gm = contact && contact.googleMaps ? contact.googleMaps : {};
    if (gm.embedUrl && gm.embedUrl.trim()) {
      return gm.embedUrl.trim();
    }
    const query =
      gm.latitude && gm.longitude
        ? `${gm.latitude},${gm.longitude}`
        : (contact && (contact.addressFull || contact.addressShort)) || "";
    return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  }

  function formatReadableDate(isoDate) {
    if (!isoDate) return "Flexible / Earliest Available";
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function getTodayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getAllTreatmentOptions(data) {
    const main = (data.treatments || []).map((t) => ({
      id: t.id,
      name: t.name,
      startingPrice: t.startingPrice || "",
      duration: t.duration || "",
      priceNote: t.priceNote || "",
    }));
    const extra = ((data.booking && data.booking.extraTreatmentOptions) || []).map((e) => ({
      id: e.id,
      name: e.name,
      startingPrice: "",
      duration: "",
      priceNote: e.priceNote || "",
    }));
    return [...main, ...extra];
  }

  function findTreatmentByIdOrName(data, value) {
    if (!value) return null;
    const all = getAllTreatmentOptions(data);
    const v = String(value).toLowerCase().trim();
    return (
      all.find((t) => t.id.toLowerCase() === v) ||
      all.find((t) => t.name.toLowerCase() === v) ||
      null
    );
  }

  /* --------------------------------------------------------------------------
     THEME & SEO HYDRATION
     -------------------------------------------------------------------------- */
  function applyTheme(theme) {
    if (!theme) return;
    const root = document.documentElement;
    if (theme.primary) root.style.setProperty("--clr-primary", theme.primary);
    if (theme.primaryLight) root.style.setProperty("--clr-primary-light", theme.primaryLight);
    if (theme.accent) root.style.setProperty("--clr-accent", theme.accent);
    if (theme.accentHover) root.style.setProperty("--clr-accent-hover", theme.accentHover);
    if (theme.secondary) root.style.setProperty("--clr-secondary", theme.secondary);
  }

  function applySeo(data, pageKey) {
    const seo = (data.seo && data.seo[pageKey]) || {};
    if (seo.title) document.title = seo.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && seo.description) metaDesc.setAttribute("content", seo.description);

    const favicon = document.querySelector('link[rel="icon"]');
    if (favicon && data.clinic && data.clinic.favicon) {
      favicon.setAttribute("href", data.clinic.favicon);
    }

    // Inject/update LocalBusiness Dentist JSON-LD dynamically
    const existingLd = document.getElementById("dynamic-dentist-schema");
    const c = data.clinic || {};
    const ct = data.contact || {};
    const gm = ct.googleMaps || {};
    const schemaObj = {
      "@context": "https://schema.org",
      "@type": "Dentist",
      name: c.name,
      url: c.websiteUrl,
      telephone: ct.phoneRaw,
      email: ct.email,
      address: {
        "@type": "PostalAddress",
        streetAddress: ct.addressFull,
        addressLocality: c.area,
        addressRegion: c.city,
        addressCountry: c.country || "IN",
      },
      geo: {
        "@type": "GeoCoordinates",
        latitude: gm.latitude,
        longitude: gm.longitude,
      },
    };
    const scriptEl = existingLd || document.createElement("script");
    scriptEl.type = "application/ld+json";
    scriptEl.id = "dynamic-dentist-schema";
    scriptEl.textContent = JSON.stringify(schemaObj);
    if (!existingLd) document.head.appendChild(scriptEl);
  }

  /* --------------------------------------------------------------------------
     SHARED CHROME: TOP BAR, HEADER, FOOTER, FLOATING DOCK, MOBILE BAR, MODAL
     -------------------------------------------------------------------------- */
  function renderSharedChrome(data, pageKey) {
    const c = data.clinic || {};
    const ct = data.contact || {};
    const nav = data.navigation || {};
    const mapsUrl = getMapsDirectionsUrl(ct);
    const waUrl = buildWhatsAppUrl(ct.whatsappNumber, ct.whatsappDefaultMessage || `Hello ${c.name}, I want to book an appointment.`);

    // 1. Top Bar
    const topBar = document.getElementById("siteTopBar");
    if (topBar) {
      topBar.innerHTML = `
        <div class="container">
          <div class="top-bar-info">
            <a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" title="Open clinic location in Google Maps">
              <i class="fa-solid fa-location-dot"></i>
              <span>${escapeHtml(ct.addressShort)}</span>
            </a>
            <span>
              <i class="fa-solid fa-clock" style="margin-right: 5px;"></i>
              ${escapeHtml(ct.hoursShort)}
            </span>
          </div>
          <div class="top-bar-actions">
            <a href="tel:${escapeHtml(ct.phoneRaw)}">
              <i class="fa-solid fa-phone"></i>
              <span>${escapeHtml(ct.phoneDisplay)}</span>
            </a>
            ${
              ct.secondaryPhoneDisplay
                ? `<a href="tel:${escapeHtml(ct.secondaryPhoneRaw)}"><span>${escapeHtml(ct.secondaryPhoneDisplay)}</span></a>`
                : ""
            }
          </div>
        </div>
      `;
    }

    // 2. Header Navigation
    const header = document.getElementById("header");
    if (header) {
      const linksHtml = (nav.links || [])
        .map(
          (item) =>
            `<a href="${escapeHtml(item.href)}" class="nav-link ${item.page === pageKey ? "active" : ""}">${escapeHtml(item.label)}</a>`
        )
        .join("");

      header.innerHTML = `
        <div class="container nav-container">
          <a href="index.html" class="logo" aria-label="${escapeHtml(c.name)} Home">
            ${escapeHtml(c.logoPrimary)}<span>${escapeHtml(c.logoAccent)}</span>
          </a>
          <nav class="nav-links" id="navLinks" aria-label="Main navigation">
            ${linksHtml}
            <button type="button" class="btn btn-primary btn-sm book-modal-trigger">
              <i class="fa-brands fa-whatsapp"></i> ${escapeHtml(nav.ctaLabel || "Book Consultation")}
            </button>
          </nav>
          <button type="button" class="mobile-toggle" id="mobileToggle" aria-label="Toggle navigation menu" aria-expanded="false">
            <i class="fa-solid fa-bars"></i>
          </button>
        </div>
      `;
    }

    // 3. Footer
    const footer = document.getElementById("siteFooter");
    if (footer) {
      const quickLinksHtml = (nav.links || [])
        .map((item) => `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a></li>`)
        .join("");

      const treatmentsHtml = (data.treatments || [])
        .map(
          (t) =>
            `<li><a href="services.html#${escapeHtml(t.id)}">${escapeHtml(t.name)}</a></li>`
        )
        .join("");

      const hoursHtml = (ct.hoursDetailed || [])
        .map(
          (h) =>
            `<li><strong style="color:#e2e8f0;">${escapeHtml(h.days)}:</strong><br/>${escapeHtml(h.time)}</li>`
        )
        .join("");

      const socials = ct.socialLinks || {};
      footer.innerHTML = `
        <div class="container">
          <div class="footer-grid">
            <div>
              <a href="index.html" class="logo footer-logo">
                ${escapeHtml(c.logoPrimary)}<span>${escapeHtml(c.logoAccent)}</span>
              </a>
              <p style="margin-bottom: 12px; font-size: 0.92rem;">${escapeHtml(c.footerSummary)}</p>
              ${
                c.registrationNo
                  ? `<p style="font-size: 0.85rem; color: #cbd5e1;"><strong>Registration No:</strong> ${escapeHtml(c.registrationNo)}</p>`
                  : ""
              }
              <div class="footer-social">
                ${socials.googleReviews ? `<a href="${escapeHtml(socials.googleReviews)}" target="_blank" rel="noopener noreferrer" aria-label="Google Maps & Reviews"><i class="fa-solid fa-location-dot"></i></a>` : ""}
                ${socials.instagram ? `<a href="${escapeHtml(socials.instagram)}" target="_blank" rel="noopener noreferrer" aria-label="Instagram"><i class="fa-brands fa-instagram"></i></a>` : ""}
                ${socials.facebook ? `<a href="${escapeHtml(socials.facebook)}" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><i class="fa-brands fa-facebook-f"></i></a>` : ""}
                ${socials.youtube ? `<a href="${escapeHtml(socials.youtube)}" target="_blank" rel="noopener noreferrer" aria-label="YouTube"><i class="fa-brands fa-youtube"></i></a>` : ""}
              </div>
            </div>

            <div>
              <h4 class="footer-title">Quick Links</h4>
              <ul class="footer-links">${quickLinksHtml}</ul>
            </div>

            <div>
              <h4 class="footer-title">Treatments</h4>
              <ul class="footer-links">${treatmentsHtml}</ul>
            </div>

            <div>
              <h4 class="footer-title">Contact & Hours</h4>
              <ul class="footer-links">
                <li>
                  <a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer">
                    <i class="fa-solid fa-location-dot" style="color:#ea4335;"></i>
                    <span>${escapeHtml(ct.addressFull)}</span>
                  </a>
                </li>
                <li>
                  <a href="tel:${escapeHtml(ct.phoneRaw)}">
                    <i class="fa-solid fa-phone" style="color:#60a5fa;"></i>
                    <span>${escapeHtml(ct.phoneDisplay)}</span>
                  </a>
                </li>
                <li>
                  <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer">
                    <i class="fa-brands fa-whatsapp" style="color:#25d366;"></i>
                    <span>Chat on WhatsApp</span>
                  </a>
                </li>
                ${hoursHtml}
              </ul>
            </div>
          </div>

          <div class="footer-bottom">
            <span>&copy; ${escapeHtml(c.copyrightYear || new Date().getFullYear())} ${escapeHtml(c.name)}. All rights reserved.</span>
            <span>${escapeHtml(c.websiteDisplay || "")}</span>
          </div>
        </div>
      `;
    }

    // 4. Desktop Floating Action Dock (Call + WhatsApp + Google Maps)
    let floatingDock = document.getElementById("floatingCta");
    if (!floatingDock) {
      floatingDock = document.createElement("div");
      floatingDock.id = "floatingCta";
      floatingDock.className = "floating-cta";
      document.body.appendChild(floatingDock);
    }
    floatingDock.innerHTML = `
      <a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" class="float-btn float-btn-maps" data-tooltip="Google Maps Directions" aria-label="Open clinic location in Google Maps">
        <i class="fa-solid fa-location-dot"></i>
      </a>
      <a href="tel:${escapeHtml(ct.phoneRaw)}" class="float-btn float-btn-call" data-tooltip="Call ${escapeHtml(ct.phoneDisplay)}" aria-label="Call clinic">
        <i class="fa-solid fa-phone"></i>
      </a>
      <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="float-btn float-btn-wa" data-tooltip="Chat on WhatsApp" aria-label="Chat on WhatsApp">
        <i class="fa-brands fa-whatsapp"></i>
      </a>
    `;

    // 5. Mobile Bottom Sticky Bar (Call + WhatsApp + Location)
    let mobileBar = document.getElementById("mobileBottomBar");
    if (!mobileBar) {
      mobileBar = document.createElement("div");
      mobileBar.id = "mobileBottomBar";
      mobileBar.className = "mobile-bottom-bar";
      document.body.appendChild(mobileBar);
    }
    mobileBar.innerHTML = `
      <a href="tel:${escapeHtml(ct.phoneRaw)}" class="bar-call" aria-label="Call Clinic">
        <i class="fa-solid fa-phone"></i> Call
      </a>
      <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="bar-wa" aria-label="WhatsApp Clinic">
        <i class="fa-brands fa-whatsapp"></i> WhatsApp
      </a>
      <a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" class="bar-maps" aria-label="Clinic Google Maps Location">
        <i class="fa-solid fa-location-dot"></i> Location
      </a>
    `;

    // 6. Global Booking Modal
    let bookingModal = document.getElementById("bookingModal");
    if (!bookingModal) {
      bookingModal = document.createElement("div");
      bookingModal.id = "bookingModal";
      bookingModal.className = "modal-overlay";
      bookingModal.setAttribute("role", "dialog");
      bookingModal.setAttribute("aria-modal", "true");
      bookingModal.setAttribute("aria-labelledby", "bookingModalTitle");
      document.body.appendChild(bookingModal);
    }

    bookingModal.innerHTML = `
      <div class="modal-container">
        <div class="modal-header">
          <div>
            <h3 id="bookingModalTitle">Book Your Consultation</h3>
            <p style="font-size:0.86rem; color:var(--clr-text-muted); margin-top:2px;">
              Select your treatment & preferred slot — opens pre-filled in WhatsApp.
            </p>
          </div>
          <button type="button" class="modal-close-btn" id="closeBookingModal" aria-label="Close booking dialog">&times;</button>
        </div>

        <form id="popupBookingForm" class="whatsapp-booking-form" novalidate>
          <div class="form-row-2">
            <div class="form-group">
              <label for="modalName">Full Name *</label>
              <input type="text" id="modalName" name="name" class="form-control" placeholder="Your full name" required />
              <div class="field-error" data-error-for="name">Please enter your name.</div>
            </div>
            <div class="form-group">
              <label for="modalPhone">Mobile / WhatsApp No. *</label>
              <input type="tel" id="modalPhone" name="phone" class="form-control" placeholder="${escapeHtml(ct.phoneDisplay)}" required />
              <div class="field-error" data-error-for="phone">Enter a valid 10-digit mobile number.</div>
            </div>
          </div>

          <div class="form-group">
            <label for="modalTreatment">Select Treatment / Service *</label>
            <select id="modalTreatment" name="treatment" class="form-control" data-treatment-select required></select>
            <div class="field-error" data-error-for="treatment">Please select a treatment.</div>
            <div class="treatment-info-pill" data-treatment-pill></div>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label for="modalDate">Preferred Date</label>
              <input type="date" id="modalDate" name="date" class="form-control" data-date-input />
            </div>
            <div class="form-group">
              <label for="modalSlot">Preferred Time Slot</label>
              <select id="modalSlot" name="timeSlot" class="form-control" data-slot-select></select>
            </div>
          </div>

          <div class="form-group">
            <label for="modalVisitType">Visit Type</label>
            <select id="modalVisitType" name="visitType" class="form-control" data-visit-select></select>
          </div>

          <div class="form-group">
            <label for="modalMessage">Describe Your Concern (Optional)</label>
            <textarea id="modalMessage" name="message" rows="2" class="form-control" placeholder="E.g., crowding, front gap, aligner pricing, second opinion..."></textarea>
          </div>

          <button type="submit" class="btn btn-whatsapp btn-block">
            <i class="fa-brands fa-whatsapp"></i> Confirm & Send on WhatsApp
          </button>

          <div class="form-status" data-form-status></div>
        </form>
      </div>
    `;

    // 7. Global Lightbox Modal (Supports Interactive Before/After Slider & Single Clinic Photo)
    let lightbox = document.getElementById("lightbox");
    if (!lightbox) {
      lightbox = document.createElement("div");
      lightbox.id = "lightbox";
      lightbox.className = "lightbox";
      lightbox.setAttribute("role", "dialog");
      lightbox.setAttribute("aria-modal", "true");
      lightbox.setAttribute("aria-label", "Image and comparison viewer");
      document.body.appendChild(lightbox);
    }

    lightbox.innerHTML = `
      <div class="lightbox-dialog">
        <div class="lightbox-topbar">
          <div>
            <div class="lightbox-subtitle" id="lightboxSubtitle"></div>
            <h3 class="lightbox-title" id="lightboxTitle"></h3>
          </div>
          <button type="button" class="lightbox-close" id="lightboxClose" aria-label="Close viewer">&times;</button>
        </div>

        <div class="lightbox-stage">
          <div class="lightbox-ba-wrap" id="lightboxBaWrap" style="display:none;">
            <div class="ba-container" id="lightboxBaContainer">
              <img id="lightboxAfterImg" src="" alt="After treatment" class="ba-image ba-after" />
              <img id="lightboxBeforeImg" src="" alt="Before treatment" class="ba-image ba-before" />
              <input type="range" min="0" max="100" value="50" id="lightboxBaRange" class="ba-range" aria-label="Slide to compare before and after" />
              <div class="ba-line"></div>
              <div class="ba-button"><i class="fa-solid fa-arrows-left-right"></i></div>
              <div class="ba-labels">
                <span class="ba-badge">Before</span>
                <span class="ba-badge after" id="lightboxAfterLabel">After</span>
              </div>
            </div>
            <p class="lightbox-ba-hint"><i class="fa-solid fa-arrows-left-right"></i> Drag the slider left or right to compare Before &amp; After</p>
          </div>

          <div class="lightbox-single-wrap" id="lightboxSingleWrap" style="display:none;">
            <img id="lightboxImg" src="" alt="Clinic photo" />
          </div>
        </div>

        <div class="lightbox-footer">
          <p class="lightbox-caption" id="lightboxCaption"></p>
          <button type="button" class="btn btn-whatsapp btn-sm" id="lightboxBookBtn" style="display:none;">
            <i class="fa-brands fa-whatsapp"></i> Book Similar Treatment
          </button>
        </div>
      </div>
    `;
  }

  /* --------------------------------------------------------------------------
     PAGE-SPECIFIC RENDERERS
     -------------------------------------------------------------------------- */
  function renderHomePage(data) {
    const h = data.hero || {};
    const d = data.doctor || {};
    const ct = data.contact || {};
    const c = data.clinic || {};
    const mapsUrl = getMapsDirectionsUrl(ct);
    const waUrl = buildWhatsAppUrl(ct.whatsappNumber, ct.whatsappDefaultMessage);

    // Hero
    const heroEl = document.getElementById("homeHero");
    if (heroEl) {
      const trustPtsHtml = (h.trustPoints || [])
        .map((pt) => `<span><i class="fa-solid fa-circle-check text-accent"></i> ${escapeHtml(pt)}</span>`)
        .join("");

      heroEl.innerHTML = `
        <div class="container hero-container">
          <div class="hero-content">
            <div class="trust-badge-small">${escapeHtml(h.badge)}</div>
            <h1 class="hero-title">${escapeHtml(h.title)}</h1>
            <p class="hero-subtitle-line">${escapeHtml(h.subtitlePrefix)}</p>
            <div class="hero-trust-points">${trustPtsHtml}</div>
            <p class="hero-desc">${escapeHtml(h.description)}</p>
            <div class="hero-cta-group">
              <a href="#contact" class="btn btn-primary">
                <i class="fa-regular fa-calendar-check"></i> ${escapeHtml(h.primaryCta)}
              </a>
              <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp">
                <i class="fa-brands fa-whatsapp"></i> ${escapeHtml(h.secondaryCta)}
              </a>
              <a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">
                <i class="fa-solid fa-location-dot" style="color:var(--clr-maps);"></i> Clinic Location
              </a>
            </div>
          </div>

          <div class="hero-image-wrapper">
            <img src="${escapeHtml(h.image)}" alt="${escapeHtml(h.imageAlt)}" class="hero-image" />
            <div class="hero-result-overlay">${escapeHtml(h.resultOverlay)}</div>
            <a href="${escapeHtml((ct.socialLinks && ct.socialLinks.googleReviews) || mapsUrl)}" target="_blank" rel="noopener noreferrer" class="google-reviews-badge">
              <div>
                <div class="stars">★★★★★</div>
                <strong style="display:block; color:var(--clr-primary); font-size:0.95rem;">${escapeHtml(h.reviewBadgeTitle)}</strong>
                <span style="font-size:0.8rem; color:var(--clr-text-muted);">${escapeHtml(h.reviewBadgeSubtitle)}</span>
              </div>
            </a>
          </div>
        </div>
      `;
    }

    // Trust Bar
    const trustBarEl = document.getElementById("homeTrustBar");
    if (trustBarEl) {
      trustBarEl.innerHTML = `
        <div class="container trust-grid">
          ${(data.trustStats || [])
            .map(
              (s) => `
            <div class="trust-item">
              <h3>${escapeHtml(s.value)}</h3>
              <p>${escapeHtml(s.label)}</p>
            </div>`
            )
            .join("")}
        </div>
      `;
    }

    // About Doctor
    const aboutEl = document.getElementById("homeAboutDoctor");
    if (aboutEl) {
      aboutEl.innerHTML = `
        <div class="about-grid">
          <div class="doc-image-card">
            <img src="${escapeHtml(d.image)}" alt="${escapeHtml(d.name)} - ${escapeHtml(c.name)}" />
          </div>
          <div class="doc-content">
            <span class="pill-badge">Meet Your Specialist</span>
            <h2 class="section-title">${escapeHtml(d.name)}</h2>
            <p class="fw-semibold text-accent" style="margin-bottom: 14px;">${escapeHtml(d.credentials)}</p>
            <p style="color:var(--clr-text-muted);">${escapeHtml(d.homeSummary)}</p>
            <ul class="doc-credentials">
              ${(d.highlights || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
            </ul>
            <div class="hero-cta-group">
              <button type="button" class="btn btn-primary book-modal-trigger">
                Consult ${escapeHtml(d.name)}
              </button>
              <a href="about.html" class="btn btn-secondary">Read Full Profile</a>
            </div>
          </div>
        </div>
      `;
    }

    // Why Choose Us
    const whyEl = document.getElementById("homeWhyGrid");
    if (whyEl) {
      whyEl.innerHTML = (data.whyChooseUs || [])
        .map(
          (w) => `
        <div class="why-card">
          <div class="why-card-icon"><i class="${escapeHtml(w.icon)}"></i></div>
          <h3>${escapeHtml(w.title)}</h3>
          <p>${escapeHtml(w.description)}</p>
        </div>`
        )
        .join("");
    }

    // Treatments Grid
    const servicesEl = document.getElementById("homeServicesGrid");
    if (servicesEl) {
      servicesEl.innerHTML = (data.treatments || [])
        .map(
          (t) => `
        <div class="service-card">
          <div class="service-icon">${escapeHtml(t.number)}</div>
          <h3>${escapeHtml(t.name)}</h3>
          <p>${escapeHtml(t.shortDescription)}</p>
          <ul class="service-meta">
            <li><strong>Best for:</strong> ${escapeHtml(t.idealFor)}</li>
            <li><strong>Starting from:</strong> ${escapeHtml(t.startingPrice)} (${escapeHtml(t.priceNote)})</li>
            <li><strong>Duration:</strong> ${escapeHtml(t.duration)}</li>
          </ul>
          <button type="button" class="btn btn-primary btn-sm btn-block book-modal-trigger" data-treatment="${escapeHtml(t.id)}">
            Book ${escapeHtml(t.name)}
          </button>
        </div>`
        )
        .join("");
    }

    // Pricing Anchoring
    const pricingEl = document.getElementById("homePricingAnchoring");
    const pa = data.pricingAnchoring || {};
    if (pricingEl) {
      pricingEl.innerHTML = `
        <div class="value-prop">
          <h3>${escapeHtml(pa.title)}</h3>
          <p>${escapeHtml(pa.description)}</p>
          <button type="button" class="btn btn-whatsapp book-modal-trigger">
            <i class="fa-brands fa-whatsapp"></i> ${escapeHtml(pa.ctaLabel || "Get Exact Cost")}
          </button>
        </div>
        <div class="price-compare">
          ${(pa.items || [])
            .map(
              (row) => `
            <div class="price-row">
              <span class="price-label">${escapeHtml(row.label)}</span>
              <span class="price-value">${escapeHtml(row.value)}</span>
            </div>`
            )
            .join("")}
        </div>
      `;
    }

    // Clinical Proof Before/After Sliders
    const proofEl = document.getElementById("homeResultsGrid");
    if (proofEl) {
      const featuredCases = (data.transformations || []).filter((item) => item.featuredHome && item.beforeImage);
      proofEl.innerHTML = featuredCases
        .map(
          (item) => `
        <div class="case-card">
          <div class="ba-container">
            <img src="${escapeHtml(item.afterImage)}" alt="After ${escapeHtml(item.treatment)}" class="ba-image ba-after" />
            <img src="${escapeHtml(item.beforeImage)}" alt="Before ${escapeHtml(item.treatment)}" class="ba-image ba-before" />
            <input type="range" min="0" max="100" value="50" class="ba-range" aria-label="Slide to compare before and after" />
            <div class="ba-line"></div>
            <div class="ba-button"><i class="fa-solid fa-arrows-left-right"></i></div>
            <div class="ba-labels">
              <span class="ba-badge">Before</span>
              <span class="ba-badge after">${escapeHtml(item.afterLabel || "After")}</span>
            </div>
          </div>
          <div class="case-details">
            <h3>${escapeHtml(item.title)}</h3>
            <div class="case-meta-row">
              <span><strong>Treatment:</strong> ${escapeHtml(item.treatment)}</span>
              <span><strong>Duration:</strong> ${escapeHtml(item.duration)}</span>
            </div>
            <button
              type="button"
              class="lightbox-trigger-link"
              data-lightbox-mode="ba"
              data-lightbox-before="${escapeHtml(item.beforeImage)}"
              data-lightbox-after="${escapeHtml(item.afterImage)}"
              data-lightbox-after-label="${escapeHtml(item.afterLabel || "After")}"
              data-lightbox-title="${escapeHtml(item.title)}"
              data-lightbox-subtitle="${escapeHtml(item.categoryLabel || item.treatment)} &bull; ${escapeHtml(item.duration)}"
              data-lightbox-caption="${escapeHtml(item.description || "")}"
              data-lightbox-treatment="${escapeHtml(item.treatment || "")}"
            >
              <i class="fa-solid fa-up-right-and-down-left-from-center"></i> Compare Full Screen
            </button>
          </div>
        </div>`
        )
        .join("");
    }

    // Home Reviews
    const reviewsEl = document.getElementById("homeReviewsGrid");
    if (reviewsEl) {
      const reviews = (data.testimonials && data.testimonials.homeReviews) || [];
      reviewsEl.innerHTML = reviews
        .map(
          (r) => `
        <div class="review-card">
          <div class="review-header">
            <div class="stars">★★★★★</div>
            <span class="treatment-badge" style="margin-bottom:0;">Verified Patient</span>
          </div>
          <p class="review-text">"${escapeHtml(r.quote)}"</p>
          <div class="review-meta-box">
            <div><strong>Problem Solved:</strong> ${escapeHtml(r.problem)}</div>
            <div><strong>Time Taken:</strong> ${escapeHtml(r.duration)}</div>
            <div><strong>Patient:</strong> ${escapeHtml(r.context)}</div>
          </div>
          <div class="reviewer-info">
            <div class="reviewer-avatar">${escapeHtml(r.initial)}</div>
            <div>
              <div class="reviewer-name">${escapeHtml(r.name)}</div>
              <div class="reviewer-role">${escapeHtml(r.role)}</div>
            </div>
          </div>
        </div>`
        )
        .join("");
    }

    // Home Booking Contact Info + Quick Channels + Mini Map
    const contactInfoEl = document.getElementById("homeBookingInfo");
    if (contactInfoEl) {
      const bk = data.booking || {};
      contactInfoEl.innerHTML = `
        <span class="pill-badge">Instant WhatsApp Booking</span>
        <h2 class="section-title">Start Your Smile Journey</h2>
        <p style="color:var(--clr-text-muted);">
          Take the first step towards a confident smile. Schedule a comprehensive orthodontic evaluation with <strong>${escapeHtml(d.name)}</strong>.
        </p>

        <div class="urgency-box">
          <h4><i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(bk.urgencyTitle)}</h4>
          <p>${escapeHtml(bk.urgencyText)}</p>
        </div>

        <div class="quick-channel-grid">
          <a href="tel:${escapeHtml(ct.phoneRaw)}" class="btn btn-primary btn-sm">
            <i class="fa-solid fa-phone"></i> Call Now
          </a>
          <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">
            <i class="fa-brands fa-whatsapp"></i> WhatsApp
          </a>
          <a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-maps btn-sm">
            <i class="fa-solid fa-location-dot"></i> Google Maps
          </a>
        </div>

        <div class="contact-card" style="margin-bottom:16px;">
          <div class="contact-icon-box"><i class="fa-solid fa-location-dot"></i></div>
          <div>
            <h3>${escapeHtml(c.name)}</h3>
            <p>${escapeHtml(ct.addressFull)}</p>
            <p style="font-size:0.86rem; margin-top:4px;"><strong>Landmark:</strong> ${escapeHtml(ct.landmark)}</p>
            <p style="font-size:0.86rem; margin-top:4px;"><strong>Phone:</strong> <a href="tel:${escapeHtml(ct.phoneRaw)}">${escapeHtml(ct.phoneDisplay)}</a></p>
            <a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" class="action-link">
              Get Directions on Google Maps <i class="fa-solid fa-arrow-up-right-from-square"></i>
            </a>
          </div>
        </div>

        <div class="map-container" style="height:230px;">
          <iframe
            src="${escapeHtml(getMapsEmbedUrl(ct))}"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
            title="${escapeHtml(c.name)} Google Map"
          ></iframe>
        </div>
      `;
    }
  }

  function renderAboutPage(data) {
    const c = data.clinic || {};
    const d = data.doctor || {};

    const headerEl = document.getElementById("aboutPageHeader");
    if (headerEl) {
      headerEl.innerHTML = `
        <span class="pill-badge">${escapeHtml(c.area)}'s Specialist Clinic</span>
        <h1 class="page-title">Meet the Orthodontist Behind ${escapeHtml(d.casesCompleted)} Successful Smiles</h1>
        <p class="section-subtitle">
          ${escapeHtml(d.name)}, ${escapeHtml(d.credentials)} — Dedicated to braces, invisible aligners, and precision bite correction in ${escapeHtml(c.area)}, ${escapeHtml(c.city)}.
        </p>
        <div class="trust-stats-pills">
          <span class="stat-pill"><i class="fa-solid fa-star" style="color:#f59e0b;"></i> ${escapeHtml(d.rating)} Google Rating</span>
          <span class="stat-pill"><i class="fa-solid fa-circle-check text-success"></i> ${escapeHtml(d.experienceYears)} Years Experience</span>
          <span class="stat-pill"><i class="fa-solid fa-credit-card text-accent"></i> 0% EMI Available</span>
        </div>
      `;
    }

    const bioEl = document.getElementById("aboutDoctorBio");
    if (bioEl) {
      bioEl.innerHTML = `
        <div class="doc-portrait-wrapper">
          <img src="${escapeHtml(d.image)}" alt="${escapeHtml(d.name)}" />
          <div class="credentials-badge">
            <h4>Verified Specialist</h4>
            <p><strong>Registration:</strong> ${escapeHtml(c.registrationNo)}</p>
            <p><strong>Education:</strong> ${escapeHtml(d.credentials)}</p>
            ${d.alumni ? `<p><strong>Alumni:</strong> ${escapeHtml(d.alumni)}</p>` : ""}
          </div>
        </div>
        <div class="doc-bio">
          <h2 class="section-title">${escapeHtml(d.name)}</h2>
          <p class="fw-bold text-accent" style="margin-bottom: 18px;">${escapeHtml(d.role)}</p>
          ${(d.bioParagraphs || []).map((p) => `<p style="margin-bottom:14px;">${escapeHtml(p)}</p>`).join("")}
          <ul class="qualifications-list">
            ${(d.qualifications || []).map((q) => `<li><span class="check-icon">✓</span> <span>${escapeHtml(q)}</span></li>`).join("")}
          </ul>
          <div style="margin-top:26px;">
            <button type="button" class="btn btn-primary book-modal-trigger">
              <i class="fa-brands fa-whatsapp"></i> Book Consultation with ${escapeHtml(d.name)}
            </button>
          </div>
        </div>
      `;
    }

    const diffTitle = document.getElementById("aboutDiffTitle");
    if (diffTitle) diffTitle.textContent = `Why ${c.name}?`;

    const diffGrid = document.getElementById("aboutDiffGrid");
    if (diffGrid) {
      diffGrid.innerHTML = (data.whyChooseUs || []).slice(0, 3)
        .map(
          (w) => `
        <div class="diff-card">
          <div class="diff-icon"><i class="${escapeHtml(w.icon)}"></i></div>
          <h3>${escapeHtml(w.title)}</h3>
          <p>${escapeHtml(w.description)}</p>
        </div>`
        )
        .join("");
    }
  }

  function renderServicesPage(data) {
    const c = data.clinic || {};
    const ct = data.contact || {};
    const waPricingUrl = buildWhatsAppUrl(
      ct.whatsappNumber,
      `Hello ${c.name}! Please share treatment pricing and 0% EMI options.`
    );

    const heroBadge = document.getElementById("servicesHeroBadge");
    if (heroBadge) heroBadge.textContent = `${c.city}'s Trusted Orthodontic Specialists`;

    // Detailed Treatment Rows
    const rowsEl = document.getElementById("servicesListContainer");
    if (rowsEl) {
      rowsEl.innerHTML = (data.treatments || [])
        .map((t, idx) => {
          const isReverse = idx % 2 === 1;
          return `
            <article class="service-row ${isReverse ? "reverse" : ""}" id="${escapeHtml(t.id)}">
              <div class="service-image">
                <img src="${escapeHtml(t.image)}" alt="${escapeHtml(t.name)}" loading="lazy" />
                ${t.badge ? `<span class="service-badge">${escapeHtml(t.badge)}</span>` : ""}
              </div>
              <div class="service-content">
                ${t.popular ? `<span class="badge-popular">${escapeHtml(t.popularLabel || "Most Popular")}</span>` : ""}
                <h2>${escapeHtml(t.name)}</h2>
                <p style="color:var(--clr-text-muted); margin-bottom:16px;">${escapeHtml(t.fullDescription)}</p>

                <div class="service-quick-facts">
                  <div class="fact-grid">
                    <div class="fact-item"><strong>What it does</strong><span>${escapeHtml(t.whatItDoes)}</span></div>
                    <div class="fact-item"><strong>Who it's for</strong><span>${escapeHtml(t.idealFor)}</span></div>
                    <div class="fact-item"><strong>Duration</strong><span>${escapeHtml(t.duration)}</span></div>
                    <div class="fact-item"><strong>Starting Price</strong><span>${escapeHtml(t.startingPrice)} (${escapeHtml(t.priceNote)})</span></div>
                  </div>
                </div>

                <div class="conditions-list">
                  <h4>Is this right for you?</h4>
                  <ul>
                    ${(t.conditions || []).map((cond) => `<li>${escapeHtml(cond)}</li>`).join("")}
                  </ul>
                </div>

                <div class="service-features">
                  ${(t.features || [])
                    .map(
                      (f) => `
                    <div class="feature-item">
                      <i class="fa-solid fa-circle-check feature-icon"></i>
                      <div>
                        <span class="feature-text">${escapeHtml(f.title)}</span>
                        <span class="feature-subtext">${escapeHtml(f.subtitle)}</span>
                      </div>
                    </div>`
                    )
                    .join("")}
                </div>

                <button type="button" class="btn btn-whatsapp book-modal-trigger" data-treatment="${escapeHtml(t.id)}">
                  <i class="fa-brands fa-whatsapp"></i> Book ${escapeHtml(t.name)} on WhatsApp
                </button>
              </div>
            </article>
          `;
        })
        .join("");
    }

    // Comparison Cards
    const compEl = document.getElementById("servicesComparisonGrid");
    if (compEl) {
      const comparable = (data.treatments || []).filter((t) => t.comparison);
      compEl.innerHTML = comparable
        .map(
          (t) => `
        <div class="comparison-card ${t.popular ? "highlight" : ""}">
          ${t.popularLabel ? `<span class="badge-popular">${escapeHtml(t.popularLabel)}</span>` : ""}
          <h3>${escapeHtml(t.name)}</h3>
          <span class="tagline">${escapeHtml(t.comparison.tagline)}</span>
          <ul>
            <li><span>Visibility</span><strong>${escapeHtml(t.comparison.visibility)}</strong></li>
            <li><span>Comfort</span><strong>${escapeHtml(t.comparison.comfort)}</strong></li>
            <li><span>Diet</span><strong>${escapeHtml(t.comparison.diet)}</strong></li>
            <li><span>Price Range</span><strong>${escapeHtml(t.comparison.priceTier)}</strong></li>
          </ul>
          <button type="button" class="btn btn-primary btn-block book-modal-trigger" data-treatment="${escapeHtml(t.id)}">
            ${escapeHtml(t.comparison.ctaLabel || "Book Consultation")}
          </button>
        </div>`
        )
        .join("");
    }

    // Workflow Steps
    const wfEl = document.getElementById("servicesWorkflowGrid");
    if (wfEl) {
      wfEl.innerHTML = (data.workflowSteps || [])
        .map(
          (step) => `
        <div class="workflow-step">
          <div class="step-number">${escapeHtml(step.number)}</div>
          <h3>${escapeHtml(step.title)}</h3>
          <p>${escapeHtml(step.description)}</p>
        </div>`
        )
        .join("");
    }

    // Pricing WhatsApp CTA
    const waPricingBtn = document.getElementById("servicesPricingWaBtn");
    if (waPricingBtn) waPricingBtn.href = waPricingUrl;
  }

  function renderGalleryPage(data) {
    const d = data.doctor || {};
    const c = data.clinic || {};

    const statsEl = document.getElementById("galleryStatsBar");
    if (statsEl) {
      statsEl.innerHTML = `
        <div class="clinical-stats">
          <div class="stat-item"><span class="stat-value">${escapeHtml(d.rating)}/5</span><span class="stat-label">Google Rating</span></div>
          <div class="stat-item"><span class="stat-value">${escapeHtml(d.casesCompleted)}</span><span class="stat-label">Completed Cases</span></div>
          <div class="stat-item"><span class="stat-value">3D Digital</span><span class="stat-label">Treatment Planning</span></div>
        </div>
      `;
    }

    const whyAreaTitle = document.getElementById("galleryWhyTitle");
    if (whyAreaTitle) whyAreaTitle.textContent = `Why ${c.area} Chooses ${c.name}`;

    // 1. Clinical Results Grid (Before & After Only)
    const resultsGrid = document.getElementById("resultsGrid");
    if (resultsGrid) {
      const results = (data.transformations || []).filter((item) => item.beforeImage && item.afterImage);
      resultsGrid.innerHTML = results
        .map((item) => `
          <article class="gallery-item result-filter-item" data-category="${escapeHtml(item.category)}">
            <div class="ba-container">
              <img src="${escapeHtml(item.afterImage)}" alt="After ${escapeHtml(item.title)}" class="ba-image ba-after" loading="lazy" />
              <img src="${escapeHtml(item.beforeImage)}" alt="Before ${escapeHtml(item.title)}" class="ba-image ba-before" loading="lazy" />
              <input type="range" min="0" max="100" value="50" class="ba-range" aria-label="Slide to compare before and after" />
              <div class="ba-line"></div>
              <div class="ba-button"><i class="fa-solid fa-arrows-left-right"></i></div>
              <div class="ba-labels">
                <span class="ba-badge">Before</span>
                <span class="ba-badge after">${escapeHtml(item.afterLabel || "After")}</span>
              </div>
            </div>
            <div class="gallery-info">
              <div>
                <div class="gallery-category">
                  <span>${escapeHtml(item.categoryLabel)}</span>
                  <span>${escapeHtml(item.duration)}</span>
                </div>
                <h3 class="gallery-title">${escapeHtml(item.title)}</h3>
                <p class="gallery-desc">${escapeHtml(item.description)}</p>
              </div>
              <button
                type="button"
                class="lightbox-trigger-link"
                data-lightbox-mode="ba"
                data-lightbox-before="${escapeHtml(item.beforeImage)}"
                data-lightbox-after="${escapeHtml(item.afterImage)}"
                data-lightbox-after-label="${escapeHtml(item.afterLabel || "After")}"
                data-lightbox-title="${escapeHtml(item.title)}"
                data-lightbox-subtitle="${escapeHtml(item.categoryLabel)} &bull; ${escapeHtml(item.duration)}"
                data-lightbox-caption="${escapeHtml(item.description)}"
                data-lightbox-treatment="${escapeHtml(item.treatment || "")}"
              >
                <i class="fa-solid fa-up-right-and-down-left-from-center"></i> Compare Full Screen
              </button>
            </div>
          </article>
        `)
        .join("");
    }

    // 2. Clinic & Facility Gallery Grid (Separate Section, No Doctor Photo)
    const clinicGrid = document.getElementById("clinicGalleryGrid");
    if (clinicGrid) {
      const photos = data.clinicGallery || [];
      clinicGrid.innerHTML = photos
        .map((item) => `
          <article class="gallery-item">
            <div
              class="single-img-container"
              data-lightbox-mode="single"
              data-lightbox-src="${escapeHtml(item.image)}"
              data-lightbox-title="${escapeHtml(item.title)}"
              data-lightbox-subtitle="${escapeHtml(item.tag)} &bull; ${escapeHtml(item.meta)}"
              data-lightbox-caption="${escapeHtml(item.description)}"
            >
              <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy" />
            </div>
            <div class="gallery-info">
              <div>
                <div class="gallery-category">
                  <span>${escapeHtml(item.tag)}</span>
                  <span>${escapeHtml(item.meta)}</span>
                </div>
                <h3 class="gallery-title">${escapeHtml(item.title)}</h3>
                <p class="gallery-desc">${escapeHtml(item.description)}</p>
              </div>
              <button
                type="button"
                class="lightbox-trigger-link"
                data-lightbox-mode="single"
                data-lightbox-src="${escapeHtml(item.image)}"
                data-lightbox-title="${escapeHtml(item.title)}"
                data-lightbox-subtitle="${escapeHtml(item.tag)} &bull; ${escapeHtml(item.meta)}"
                data-lightbox-caption="${escapeHtml(item.description)}"
              >
                <i class="fa-solid fa-magnifying-glass-plus"></i> View Full Photo
              </button>
            </div>
          </article>
        `)
        .join("");
    }
  }

  function renderTestimonialsPage(data) {
    const d = data.doctor || {};
    const c = data.clinic || {};
    const tm = data.testimonials || {};

    const pillsEl = document.getElementById("testimonialsStatsPills");
    if (pillsEl) {
      pillsEl.innerHTML = `
        <span class="stat-pill"><i class="fa-solid fa-star" style="color:#f59e0b;"></i> ${escapeHtml(d.rating)} Rating (${escapeHtml(d.reviewCount)} Reviews)</span>
        <span class="stat-pill"><i class="fa-solid fa-award text-accent"></i> ${escapeHtml(d.casesCompleted)} Cases Treated</span>
        <span class="stat-pill"><i class="fa-solid fa-location-dot" style="color:var(--clr-maps);"></i> ${escapeHtml(c.area)} Trusted Clinic</span>
      `;
    }

    // Transformations preview on Testimonials page
    const transEl = document.getElementById("testimonialsTransformations");
    if (transEl) {
      const cases = (data.transformations || []).filter((t) => t.beforeImage).slice(0, 3);
      transEl.innerHTML = cases
        .map(
          (item) => `
        <div class="case-card">
          <div class="ba-container">
            <img src="${escapeHtml(item.afterImage)}" alt="After ${escapeHtml(item.title)}" class="ba-image ba-after" loading="lazy" />
            <img src="${escapeHtml(item.beforeImage)}" alt="Before ${escapeHtml(item.title)}" class="ba-image ba-before" loading="lazy" />
            <input type="range" min="0" max="100" value="50" class="ba-range" aria-label="Compare before and after" />
            <div class="ba-line"></div>
            <div class="ba-button"><i class="fa-solid fa-arrows-left-right"></i></div>
            <div class="ba-labels">
              <span class="ba-badge">Before</span>
              <span class="ba-badge after">After</span>
            </div>
          </div>
          <div class="case-details">
            <h3>${escapeHtml(item.title)}</h3>
            <div class="case-meta-row">
              <span><strong>Treatment:</strong> ${escapeHtml(item.treatment)}</span>
              <span><strong>Duration:</strong> ${escapeHtml(item.duration)}</span>
            </div>
            <button
              type="button"
              class="lightbox-trigger-link"
              data-lightbox-mode="ba"
              data-lightbox-before="${escapeHtml(item.beforeImage)}"
              data-lightbox-after="${escapeHtml(item.afterImage)}"
              data-lightbox-after-label="${escapeHtml(item.afterLabel || "After")}"
              data-lightbox-title="${escapeHtml(item.title)}"
              data-lightbox-subtitle="${escapeHtml(item.categoryLabel || item.treatment)} &bull; ${escapeHtml(item.duration)}"
              data-lightbox-caption="${escapeHtml(item.description || "")}"
              data-lightbox-treatment="${escapeHtml(item.treatment || "")}"
            >
              <i class="fa-solid fa-up-right-and-down-left-from-center"></i> Compare Full Screen
            </button>
          </div>
        </div>`
        )
        .join("");
    }

    const renderDetailedCards = (list) =>
      (list || [])
        .map(
          (r) => `
        <article class="review-card">
          <span class="treatment-badge">${escapeHtml(r.treatment)}</span>
          <div class="review-header">
            <div class="stars">★★★★★</div>
            <span style="font-size:0.8rem; color:var(--clr-text-muted);">${escapeHtml(r.timeAgo)}</span>
          </div>
          <div class="review-text">
            <p style="margin-bottom:8px;"><strong>Problem:</strong> ${escapeHtml(r.problem)}</p>
            <p style="margin-bottom:8px;"><strong>Treatment:</strong> ${escapeHtml(r.experience)}</p>
            <p style="color:var(--clr-success); font-weight:600;"><strong>Result:</strong> ${escapeHtml(r.result)}</p>
          </div>
          <div class="reviewer-info">
            <div class="reviewer-avatar">${escapeHtml(r.initial)}</div>
            <div>
              <div class="reviewer-name">${escapeHtml(r.name)}</div>
              <div class="reviewer-role">${escapeHtml(r.role)} &bull; ${escapeHtml(r.duration)}</div>
            </div>
          </div>
        </article>`
        )
        .join("");

    const alignerGrid = document.getElementById("alignerReviewsGrid");
    if (alignerGrid) alignerGrid.innerHTML = renderDetailedCards(tm.alignerReviews);

    const bracesGrid = document.getElementById("bracesReviewsGrid");
    if (bracesGrid) bracesGrid.innerHTML = renderDetailedCards(tm.bracesReviews);

    const whyTitle = document.getElementById("testimonialsWhyTitle");
    if (whyTitle) whyTitle.textContent = `Why ${d.casesCompleted} Patients Chose ${c.name}`;
  }

  function renderContactPage(data) {
    const ct = data.contact || {};
    const c = data.clinic || {};
    const d = data.doctor || {};
    const mapsUrl = getMapsDirectionsUrl(ct);
    const waUrl = buildWhatsAppUrl(ct.whatsappNumber, ct.whatsappDefaultMessage);

    const subtitleEl = document.getElementById("contactHeroSubtitle");
    if (subtitleEl) {
      subtitleEl.textContent = `Book a consultation with ${d.name} — get a clear treatment plan, timeline, and cost estimate.`;
    }

    const pillsEl = document.getElementById("contactStatsPills");
    if (pillsEl) {
      pillsEl.innerHTML = `
        <span class="stat-pill"><i class="fa-solid fa-star" style="color:#f59e0b;"></i> ${escapeHtml(d.rating)} Google Rating</span>
        <span class="stat-pill"><i class="fa-solid fa-award text-accent"></i> ${escapeHtml(d.casesCompleted)} Cases Treated</span>
        <span class="stat-pill"><i class="fa-solid fa-location-dot" style="color:var(--clr-maps);"></i> ${escapeHtml(c.area)}, ${escapeHtml(c.city)}</span>
      `;
    }

    const infoEl = document.getElementById("contactInfoColumn");
    if (infoEl) {
      const hoursList = (ct.hoursDetailed || [])
        .map((h) => `<p><strong>${escapeHtml(h.days)}:</strong> ${escapeHtml(h.time)}</p>`)
        .join("");

      infoEl.innerHTML = `
        <div class="contact-card">
          <div class="contact-icon-box"><i class="fa-solid fa-phone-volume"></i></div>
          <div>
            <h3>Call or WhatsApp</h3>
            <p>Talk directly to our front desk for scheduling or urgent dental queries.</p>
            <p style="margin-top:8px;">
              <strong>Mobile &amp; WA:</strong> <a href="tel:${escapeHtml(ct.phoneRaw)}">${escapeHtml(ct.phoneDisplay)}</a>
            </p>
            ${
              ct.secondaryPhoneDisplay
                ? `<p><strong>Landline:</strong> <a href="tel:${escapeHtml(ct.secondaryPhoneRaw)}">${escapeHtml(ct.secondaryPhoneDisplay)}</a></p>`
                : ""
            }
            ${
              ct.email
                ? `<p><strong>Email:</strong> <a href="mailto:${escapeHtml(ct.email)}">${escapeHtml(ct.email)}</a></p>`
                : ""
            }
            <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:12px;">
              <a href="tel:${escapeHtml(ct.phoneRaw)}" class="btn btn-primary btn-sm"><i class="fa-solid fa-phone"></i> Call Now</a>
              <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm"><i class="fa-brands fa-whatsapp"></i> WhatsApp</a>
            </div>
          </div>
        </div>

        <div class="contact-card">
          <div class="contact-icon-box" style="background:#fef2f2; color:var(--clr-maps);"><i class="fa-solid fa-location-dot"></i></div>
          <div>
            <h3>Clinic Location</h3>
            <p>${escapeHtml(ct.addressFull)}</p>
            ${ct.landmark ? `<p style="margin-top:6px;"><strong>Landmark:</strong> ${escapeHtml(ct.landmark)}</p>` : ""}
            <div style="margin-top:12px;">
              <a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-maps btn-sm">
                <i class="fa-solid fa-diamond-turn-right"></i> Get Directions on Google Maps
              </a>
            </div>
          </div>
        </div>

        <div class="contact-card">
          <div class="contact-icon-box"><i class="fa-regular fa-clock"></i></div>
          <div>
            <h3>Operating Hours</h3>
            ${hoursList}
          </div>
        </div>

        <div class="map-container">
          <iframe
            src="${escapeHtml(getMapsEmbedUrl(ct))}"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
            title="${escapeHtml(c.name)} Location on Google Maps"
          ></iframe>
        </div>
      `;
    }
  }

  /* --------------------------------------------------------------------------
     INTERACTIVE CONTROLS: NAV, SLIDERS, GALLERY FILTERS, LIGHTBOX, MODAL, FORMS
     -------------------------------------------------------------------------- */
  function initNavigation() {
    const mobileToggle = document.getElementById("mobileToggle");
    const navLinks = document.getElementById("navLinks");
    const header = document.getElementById("header");

    if (mobileToggle && navLinks) {
      mobileToggle.addEventListener("click", () => {
        const isOpen = navLinks.classList.toggle("active");
        mobileToggle.setAttribute("aria-expanded", String(isOpen));
        mobileToggle.innerHTML = isOpen
          ? '<i class="fa-solid fa-xmark"></i>'
          : '<i class="fa-solid fa-bars"></i>';
      });

      navLinks.querySelectorAll("a, button").forEach((el) => {
        el.addEventListener("click", () => {
          navLinks.classList.remove("active");
          mobileToggle.setAttribute("aria-expanded", "false");
          mobileToggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
        });
      });
    }

    if (header) {
      window.addEventListener(
        "scroll",
        () => {
          header.classList.toggle("scrolled", window.scrollY > 10);
        },
        { passive: true }
      );
    }
  }

  function initBeforeAfterSliders() {
    document.querySelectorAll(".ba-container").forEach((container) => {
      const range = container.querySelector(".ba-range");
      if (!range) return;
      container.style.setProperty("--pos", `${range.value || 50}%`);
      range.addEventListener("input", (e) => {
        container.style.setProperty("--pos", `${e.target.value}%`);
      });
    });
  }

  function initGalleryInteractions() {
    const filterBtns = document.querySelectorAll(".filter-btn");
    const resultItems = document.querySelectorAll(".result-filter-item");

    if (filterBtns.length && resultItems.length) {
      filterBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          filterBtns.forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          const filterValue = btn.getAttribute("data-filter");
          resultItems.forEach((item) => {
            const match = filterValue === "all" || item.getAttribute("data-category") === filterValue;
            item.classList.toggle("hidden", !match);
          });
        });
      });
    }

    // Dual-Mode Lightbox (Interactive Before/After Slider + Single Clinic Photo)
    const lightbox = document.getElementById("lightbox");
    const lightboxClose = document.getElementById("lightboxClose");
    const lightboxTitle = document.getElementById("lightboxTitle");
    const lightboxSubtitle = document.getElementById("lightboxSubtitle");
    const lightboxCaption = document.getElementById("lightboxCaption");
    const lightboxBookBtn = document.getElementById("lightboxBookBtn");

    const baWrap = document.getElementById("lightboxBaWrap");
    const baContainer = document.getElementById("lightboxBaContainer");
    const baBeforeImg = document.getElementById("lightboxBeforeImg");
    const baAfterImg = document.getElementById("lightboxAfterImg");
    const baAfterLabel = document.getElementById("lightboxAfterLabel");
    const baRange = document.getElementById("lightboxBaRange");

    const singleWrap = document.getElementById("lightboxSingleWrap");
    const singleImg = document.getElementById("lightboxImg");

    if (!lightbox) return;

    let activeTreatment = "";

    const closeLightbox = () => {
      lightbox.classList.remove("active");
      document.body.style.overflow = "";
    };

    const openBaLightbox = (trigger) => {
      const beforeSrc = trigger.getAttribute("data-lightbox-before") || "";
      const afterSrc = trigger.getAttribute("data-lightbox-after") || "";
      const afterLbl = trigger.getAttribute("data-lightbox-after-label") || "After";
      const title = trigger.getAttribute("data-lightbox-title") || "Smile Transformation";
      const subtitle = trigger.getAttribute("data-lightbox-subtitle") || "";
      const caption = trigger.getAttribute("data-lightbox-caption") || "";
      activeTreatment = trigger.getAttribute("data-lightbox-treatment") || "";

      if (baBeforeImg) baBeforeImg.src = beforeSrc;
      if (baAfterImg) baAfterImg.src = afterSrc;
      if (baAfterLabel) baAfterLabel.textContent = afterLbl;
      if (baRange) baRange.value = "50";
      if (baContainer) baContainer.style.setProperty("--pos", "50%");

      if (lightboxTitle) lightboxTitle.textContent = title;
      if (lightboxSubtitle) lightboxSubtitle.innerHTML = subtitle;
      if (lightboxCaption) lightboxCaption.textContent = caption;

      if (baWrap) baWrap.style.display = "block";
      if (singleWrap) singleWrap.style.display = "none";
      if (lightboxBookBtn) lightboxBookBtn.style.display = "inline-flex";

      lightbox.classList.add("active");
      document.body.style.overflow = "hidden";
    };

    const openSingleLightbox = (trigger) => {
      const src = trigger.getAttribute("data-lightbox-src") || "";
      const title = trigger.getAttribute("data-lightbox-title") || "Clinic Gallery";
      const subtitle = trigger.getAttribute("data-lightbox-subtitle") || "";
      const caption = trigger.getAttribute("data-lightbox-caption") || "";
      activeTreatment = "";

      if (singleImg) singleImg.src = src;
      if (lightboxTitle) lightboxTitle.textContent = title;
      if (lightboxSubtitle) lightboxSubtitle.innerHTML = subtitle;
      if (lightboxCaption) lightboxCaption.textContent = caption;

      if (baWrap) baWrap.style.display = "none";
      if (singleWrap) singleWrap.style.display = "block";
      if (lightboxBookBtn) lightboxBookBtn.style.display = "none";

      lightbox.classList.add("active");
      document.body.style.overflow = "hidden";
    };

    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-lightbox-mode]");
      if (!trigger) return;
      e.preventDefault();
      const mode = trigger.getAttribute("data-lightbox-mode");
      if (mode === "ba") {
        openBaLightbox(trigger);
      } else {
        openSingleLightbox(trigger);
      }
    });

    if (lightboxBookBtn) {
      lightboxBookBtn.addEventListener("click", () => {
        closeLightbox();
        const modal = document.getElementById("bookingModal");
        if (modal) {
          const select = modal.querySelector("[data-treatment-select]");
          if (select && activeTreatment) {
            const match = findTreatmentByIdOrName(SITE_DATA, activeTreatment);
            if (match) {
              select.value = match.id;
              updateTreatmentPill(select);
            }
          }
          modal.classList.add("active");
          document.body.style.overflow = "hidden";
        }
      });
    }

    if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && lightbox.classList.contains("active")) closeLightbox();
    });
  }

  function updateTreatmentPill(selectEl) {
    if (!selectEl || !SITE_DATA) return;
    const group = selectEl.closest(".form-group");
    const pill = group ? group.querySelector("[data-treatment-pill]") : null;
    if (!pill) return;

    const item = findTreatmentByIdOrName(SITE_DATA, selectEl.value);
    if (!item) {
      pill.classList.remove("visible");
      pill.innerHTML = "";
      return;
    }

    const parts = [];
    if (item.startingPrice) parts.push(`<strong>Starting ${escapeHtml(item.startingPrice)}</strong>`);
    if (item.duration) parts.push(`<span><i class="fa-regular fa-clock"></i> ${escapeHtml(item.duration)}</span>`);
    if (item.priceNote) parts.push(`<span><i class="fa-solid fa-check text-success"></i> ${escapeHtml(item.priceNote)}</span>`);

    if (parts.length) {
      pill.innerHTML = parts.join(" &bull; ");
      pill.classList.add("visible");
    } else {
      pill.classList.remove("visible");
    }
  }

  function populateBookingFormControls(data) {
    const treatments = getAllTreatmentOptions(data);
    const timeSlots = (data.booking && data.booking.timeSlots) || [];
    const visitTypes = (data.booking && data.booking.visitTypes) || [];
    const todayIso = getTodayIso();

    document.querySelectorAll("[data-treatment-select]").forEach((select) => {
      const currentVal = select.value;
      select.innerHTML =
        `<option value="">-- Choose a Treatment / Service --</option>` +
        treatments
          .map(
            (t) =>
              `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}${t.startingPrice ? ` (From ${escapeHtml(t.startingPrice)})` : ""}</option>`
          )
          .join("");
      if (currentVal) select.value = currentVal;
      select.addEventListener("change", () => updateTreatmentPill(select));
      updateTreatmentPill(select);
    });

    document.querySelectorAll("[data-slot-select]").forEach((select) => {
      select.innerHTML =
        `<option value="Any Available Slot">Any Available Slot</option>` +
        timeSlots.map((slot) => `<option value="${escapeHtml(slot)}">${escapeHtml(slot)}</option>`).join("");
    });

    document.querySelectorAll("[data-visit-select]").forEach((select) => {
      select.innerHTML = visitTypes
        .map((vt) => `<option value="${escapeHtml(vt)}">${escapeHtml(vt)}</option>`)
        .join("");
    });

    document.querySelectorAll("[data-date-input]").forEach((input) => {
      input.setAttribute("min", todayIso);
    });
  }

  function initWhatsAppBookingForms(data) {
    const c = data.clinic || {};
    const d = data.doctor || {};
    const ct = data.contact || {};

    document.querySelectorAll("form.whatsapp-booking-form").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();

        const nameInput = form.querySelector('[name="name"]');
        const phoneInput = form.querySelector('[name="phone"]');
        const emailInput = form.querySelector('[name="email"]');
        const treatmentSelect = form.querySelector('[name="treatment"]');
        const dateInput = form.querySelector('[name="date"]');
        const slotSelect = form.querySelector('[name="timeSlot"]');
        const visitSelect = form.querySelector('[name="visitType"]');
        const messageInput = form.querySelector('[name="message"]');
        const statusEl = form.querySelector("[data-form-status]");

        // Reset errors
        form.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
        form.querySelectorAll(".field-error").forEach((el) => el.classList.remove("visible"));

        let valid = true;
        const setErr = (fieldName, inputEl) => {
          valid = false;
          if (inputEl) inputEl.classList.add("is-invalid");
          const err = form.querySelector(`[data-error-for="${fieldName}"]`);
          if (err) err.classList.add("visible");
        };

        const nameVal = nameInput ? nameInput.value.trim() : "";
        const phoneVal = phoneInput ? phoneInput.value.trim() : "";
        const phoneDigits = cleanDigits(phoneVal);
        const treatmentVal = treatmentSelect ? treatmentSelect.value.trim() : "";

        if (nameVal.length < 2) setErr("name", nameInput);
        if (phoneDigits.length < 10) setErr("phone", phoneInput);
        if (!treatmentVal) setErr("treatment", treatmentSelect);

        if (!valid) {
          const firstBad = form.querySelector(".is-invalid");
          if (firstBad) firstBad.focus();
          return;
        }

        const treatmentObj = findTreatmentByIdOrName(data, treatmentVal);
        const treatmentLabel = treatmentObj ? treatmentObj.name : treatmentVal;
        const treatmentExtra =
          treatmentObj && (treatmentObj.startingPrice || treatmentObj.duration)
            ? ` (${[treatmentObj.startingPrice ? `From ${treatmentObj.startingPrice}` : "", treatmentObj.duration].filter(Boolean).join(", ")})`
            : "";

        const emailVal = emailInput ? emailInput.value.trim() : "";
        const dateVal = dateInput ? dateInput.value.trim() : "";
        const slotVal = slotSelect ? slotSelect.value.trim() : "Any Available Slot";
        const visitVal = visitSelect ? visitSelect.value.trim() : "First-Time Consultation";
        const notesVal = messageInput ? messageInput.value.trim() : "";

        const lines = [
          `Hello ${c.name}!`,
          `I would like to book an appointment with ${d.name}.`,
          "",
          "*Patient Details:*",
          `- Name: ${nameVal}`,
          `- Phone: ${phoneVal}`,
        ];
        if (emailVal) lines.push(`- Email: ${emailVal}`);

        lines.push(
          "",
          "*Appointment Details:*",
          `- Treatment: ${treatmentLabel}${treatmentExtra}`,
          `- Visit Type: ${visitVal}`,
          `- Preferred Date: ${formatReadableDate(dateVal)}`,
          `- Preferred Time: ${slotVal}`
        );
        if (notesVal) lines.push(`- Notes: ${notesVal}`);
        lines.push("", "Please confirm my appointment slot. Thank you!");

        const whatsappUrl = buildWhatsAppUrl(ct.whatsappNumber, lines.join("\n"));

        // Open WhatsApp chat in new tab
        window.open(whatsappUrl, "_blank", "noopener,noreferrer");

        // Render confirmation + direct fallback button in case popup blocker intervened
        if (statusEl) {
          statusEl.innerHTML = `
            <div>
              <strong><i class="fa-solid fa-circle-check"></i> WhatsApp Booking Ready!</strong>
              <p style="margin-top:4px;">
                Your appointment details for <strong>${escapeHtml(treatmentLabel)}</strong> have been prepared for WhatsApp.
                If WhatsApp did not open automatically, tap the button below:
              </p>
              <div class="form-status-actions">
                <a href="${escapeHtml(whatsappUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">
                  <i class="fa-brands fa-whatsapp"></i> Open WhatsApp Chat
                </a>
                <button type="button" class="btn btn-secondary btn-sm" data-reset-form>
                  New Booking
                </button>
              </div>
            </div>
          `;
          statusEl.classList.add("visible");
          const resetBtn = statusEl.querySelector("[data-reset-form]");
          if (resetBtn) {
            resetBtn.addEventListener("click", () => {
              form.reset();
              statusEl.classList.remove("visible");
              updateTreatmentPill(treatmentSelect);
            });
          }
        }
      });
    });
  }

  function initBookingModal() {
    const modal = document.getElementById("bookingModal");
    const closeBtn = document.getElementById("closeBookingModal");
    if (!modal) return;

    const openModal = (preselectTreatment) => {
      const select = modal.querySelector("[data-treatment-select]");
      if (select && preselectTreatment) {
        const match = findTreatmentByIdOrName(SITE_DATA, preselectTreatment);
        if (match) {
          select.value = match.id;
          updateTreatmentPill(select);
        }
      }
      modal.classList.add("active");
      document.body.style.overflow = "hidden";
    };

    const closeModal = () => {
      modal.classList.remove("active");
      document.body.style.overflow = "";
    };

    document.addEventListener("click", (e) => {
      const trigger = e.target.closest(".book-modal-trigger");
      if (trigger) {
        e.preventDefault();
        openModal(trigger.getAttribute("data-treatment"));
      }
    });

    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("active")) closeModal();
    });
  }

  /* --------------------------------------------------------------------------
     BOOTSTRAP
     -------------------------------------------------------------------------- */
  async function loadSiteData() {
    try {
      const res = await fetch(DATA_URL, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      console.warn(
        "[Dentist Template] Could not fetch ./data/site-data.json (normal if opened via file:// without a local server). Using embedded fallback data.",
        err
      );
      return window.__FALLBACK_SITE_DATA__ || null;
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const pageKey = (document.body && document.body.dataset.page) || "home";
    SITE_DATA = await loadSiteData();

    if (!SITE_DATA) {
      console.error("[Dentist Template] No site data available.");
      return;
    }

    applyTheme(SITE_DATA.theme);
    applySeo(SITE_DATA, pageKey);
    renderSharedChrome(SITE_DATA, pageKey);

    if (pageKey === "home") renderHomePage(SITE_DATA);
    if (pageKey === "about") renderAboutPage(SITE_DATA);
    if (pageKey === "services") renderServicesPage(SITE_DATA);
    if (pageKey === "gallery") renderGalleryPage(SITE_DATA);
    if (pageKey === "testimonials") renderTestimonialsPage(SITE_DATA);
    if (pageKey === "contact") renderContactPage(SITE_DATA);

    initNavigation();
    initBeforeAfterSliders();
    initGalleryInteractions();
    populateBookingFormControls(SITE_DATA);
    initWhatsAppBookingForms(SITE_DATA);
    initBookingModal();
  });
})();
