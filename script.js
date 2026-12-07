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

const filterButtons = document.querySelectorAll(".filter-button");
const filterStatus = document.querySelector("#filter-status");

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const filter = button.dataset.filter;
    let visibleCount = 0;

    filterButtons.forEach((item) => {
      const isActive = item === button;
      item.classList.toggle("is-active", isActive);
      item.setAttribute("aria-pressed", String(isActive));
    });

    document.querySelectorAll(".stay-card").forEach((card) => {
      const audiences = card.dataset.audience.split(" ");
      const isVisible = filter === "all" || audiences.includes(filter);
      card.hidden = !isVisible;
      visibleCount += Number(isVisible);
    });

    if (filterStatus) {
      filterStatus.textContent = `${visibleCount} ${visibleCount === 1 ? "stay" : "stays"} shown.`;
    }
  });
});

const stayGrid = document.querySelector("#stay-grid");
const cardTemplate = document.querySelector("#stay-card-template");
if (stayGrid && cardTemplate) {
  window.kwambyPublishedUnits.then((units) => {
    if (!units.length) {
      document.querySelector("#stay-grid-message").innerHTML =
        `Our apartment listings are being updated. <a href="https://wa.me/${window.kwambyContact}" target="_blank" rel="noopener noreferrer">Ask us on WhatsApp ↗</a> for availability.`;
      document.querySelector(".filter-row").hidden = true;
      return;
    }

    const cards = units.map((unit) => {
      const card = cardTemplate.content.firstElementChild.cloneNode(true);
      card.dataset.audience = (unit.audience || []).join(" ");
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
      window.kwambyFacts(unit).slice(0, 2).forEach((fact, index) => {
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
      card.querySelector(".stay-link").href = window.kwambyWhatsApp(`Hello, I would like to ask about ${unit.title} at Kwamby Ocean Paradise.`);
      return card;
    });
    stayGrid.replaceChildren(...cards);

    // Hide audience filters nobody is tagged with.
    const audiences = new Set(units.flatMap((unit) => unit.audience || []));
    filterButtons.forEach((button) => {
      button.hidden = button.dataset.filter !== "all" && !audiences.has(button.dataset.filter);
    });
    document.querySelector(".filter-row").hidden = audiences.size === 0;
  });
}

const year = document.querySelector("#current-year");
if (year) {
  year.textContent = String(new Date().getFullYear());
}
