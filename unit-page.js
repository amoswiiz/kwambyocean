window.kwambyPublishedUnits.then((publishedUnits) => {
  const unitId = new URLSearchParams(window.location.search).get("unit");
  const unit = [...publishedUnits, ...window.kwambyUnits].find((item) => item.slug === unitId);

  if (unit) {
    document.querySelector('.unit-preview-notice').hidden = publishedUnits.includes(unit);
    document.title = `${unit.title} | Kwamby Ocean Paradise`;
    document.querySelector("#unit-title").textContent = unit.title;
    document.querySelector("#unit-type").textContent = unit.type;
    document.querySelector("#unit-summary").textContent = unit.summary;
    document.querySelector("#unit-description").textContent = unit.description;

    const tags = document.querySelector("#unit-tags");
    ["Furnished", "Serviced apartment", "Nyali, Mombasa"].forEach((tag) => {
      const item = document.createElement("span");
      item.textContent = tag;
      tags.append(item);
    });

    const facts = [
      ["Bedrooms", unit.bedrooms],
      ["Beds", unit.beds],
      ["Bathrooms", unit.bathrooms],
      ["Guests", unit.guests],
      ["Minimum stay", unit.minimumStay],
      ["Nightly rate", unit.price]
    ];
    const factsList = document.querySelector("#unit-facts");
    facts.forEach(([label, value]) => {
      const row = document.createElement("div");
      row.className = "unit-fact";
      const term = document.createElement("dt");
      term.textContent = label;
      const detail = document.createElement("dd");
      detail.textContent = value || "Confirm with host";
      row.append(term, detail);
      factsList.append(row);
    });

    const amenities = document.querySelector("#unit-amenities");
    unit.amenities.forEach((amenity) => {
      const item = document.createElement("span");
      item.className = "amenity-chip";
      item.textContent = amenity;
      amenities.append(item);
    });

    const mainPhoto = document.querySelector("#gallery-main-image");
    const thumbs = document.querySelector("#gallery-thumbs");
    const galleryCount = document.querySelector("#gallery-count");
    const dialog = document.querySelector("#photo-viewer");
    const viewerImage = document.querySelector("#viewer-image");
    const viewerCaption = document.querySelector("#viewer-caption");
    const viewerPosition = document.querySelector("#viewer-position");
    let activePhoto = 0;

    function showPhoto(index) {
      activePhoto = (index + unit.photos.length) % unit.photos.length;
      const photo = unit.photos[activePhoto];
      viewerImage.src = photo.src;
      viewerImage.alt = photo.alt;
      viewerCaption.textContent = photo.category;
      viewerPosition.textContent = `${activePhoto + 1} / ${unit.photos.length}`;
    }

    mainPhoto.src = unit.photos[0].src;
    mainPhoto.alt = unit.photos[0].alt;
    galleryCount.textContent = `${unit.photos.length} photos`;

    unit.photos.slice(1, 5).forEach((photo, index) => {
      const button = document.createElement("button");
      button.className = "gallery-thumb";
      button.type = "button";
      button.dataset.photoIndex = String(index + 1);
      button.setAttribute("aria-label", `Open photo ${index + 2}: ${photo.category}`);
      const image = document.createElement("img");
      image.src = photo.src;
      image.alt = photo.alt;
      image.loading = "lazy";
      button.append(image);
      thumbs.append(button);
    });

    document.querySelectorAll("[data-photo-index]").forEach((button) => {
      button.addEventListener("click", () => {
        showPhoto(Number(button.dataset.photoIndex));
        dialog.showModal();
      });
    });

    document.querySelector("#gallery-all").addEventListener("click", () => {
      showPhoto(0);
      dialog.showModal();
    });

    document.querySelector("#viewer-close").addEventListener("click", () => dialog.close());
    document.querySelector("#viewer-previous").addEventListener("click", () => showPhoto(activePhoto - 1));
    document.querySelector("#viewer-next").addEventListener("click", () => showPhoto(activePhoto + 1));
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) {
        dialog.close();
      }
    });

    const whatsappUrl = `https://wa.me/${window.kwambyContact}?text=${encodeURIComponent(`Hello, I am interested in ${unit.title}. Please let me know availability and rates.`)}`;
    document.querySelector("#unit-whatsapp-top").href = whatsappUrl;

    const arrival = document.querySelector("#arrival");
    const departure = document.querySelector("#departure");
    departure.min = arrival.value || departure.min;
    arrival.addEventListener("change", () => {
      departure.min = arrival.value;
      if (departure.value && departure.value <= arrival.value) {
        departure.value = "";
      }
    });

    document.querySelector("#enquiry-form").addEventListener("submit", (event) => {
      event.preventDefault();
      if (departure.value <= arrival.value) {
        departure.setCustomValidity("Check-out must be after check-in.");
        departure.reportValidity();
        departure.addEventListener("input", () => departure.setCustomValidity(""), { once: true });
        return;
      }

      const formData = new FormData(event.currentTarget);
      const message = [
        `Hello, I am interested in ${unit.title}.`,
        `Check-in: ${formData.get("arrival")}`,
        `Check-out: ${formData.get("departure")}`,
        `Guests: ${formData.get("guests")}`,
        formData.get("name") ? `Name: ${formData.get("name")}` : ""
      ].filter(Boolean).join("\n");
      window.open(`https://wa.me/${window.kwambyContact}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
    });

    if (unit.airbnbUrl) {
      const airbnbLink = document.createElement("a");
      airbnbLink.className = "text-link unit-airbnb-link";
      airbnbLink.href = unit.airbnbUrl;
      airbnbLink.target = "_blank";
      airbnbLink.rel = "noopener noreferrer";
      airbnbLink.textContent = "View on Airbnb ↗";
      document.querySelector(".unit-heading-actions").append(airbnbLink);
    }
  } else {
    document.querySelector(".unit-heading").innerHTML = `
      <div>
        <p class="eyebrow"><span class="eyebrow-line"></span> Nyali, Mombasa</p>
        <h1>Stay not found</h1>
        <p class="unit-summary">Choose a listed apartment to view its details.</p>
      </div>
      <a class="button button-dark" href="index.html#stays">Browse all stays</a>
    `;
  }

  const year = document.querySelector("#current-year");
  if (year) {
    year.textContent = String(new Date().getFullYear());
  }
});
