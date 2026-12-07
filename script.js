const menuToggle = document.querySelector(".menu-toggle");
const primaryNav = document.querySelector("#primary-nav");

if (menuToggle && primaryNav) {
  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
    primaryNav.classList.toggle("is-open", !isOpen);
  });

  primaryNav.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      menuToggle.setAttribute("aria-expanded", "false");
      primaryNav.classList.remove("is-open");
    }
  });
}
const filterRow = document.querySelector(".filter-row");
const filterStatus = document.querySelector("#filter-status");
const areaOf = (unit) => (unit.location || "Nyali, Mombasa").split(",")[0].trim();

// Filters: data-filter="all", an audience ("couples"), or an area ("area:Diani").
filterRow?.addEventListener("click", (event) => {
  const button = event.target.closest(".filter-button");
  if (!button) return;
  const filter = button.dataset.filter;
  let visibleCount = 0;

  filterRow.querySelectorAll(".filter-button").forEach((item) => {
    const isActive = item === button;
    item.classList.toggle("is-active", isActive);
    item.setAttribute("aria-pressed", String(isActive));
  });

  document.querySelectorAll(".stay-card").forEach((card) => {
    const isVisible = filter === "all"
      || (filter.startsWith("area:") ? card.dataset.area === filter.slice(5) : card.dataset.audience.split(" ").includes(filter));
    card.hidden = !isVisible;
    visibleCount += Number(isVisible);
  });

  if (filterStatus) {
    filterStatus.textContent = `${visibleCount} ${visibleCount === 1 ? "stay" : "stays"} shown.`;
  }
});

const stayGrid = document.querySelector("#stay-grid");
const cardTemplate = document.querySelector("#stay-card-template");
if (stayGrid && cardTemplate) {
  window.kwambyPublishedUnits.then((units) => {
    if (!units.length) {
      document.querySelector("#stay-grid-message").innerHTML =
        `Our apartment listings are being updated. <a href="https://wa.me/${window.kwambyContact}" target="_blank" rel="noopener noreferrer">Ask us on WhatsApp ↗</a> for availability.`;
      filterRow.hidden = true;
      return;
    }

    const cards = units.map((unit) => {
      const card = cardTemplate.content.firstElementChild.cloneNode(true);
      const property = unit.property || "Kwamby Ocean Paradise";
      card.dataset.audience = (unit.audience || []).join(" ");
      card.dataset.area = areaOf(unit);
      const photoLink = card.querySelector(".stay-image");
      photoLink.href = unit.slug;
      photoLink.setAttribute("aria-label", `View details for ${unit.title}`);
      const image = photoLink.querySelector("img");
      image.src = unit.photos[0].thumb;
      image.alt = unit.photos[0].alt;
      const tag = card.querySelector(".stay-tag");
      if (unit.highlights?.length) {
        tag.textContent = unit.highlights[0];
      } else {
        tag.remove();
      }
      const meta = card.querySelector(".stay-meta");
      [areaOf(unit), ...window.kwambyFacts(unit).slice(0, 2)].forEach((fact, index) => {
        if (index) meta.append(Object.assign(document.createElement("span"), { className: "meta-dot" }));
        meta.append(Object.assign(document.createElement("span"), { textContent: fact }));
      });
      card.querySelector("h3").textContent = unit.title;
      card.querySelector(".stay-summary").textContent = unit.summary;
      const price = window.kwambyFormatPrice(unit.price);
      card.querySelector(".stay-price").innerHTML = price
        ? `From <strong>${price}</strong> / night`
        : "Price on request";
      card.querySelector(".stay-detail-link").href = unit.slug;
      card.querySelector(".stay-link").href = window.kwambyWhatsApp(`Hello, I would like to ask about ${unit.title} at ${property}.`);
      return card;
    });
    stayGrid.replaceChildren(...cards);

    // Audience filters only for audiences in use; one area filter per area when there are several.
    const audiences = new Set(units.flatMap((unit) => unit.audience || []));
    filterRow.querySelectorAll(".filter-button").forEach((button) => {
      button.hidden = button.dataset.filter !== "all" && !audiences.has(button.dataset.filter);
    });
    const areas = [...new Set(units.map(areaOf))];
    if (areas.length > 1) {
      areas.forEach((area) => {
        const button = Object.assign(document.createElement("button"), {
          className: "filter-button filter-area", type: "button", textContent: area
        });
        button.dataset.filter = `area:${area}`;
        button.setAttribute("aria-pressed", "false");
        filterRow.append(button);
      });
    }
    filterRow.hidden = audiences.size === 0 && areas.length < 2;
  });
}

const year = document.querySelector("#current-year");
if (year) {
  year.textContent = String(new Date().getFullYear());
}
