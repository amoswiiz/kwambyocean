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
if (stayGrid) {
  window.kwambyPublishedUnits.then((units) => {
    if (!units.length) return;

    const template = stayGrid.querySelector(".stay-card");
    const cards = units.map((unit) => {
      const card = template.cloneNode(true);
      card.dataset.audience = unit.audience.join(" ");
      const photoLink = card.querySelector(".stay-image");
      photoLink.href = unit.slug;
      photoLink.setAttribute("aria-label", `View details for ${unit.title}`);
      const image = photoLink.querySelector("img");
      image.src = unit.photos[0].src;
      image.alt = unit.photos[0].alt;
      card.querySelector(".stay-tag").remove();
      card.querySelector(".stay-meta").textContent = [unit.type, unit.price].filter(Boolean).join(" · ");
      card.querySelector("h3").textContent = unit.title;
      card.querySelector("p").textContent = unit.summary;
      card.querySelector(".stay-detail-link").href = unit.slug;
      const message = encodeURIComponent(`Hello, I would like to ask about ${unit.title}.`);
      card.querySelector(".stay-link").href = `https://wa.me/${window.kwambyContact}?text=${message}`;
      return card;
    });
    stayGrid.replaceChildren(...cards);
    stayGrid.parentElement.querySelector(".listing-notice")?.setAttribute("hidden", "");
    document.querySelector(".filter-row").setAttribute("aria-label", "Filter stays");
    document.querySelector(".filter-button.is-active")?.click();
  });
}

const year = document.querySelector("#current-year");
if (year) {
  year.textContent = String(new Date().getFullYear());
}
