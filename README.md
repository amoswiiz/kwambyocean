# Kwamby Ocean Paradise

Website for furnished serviced apartments at Kwamby Ocean Paradise, Nyali, Mombasa: https://kwambyoceanparadise.com

Static pages plus one PHP file, `listings.php`, that stores units and photos on disk. No database and no build step.

## Managing units

Sign in at `/listings.php` (also linked as **Owner login** in the footer) to add, edit, reorder, hide or delete units. Sign in with an email account from `admins.json`, or leave the email empty and use the main admin password.

- **Details:** name, type, summary, description, price per night (KES), guests, bedrooms (0 = studio), beds, bathrooms, where guests sleep, amenities, highlights, good-to-know notes, optional Airbnb link and web address.
- **Photos:** up to 40 per unit. They are resized in the browser and uploaded one at a time, so phones on mobile data work. The first photo is the cover. Give each photo a room (Living room, Bedrooms, …), and guests can browse photos by room.
- **Live / Hidden:** only live units with at least one photo appear on the website.

Each unit gets a clean URL such as `/kwamby-studio-with-balcony`, served by `unit.html`.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Home: hero, availability search (opens WhatsApp), featured stays, locations |
| `stays.html` | All stays with location, size and price filters (`/stays?area=Nyali`, `/stays?property=Buxton%20Point`) |
| `about.html`, `location.html`, `contact.html` | Menu pages; the contact form opens WhatsApp with the enquiry |
| `script.js` | Shared by every page: menu, stay cards, filters, forms |
| `unit.html`, `unit-page.js` | Unit page: gallery, details, sleeping, amenities, price card, WhatsApp enquiry |
| `units.js` | Shared helpers and the units fetch |
| `listings.php`, `admin.js` | Admin area, units JSON API and photo endpoint |
| `assets/img/`, `assets/fonts/`, `assets/icons.svg` | Site photos, self-hosted fonts (Cormorant Garamond, Manrope; SIL Open Font License) and line icons |

## Server setup

Live on an Ubuntu VPS with Nginx and PHP-FPM (PHP 8.2+ with GD, EXIF and mbstring).

- **Code:** a git clone in `/var/www/kwamby`. To deploy, run `git pull` there.
- **Nginx:** `/etc/nginx/sites-available/kwamby` serves `/<page>` from `<page>.html` and maps any other `/<slug>` to `unit.html` (the job `.htaccess` does on Apache). It also blocks dotfiles, `*.md` and `*.zip`, and allows request bodies up to 42 MB.
- **PHP-FPM pool:** `kwamby`, running as user `kwamby`. It sets the following environment variables:
  - `KWAMBY_DATA_DIR`: unit storage outside the web root (`/var/lib/kwamby/units`). Include it in backups.
  - `KWAMBY_ADMIN_HASH`: `password_hash()` of the main admin password. It is passed through a systemd drop-in, because PHP-FPM's `env[]` treats values starting with `$` as variable references.
- **Admin accounts:** `/var/lib/kwamby/admins.json` maps email to `password_hash()`. It is owned by root, mode 640, group `kwamby`, so the site can read it but not change it.
- **Storage:** each unit is a folder with `listing.json` and `photos/<id>-l.jpg` (1600px) and `<id>-s.jpg` (640px).

## Local preview

With XAMPP, open `http://localhost/kwamby-ocean-paradise/`. To use the admin page locally, set `KWAMBY_DATA_DIR` and `KWAMBY_ADMIN_HASH` for Apache, or run `php -S` with those variables.

## Caching

Nginx lets browsers cache CSS and JS for 7 days. The HTML links them as `styles.css?v=…` and `script.js?v=…`. After changing any CSS or JS file, update the `?v=` number in `index.html`, `unit.html` and `listings.php`, so visitors get the new files straight away.

The header and footer are repeated in each HTML page. When you change them, change every page.

## Buxton Point Apartments (buxtonpointapartments.com)

A second site in [`buxton/`](buxton/) that shows only the Buxton Point units. It is managed from the same admin page at kwambyoceanparadise.com/listings.php: a unit appears there when its property is exactly "Buxton Point".

- `<html data-property="Buxton Point">` makes `units.js` keep only that property's units. `data-site` sets the page titles.
- The pages are `index.html`, `apartments.html`, `estate.html`, `contact.html` and `unit.html` (for `/<slug>`). `buxton.css` sets the navy and brass palette and the split hero.
- Shared files come from the repository root: `styles.css`, `script.js`, `units.js`, `unit-page.js`, `assets/icons.svg` and `assets/fonts/`. Nginx (`/etc/nginx/sites-available/buxton`) serves them from `/var/www/kwamby`. It forwards only `listings.php?view=units|photo` to the Kwamby PHP pool, so the admin page is not reachable on this domain.
- Bump the `?v=` numbers in `buxton/*.html` too when shared CSS or JS changes.
