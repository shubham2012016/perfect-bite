# Dentist Clinic Website Template (JSON-Driven + WhatsApp Booking + Google Maps)

A pure, dependency-free HTML5 / CSS3 / Vanilla JS multi-page dental clinic website template designed for fast client customization and resale.

## Quick Customization (Edit Only 1 File)

When selling this template to a new clinic, edit **`data/site-data.json`** — all 6 pages (`index.html`, `about.html`, `services.html`, `gallery.html`, `testimonials.html`, `contact.html`) update automatically:

- **`clinic`**: Clinic name, two-tone logo (`logoPrimary` / `logoAccent`), registration number, area/city, footer summary, copyright year.
- **`theme`**: Brand colors (`primary`, `primaryLight`, `accent`, `accentHover`, `secondary`).
- **`contact`**: Phone numbers, `whatsappNumber` (digits with country code, e.g. `919643605267`), email, address, landmark, operating hours, social links, and `googleMaps` (`directionsUrl`, `embedUrl`, `latitude`, `longitude`).
  - *Tip*: If you leave `googleMaps.embedUrl` empty (`""`), the site automatically builds a working Google Maps embed from your clinic address or coordinates.
- **`doctor`**: Doctor name, credentials, photo path, experience, bio, highlights, and qualifications.
- **`treatments`**: Full list of treatments/services (name, description, price, duration, EMI note, features, comparison specs). This list also automatically populates every booking form's Treatment dropdown across all pages.
- **`transformations`**: Before/after slider cases and clinic facility photos.
- **`testimonials`**: Home page reviews + categorized aligner and braces reviews.
- **`booking`**: Available time slots, visit types, urgency notice, and extra consultation options.
- **`seo`**: Per-page `<title>` and meta description.

## How WhatsApp Booking Works

Every booking form (Home page, Contact page, and the global Consultation Modal on all 6 pages):
1. Dynamically loads treatments, time slots, and visit types from `data/site-data.json`.
2. Pre-selects the exact treatment when a visitor clicks a treatment-specific CTA button (e.g. *"Book Invisible Aligners on WhatsApp"*).
3. Displays starting price, duration, and EMI info as soon as a treatment is selected.
4. Validates name, 10-digit phone number, and treatment selection inline.
5. Opens a pre-filled WhatsApp chat (`https://wa.me/<whatsappNumber>?text=...`) with all selected patient & appointment details, plus shows an inline confirmation box with a direct fallback button if popup blockers intervene.

## Google Maps + Call + WhatsApp Everywhere

- **Desktop**: Sticky right-hand floating dock with **Google Maps Directions**, **Call**, and **WhatsApp**.
- **Mobile (`<= 768px`)**: Fixed bottom 3-button action bar with **Call**, **WhatsApp**, and **Location**.
- **Top Bar, Home Booking Section, Contact Page & Footer**: Clickable address links + embedded Google Map iframe.

## Previewing & Deploying

- **Live Hosting (Recommended)**: Upload the folder directly to Netlify, Cloudflare Pages, Vercel, or Nginx/Hostinger VPS. Changes to `data/site-data.json` take effect immediately.
- **Local Preview**: Use VS Code **Live Server** or run `python3 -m http.server 8000` inside this folder so the browser can `fetch('./data/site-data.json')`.
- **Direct `file://` Fallback**: If opened directly by double-clicking an HTML file without a server, `js/fallback-data.js` prevents blank pages. (If you want `file://` double-click previews to reflect your edits without a server, copy your updated JSON into `window.__FALLBACK_SITE_DATA__` in `js/fallback-data.js`.)
