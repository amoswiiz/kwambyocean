const $ = (selector) => document.querySelector(selector);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setMeta(name, content, attribute = "name") {
  let tag = document.querySelector(`meta[${attribute}="${name}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attribute, name);
    document.head.append(tag);
  }
  tag.content = content;
}

function notFound() {
  // The breadcrumb's first link is this site's listing page ("stays" or "apartments").
  const listing = document.querySelector(".breadcrumbs a")?.getAttribute("href") || "./";
  $("#unit-root").innerHTML = `
    <section class="unit-heading unit-missing">
      <p class="eyebrow"><span class="eyebrow-line"></span> Mombasa, Kenya</p>
      <h1>Stay not found</h1>
      <p class="unit-factline">This apartment is not listed right now. Browse our other apartments or ask us on WhatsApp.</p>
      <a class="button button-dark" href="${listing}">Browse all apartments</a>
    </section>`;
}

function renderUnit(unit, allUnits) {
  const price = window.kwambyFormatPrice(unit.price);
  const location = unit.location || "Nyali, Mombasa";
  const property = unit.property || "Kwamby Ocean Paradise";

  document.title = `${unit.title} | ${document.documentElement.dataset.site || "Kwamby Ocean Paradise"}`;
  setMeta("description", unit.summary);
  setMeta("og:title", unit.title, "property");
  setMeta("og:description", unit.summary, "property");
  setMeta("og:image", new URL(unit.photos[0].src, document.baseURI).href, "property");

  $("#crumb-location").textContent = location;
  $("#crumb-title").textContent = unit.title;
  $("#unit-type").textContent = `${unit.type} · ${location}`;
  $("#unit-title").textContent = unit.title;
  $("#unit-factline").textContent = [property, ...window.kwambyFacts(unit)].join(" · ");
  $("#location-text").textContent = location;
  $("#location-property").textContent = property;
  const mapQuery = encodeURIComponent(`${property}, ${location}, Kenya`);
  $("#unit-map").src = `https://maps.google.com/maps?q=${mapQuery}&z=14&output=embed`;
  $("#unit-map").title = `Map of ${property}`;
  $("#unit-map-link").href = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;

  const tags = $("#unit-tags");
  (unit.highlights || []).forEach((tag) => tags.append(element("span", "", tag)));

  // About
  const description = $("#unit-description");
  unit.description.split(/\n\s*\n/).forEach((paragraph) => description.append(element("p", "", paragraph.trim())));

  // Details
  const facts = [
    ["Price", price ? `From ${price} / night` : "Price on request"],
    ["Property type", unit.type],
    ["Bedrooms", unit.bedrooms === 0 ? "Studio" : window.kwambyPlural(unit.bedrooms, "bedroom")],
    ["Beds", window.kwambyPlural(unit.beds, "bed")],
    ["Bathrooms", window.kwambyPlural(unit.bathrooms, "bathroom")],
    ["Guests", Number.isFinite(unit.guests) ? `Up to ${window.kwambyPlural(unit.guests, "guest")}` : ""],
    ["Minimum stay", unit.minimumStay]
  ];
  facts.filter(([, value]) => value).forEach(([label, value]) => {
    const row = element("div", "unit-fact");
    row.append(element("dt", "", label), element("dd", "", value));
    $("#unit-facts").append(row);
  });

  // Optional sections disappear when empty.
  const lists = { sleeping: "#unit-sleeping", amenities: "#unit-amenities", goodToKnow: "#unit-good" };
  Object.entries(lists).forEach(([key, selector]) => {
    const items = unit[key] || [];
    if (!items.length) {
      document.querySelectorAll(`[data-optional="${key}"]`).forEach((node) => node.remove());
      return;
    }
    items.forEach((text) => {
      if (key === "sleeping") {
        const [room, ...rest] = text.split(":");
        const item = element("li", "sleep-card");
        item.append(element("span", "sleep-icon", "▭"), element("strong", "", room.trim()));
        if (rest.length) item.append(element("span", "", rest.join(":").trim()));
        $(selector).append(item);
      } else {
        $(selector).append(element("li", "", text));
      }
    });
  });

  // Price card
  $("#price-amount").textContent = price || "Price on request";
  $("#price-unit").hidden = !price;
  document.querySelector(".price-from").hidden = !price;
  $("#price-note").textContent = unit.priceNote || "";
  if (price) {
    $("#mobile-price").textContent = price;
    $("#unit-mobile-bar").hidden = false;
  }
  const guestSelect = $("#guest-count");
  guestSelect.append(new Option("Select guests", ""));
  for (let count = 1; count <= (unit.guests || 8); count += 1) {
    guestSelect.append(new Option(window.kwambyPlural(count, "guest"), String(count)));
  }
  const intro = `Hello, I am interested in ${unit.title} at ${property} (${location.split(",")[0]}).`;
  $("#unit-whatsapp").href = window.kwambyWhatsApp(`${intro} Please let me know availability and rates.`);
  document.querySelector(".nav-cta")?.setAttribute("href", "#unit-enquiry");
  if (unit.airbnbUrl) {
    $("#unit-airbnb").href = unit.airbnbUrl;
    $("#unit-airbnb").hidden = false;
  }

  const arrival = $("#arrival");
  const departure = $("#departure");
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  arrival.min = today.toISOString().slice(0, 10);
  departure.min = arrival.min;
  arrival.addEventListener("change", () => {
    departure.min = arrival.value || arrival.min;
    if (departure.value && departure.value <= arrival.value) departure.value = "";
  });
  $("#enquiry-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (departure.value <= arrival.value) {
      departure.setCustomValidity("Check-out must be after check-in.");
      departure.reportValidity();
      departure.addEventListener("input", () => departure.setCustomValidity(""), { once: true });
      return;
    }
    const data = new FormData(event.currentTarget);
    const message = [
      intro,
      `Check-in: ${data.get("arrival")}`,
      `Check-out: ${data.get("departure")}`,
      `Guests: ${data.get("guests")}`,
      data.get("name") ? `Name: ${data.get("name")}` : "",
      `Link: ${window.location.href}`
    ].filter(Boolean).join("\n");
    window.open(window.kwambyWhatsApp(message), "_blank", "noopener,noreferrer");
  });

  $("#unit-share").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    const data = { title: unit.title, text: unit.summary, url: window.location.href };
    try {
      if (navigator.share) {
        await navigator.share(data);
      } else {
        await navigator.clipboard.writeText(data.url);
        button.firstChild.textContent = "Link copied ";
        setTimeout(() => { button.firstChild.textContent = "Share "; }, 2000);
      }
    } catch {
      // Share sheet dismissed.
    }
  });

  renderGallery(unit);
  renderMore(unit, allUnits);
  $("#unit-root").removeAttribute("aria-busy");
}

