// Shared by every page: menu, header shadow, year. Page parts run only when their elements exist.

const menuToggle = document.querySelector(".menu-toggle");
const primaryNav = document.querySelector("#primary-nav");

if (menuToggle && primaryNav) {
  const setMenu = (open) => {
    menuToggle.setAttribute("aria-expanded", String(open));
    primaryNav.classList.toggle("is-open", open);
  };
  menuToggle.addEventListener("click", () => setMenu(menuToggle.getAttribute("aria-expanded") !== "true"));
  primaryNav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setMenu(false);
  });
}

const siteHeader = document.querySelector("#site-header");
if (siteHeader) {
  const onScroll = () => siteHeader.classList.toggle("is-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}

document.querySelectorAll(".current-year, #current-year").forEach((element) => {
  element.textContent = String(new Date().getFullYear());
});

const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="assets/icons.svg#${name}"/></svg>`;
const escapeHtml = (text) => String(text ?? "").replace(/[&<>"']/g, (char) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const areaOf = (unit) => (unit.location || "Nyali, Mombasa").split(",")[0].trim();
const propertyOf = (unit) => unit.property || "Kwamby Ocean Paradise";
const priced = (units) => units.map((unit) => unit.price).filter((price) => Number.isFinite(price) && price > 0);

// Check-out can't be before check-in; both start from today.
function linkDates(arrival, departure) {
  if (!arrival || !departure) return;
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  arrival.min = today.toISOString().slice(0, 10);
  departure.min = arrival.min;
  arrival.addEventListener("change", () => {
    departure.min = arrival.value || arrival.min;
    if (departure.value && departure.value <= arrival.value) departure.value = "";
  });
}

function formatDate(value) {
  return value ? new Date(`${value}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
}

function stayCard(unit) {
  const facts = [];
  if (Number.isFinite(unit.guests)) facts.push(["users", `${unit.guests} guests`]);
  if (unit.bedrooms === 0) facts.push(["bed", "Studio"]);
  else if (Number.isFinite(unit.bedrooms)) facts.push(["bed", window.kwambyPlural(unit.bedrooms, "bedroom")]);
  if (Number.isFinite(unit.bathrooms)) facts.push(["bath", window.kwambyPlural(unit.bathrooms, "bath")]);
  const price = window.kwambyFormatPrice(unit.price);
  const photo = unit.photos[0];
  const card = document.createElement("article");
  card.className = "stay-card";
  card.innerHTML = `
    <a class="stay-image" href="${escapeHtml(unit.slug)}" tabindex="-1" aria-hidden="true">
      <img src="${escapeHtml(photo.thumb)}" alt="" loading="lazy">
      ${unit.highlights?.length ? `<span class="stay-tag">${escapeHtml(unit.highlights[0])}</span>` : ""}
      <span class="stay-area">${icon("pin")}${escapeHtml(areaOf(unit))}</span>
    </a>
    <div class="stay-info">
      <p class="stay-property">${escapeHtml(propertyOf(unit))}</p>
      <h3><a href="${escapeHtml(unit.slug)}">${escapeHtml(unit.title)}</a></h3>
      ${unit.summary ? `<p class="stay-summary">${escapeHtml(unit.summary)}</p>` : ""}
      ${facts.length ? `<ul class="stay-facts">${facts.map(([name, text]) => `<li>${icon(name)}${escapeHtml(text)}</li>`).join("")}</ul>` : ""}
      <div class="stay-footer">
        <p class="stay-price">${price ? `From <strong>${price}</strong>per night` : "<strong>Price on request</strong>"}</p>
        <a class="button button-dark" href="${escapeHtml(unit.slug)}">View stay</a>
      </div>
    </div>`;
  return card;
}

function showUnavailable(grid) {
  grid.innerHTML = `<p class="stay-grid-message">Our apartment listings are being updated. <a href="https://wa.me/${window.kwambyContact}" target="_blank" rel="noopener noreferrer">Ask us on WhatsApp</a> for availability.</p>`;
}

const units = window.kwambyPublishedUnits || Promise.resolve([]);

/* ---------- Home ---------- */

const featuredGrid = document.querySelector("#featured-grid");
if (featuredGrid) {
  units.then((list) => {
    if (!list.length) return showUnavailable(featuredGrid);
    featuredGrid.replaceChildren(...list.slice(0, Number(featuredGrid.dataset.limit) || 6).map(stayCard));
  });
}

// Known areas get a hand-picked photo and line; a new area falls back to its first unit's cover photo.
const areaInfo = {
  Nyali: ["assets/img/kwamby-pool.jpg", "Beaches within walking distance, malls and restaurants close by."],
  Buxton: ["assets/img/buxton-point-pool.jpg", "A gated estate with an Olympic-size pool, near the Mombasa CBD."],
  Diani: ["assets/img/diani-pool.jpg", "Long white-sand beaches on Kenya's south coast."]
};

const areaGrid = document.querySelector("#area-grid");
if (areaGrid) {
  units.then((list) => {
    const areas = new Map();
    list.forEach((unit) => {
      const area = areaOf(unit);
      if (!areas.has(area)) areas.set(area, []);
      areas.get(area).push(unit);
    });
    areaGrid.replaceChildren(...[...areas].map(([area, stays]) => {
      const from = Math.min(...priced(stays));
      const card = document.createElement("a");
      card.className = "area-card";
      card.href = `stays?area=${encodeURIComponent(area)}`;
      const [image, text] = areaInfo[area] || [stays[0].photos[0].src, stays[0].location];
      card.innerHTML = `
        <img src="${escapeHtml(image)}" alt="" loading="lazy">
        <div class="area-body">
          <span class="area-count">${window.kwambyPlural(stays.length, "apartment")}${Number.isFinite(from) ? ` · from ${window.kwambyFormatPrice(from)}` : ""}</span>
          <h3>${escapeHtml(area)}</h3>
          <p>${escapeHtml(text)}</p>
          <span class="area-link">View stays ${icon("arrow")}</span>
        </div>`;
      return card;
    }));
    areaGrid.closest("section").hidden = areas.size === 0;
  });
}

const stats = document.querySelectorAll("[data-stat]");
if (stats.length) {
  units.then((list) => {
    if (!list.length) return;
    const values = {
      stays: String(list.length),
      areas: String(new Set(list.map(areaOf)).size),
      from: window.kwambyFormatPrice(Math.min(...priced(list)))
    };
    stats.forEach((element) => {
      if (values[element.dataset.stat]) element.textContent = values[element.dataset.stat];
    });
  });
}

const searchForm = document.querySelector("#search-form");
if (searchForm) {
  linkDates(searchForm.elements.arrival, searchForm.elements.departure);
  const areaSelect = searchForm.elements.area;
  if (areaSelect) {
    units.then((list) => {
      [...new Set(list.map(areaOf))].forEach((area) => areaSelect.add(new Option(area, area)));
    });
  }
  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(searchForm);
    // A single-property site names the place with data-where="at Buxton Point".
    const where = data.get("area") ? ` in ${data.get("area")}` : (searchForm.dataset.where ? ` ${searchForm.dataset.where}` : "");
    window.open(window.kwambyWhatsApp(
      `Hello, I'd like to check availability${where} from ${formatDate(data.get("arrival"))} to ${formatDate(data.get("departure"))} for ${data.get("guests")} guests.`
    ), "_blank", "noopener");
  });
}

