# Kwamby Ocean Paradise

A responsive apartment website with a PHP administration page for publishing units. It uses local file storage and has no build step or database requirement.

## Unit uploads on the VPS

Deploy the web files in the deployment ZIP to a dedicated document root. Enable PHP 8.2 with Fileinfo. On Apache, allow the rewrite, options and headers directives in the supplied `.htaccess`. For another web server, configure the three example slugs and uploaded `unit-…` slugs to serve `unit.html?unit=<slug>` internally, without changing the browser URL.

Set these environment variables for the web PHP process:

- `KWAMBY_DATA_DIR` points to an absolute storage directory outside the document root. Give the PHP service account read and write access, and include the directory in backups.
- `KWAMBY_ADMIN_HASH` contains a password hash generated with PHP's `password_hash` and `PASSWORD_DEFAULT`. Store the hash in the server configuration, outside the document root.

Set PHP's `upload_max_filesize` to at least `5M` and `post_max_size` to at least `42M`. If a reverse proxy enforces a request body limit, set it to at least 42 MB too. Verify HTTPS before opening `/listings.php` to sign in and publish a unit. The form accepts up to eight JPEG, PNG or WebP photos. Once the first unit is published, the homepage displays uploaded units in place of the example cards.

## Local preview

From the `htdocs` folder in XAMPP, open:

`http://localhost/kwamby-ocean-paradise/`

Or copy the contents of this folder into your web server's document root.

## Before publishing

The current site content identifies Kwamby Ocean Paradise as furnished serviced apartments in Nyali, Mombasa, and lists `+254 711 457 523` as its contact number. The three apartment cards are explicitly marked as example listings because verified unit names, availability, rates, capacities, Airbnb URLs and unit-specific photos were not available. Replace those sample details and photos with the actual inventory before making the site public.

## Unit detail pages and photos

Each card links to a clean unit URL such as `/ocean-view-studio`. `.htaccess` maps that slug to the shared `unit.html` detail template, and `units.js` supplies its gallery, apartment facts, features, optional Airbnb URL and enquiry message.

To add the real unit photos:

1. Create a folder such as `assets/units/ocean-view-studio/`.
2. Upload that unit's photos into the folder using cPanel File Manager or FTP.
3. In `units.js`, replace the example `photos[].src` URLs with paths such as `assets/units/ocean-view-studio/living-room.jpg`; update each `alt` and `category`.
4. Replace the example title, summary, description, capacity, bedroom/bathroom counts, rate, minimum stay, amenities and Airbnb URL with verified details.
5. Add a card in `index.html` linking to `your-unit-slug`, and add a matching unit entry in `units.js` using that same slug.

The detail page includes a photo viewer and a date-and-guest enquiry form that opens WhatsApp. The enquiry is not a booking confirmation. Example photos currently come from Unsplash and need an internet connection until replaced with your own images.

## cPanel deployment

1. Download a backup of the current website and database before changing the live domain.
2. In cPanel File Manager or FTP, upload the contents of this folder to the domain's document root (commonly `public_html`), including `.htaccess`, `unit.html`, `unit-page.js` and `units.js`. The clean unit URLs rely on Apache `mod_rewrite` being enabled.
3. Confirm `index.html` is in the document root and test the domain over HTTPS.

The live domain currently serves a WordPress site. Uploading these files beside WordPress will not replace its homepage; deploying to the same domain root requires a planned document-root/content change. This folder does not modify the live site or its WordPress installation.