function renderGallery(unit) {
  const photos = unit.photos;
  const viewer = $("#photo-viewer");
  const browser = $("#photo-browser");
  let active = 0;

  $("#gallery-main-image").src = photos[0].src;
  $("#gallery-main-image").alt = photos[0].alt;
  $("#gallery-all").firstChild.textContent = `View all ${photos.length} photos `;
  const thumbs = $("#gallery-thumbs");
  photos.slice(1, 5).forEach((photo, index) => {
    const button = element("button", "gallery-thumb");
    button.type = "button";
    button.dataset.photoIndex = String(index + 1);
    button.setAttribute("aria-label", `Open photo ${index + 2}: ${photo.category}`);
    const image = element("img");
    image.src = photo.thumb;
    image.alt = photo.alt;
    button.append(image);
    thumbs.append(button);
  });
  $("#unit-gallery").classList.toggle("is-single", photos.length < 3);

  function show(index) {
    active = (index + photos.length) % photos.length;
    const photo = photos[active];
    $("#viewer-image").src = photo.src;
    $("#viewer-image").alt = photo.alt;
    $("#viewer-caption").textContent = photo.category;
    $("#viewer-position").textContent = `${active + 1} / ${photos.length}`;
    new Image().src = photos[(active + 1) % photos.length].src;
  }
  function open(index) {
    show(index);
    if (!viewer.open) viewer.showModal();
  }

  // Browse-all dialog, grouped by room in the order rooms first appear.
  const groups = new Map();
  photos.forEach((photo, index) => {
    if (!groups.has(photo.category)) groups.set(photo.category, []);
    groups.get(photo.category).push([photo, index]);
  });
  $("#browser-title").textContent = unit.title;
  $("#browser-count").textContent = window.kwambyPlural(photos.length, "photo");
  groups.forEach((items, category) => {
    const id = `room-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    const chip = element("a", "browser-chip");
    chip.href = `#${id}`;
    chip.append(element("span", "", category), element("small", "", String(items.length)));
    chip.addEventListener("click", (event) => {
      event.preventDefault();
      document.getElementById(id).scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#browser-chips").append(chip);

    const section = element("section", "browser-group");
    section.id = id;
    section.append(element("h3", "", category));
    const grid = element("div", "browser-grid");
    items.forEach(([photo, index]) => {
      const button = element("button", "browser-photo");
      button.type = "button";
      button.setAttribute("aria-label", `Open photo ${index + 1}: ${category}`);
      const image = element("img");
      image.src = photo.thumb;
      image.alt = photo.alt;
      image.loading = "lazy";
      button.append(image);
      button.addEventListener("click", () => open(index));
      grid.append(button);
    });
    section.append(grid);
    $("#browser-groups").append(section);
  });

  document.querySelectorAll("[data-photo-index]").forEach((button) => {
    button.addEventListener("click", () => open(Number(button.dataset.photoIndex)));
  });
  $("#gallery-all").addEventListener("click", () => {
    browser.showModal();
    browser.scrollTop = 0;
  });
  $("#browser-close").addEventListener("click", () => browser.close());
  $("#viewer-close").addEventListener("click", () => viewer.close());
  $("#viewer-previous").addEventListener("click", () => show(active - 1));
  $("#viewer-next").addEventListener("click", () => show(active + 1));
  viewer.addEventListener("click", (event) => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(active - 1);
    if (event.key === "ArrowRight") show(active + 1);
  });
  let touchX = null;
  viewer.addEventListener("touchstart", (event) => { touchX = event.touches[0].clientX; }, { passive: true });
  viewer.addEventListener("touchend", (event) => {
    if (touchX === null) return;
    const delta = event.changedTouches[0].clientX - touchX;
    if (Math.abs(delta) > 45) show(active + (delta < 0 ? 1 : -1));
    touchX = null;
  });
}

function renderMore(unit, allUnits) {
  const others = allUnits.filter((item) => item.slug !== unit.slug).slice(0, 3);
  if (!others.length) return;
  others.forEach((other) => {
    const card = element("a", "more-card");
    card.href = other.slug;
    const image = element("img");
    image.src = other.photos[0].thumb;
    image.alt = other.photos[0].alt;
    image.loading = "lazy";
    const price = window.kwambyFormatPrice(other.price);
    card.append(
      image,
      element("span", "more-meta", window.kwambyFacts(other).slice(0, 2).join(" · ")),
      element("strong", "", other.title),
      element("span", "more-price", price ? `From ${price} / night` : "Price on request")
    );
    $("#unit-more-grid").append(card);
  });
  $("#unit-more").hidden = false;
}

window.kwambyPublishedUnits.then((units) => {
  const slug = new URLSearchParams(window.location.search).get("unit")
    || window.location.pathname.split("/").filter(Boolean).pop();
  const unit = units.find((item) => item.slug === slug);
  if (unit) {
    renderUnit(unit, units);
  } else {
    notFound();
  }
});