/* ---------- Stays page ---------- */

const stayGrid = document.querySelector("#stay-grid");
if (stayGrid) {
  const params = new URLSearchParams(location.search);
  const areaFilters = document.querySelector("#area-filters");
  const sizeFilter = document.querySelector("#size-filter");
  const sortOrder = document.querySelector("#sort-order");
  const count = document.querySelector("#stays-count");
  const state = { area: params.get("area") || "", property: params.get("property") || "" };
  if ([...sizeFilter.options].some((option) => option.value === params.get("beds"))) sizeFilter.value = params.get("beds");

  units.then((list) => {
    if (!list.length) {
      document.querySelector("#stays-toolbar").hidden = true;
      return showUnavailable(stayGrid);
    }
    const cards = new Map(list.map((unit) => [unit, stayCard(unit)]));

    [...new Set(list.map(areaOf))].forEach((area) => {
      const button = Object.assign(document.createElement("button"), { className: "filter-button", type: "button", textContent: area });
      button.dataset.area = area;
      areaFilters.append(button);
    });
    areaFilters.closest(".filter-group").hidden = areaFilters.children.length < 3;

    const render = () => {
      areaFilters.querySelectorAll(".filter-button").forEach((button) => {
        const active = button.dataset.area === state.area && !state.property;
        button.classList.toggle("is-active", active || (!state.area && !state.property && !button.dataset.area));
        button.setAttribute("aria-pressed", String(button.classList.contains("is-active")));
      });
      const size = sizeFilter.value;
      let shown = list.filter((unit) =>
        (!state.area || areaOf(unit) === state.area)
        && (!state.property || propertyOf(unit) === state.property)
        && (size === "" || (size === "3" ? unit.bedrooms >= 3 : unit.bedrooms === Number(size))));
      if (sortOrder.value) {
        const direction = sortOrder.value === "price-asc" ? 1 : -1;
        shown = [...shown].sort((a, b) => ((a.price || Infinity) - (b.price || Infinity)) * direction);
      }
      if (shown.length) {
        stayGrid.replaceChildren(...shown.map((unit) => cards.get(unit)));
      } else {
        stayGrid.innerHTML = `<p class="stay-grid-message">No stays match those filters. <a href="${location.pathname.split("/").pop() || "./"}">Show all stays</a></p>`;
      }
      const where = state.property || state.area;
      count.textContent = `${window.kwambyPlural(shown.length, "stay")}${where ? ` at ${where}` : ""}`;
    };

    areaFilters.addEventListener("click", (event) => {
      const button = event.target.closest(".filter-button");
      if (!button) return;
      state.area = button.dataset.area;
      state.property = "";
      const url = new URL(location.href);
      url.search = state.area ? `?area=${encodeURIComponent(state.area)}` : "";
      history.replaceState(null, "", url);
      render();
    });
    sizeFilter.addEventListener("change", render);
    sortOrder.addEventListener("change", render);
    render();
  });
}

/* ---------- Contact page ---------- */

const enquiryForm = document.querySelector("#enquiry-form");
if (enquiryForm && document.querySelector("#enquiry-stay")) {
  const stay = enquiryForm.elements.stay;
  linkDates(enquiryForm.elements.arrival, enquiryForm.elements.departure);
  units.then((list) => {
    list.forEach((unit) => stay.add(new Option(`${unit.title} (${areaOf(unit)})`, unit.title)));
    const wanted = new URLSearchParams(location.search).get("stay");
    const match = list.find((unit) => unit.slug === wanted);
    if (match) stay.value = match.title;
  });
  enquiryForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(enquiryForm);
    const lines = [
      `Hello, my name is ${data.get("name").trim()}.`,
      `I'd like to stay ${data.get("stay") ? `at ${data.get("stay")} ` : ""}from ${formatDate(data.get("arrival"))} to ${formatDate(data.get("departure"))}, ${data.get("guests")} guests.`,
      data.get("stay") ? "" : "Could you suggest an apartment?",
      data.get("message").trim()
    ].filter(Boolean);
    window.open(window.kwambyWhatsApp(lines.join("\n")), "_blank", "noopener");
  });
}

// In-page links ("#about"): the unit page has <base href="./">, which would otherwise send them to the home page.
document.addEventListener("click", (event) => {
  const link = !event.defaultPrevented && event.target.closest('a[href^="#"]');
  const target = link && document.getElementById(decodeURIComponent(link.getAttribute("href").slice(1)));
  if (!target) return;
  event.preventDefault();
  target.scrollIntoView({ behavior: "smooth", block: "start" });
  history.replaceState(null, "", `${location.pathname}${location.search}${link.getAttribute("href")}`);
});
