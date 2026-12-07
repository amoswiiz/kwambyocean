window.kwambyContact = "254711457523";

// Units published from listings.php (the admin page). A site for one property
// (<html data-property="Buxton Point">) only sees that property's units.
window.kwambyPublishedUnits = fetch("listings.php?view=units")
  .then((response) => response.ok ? response.json() : [])
  .then((units) => {
    const only = document.documentElement.dataset.property;
    return only ? units.filter((unit) => unit.property === only) : units;
  })
  .catch(() => []);

window.kwambyFormatPrice = (price) =>
  Number.isFinite(price) && price > 0 ? `KES ${price.toLocaleString("en-KE")}` : "";

window.kwambyPlural = (count, word, plural = `${word}s`) =>
  Number.isFinite(count) ? `${count} ${count === 1 ? word : plural}` : "";

// "Up to 4 guests · 2 bedrooms · 3 beds · 2 bathrooms" (studio when bedrooms is 0).
window.kwambyFacts = (unit) => [
  Number.isFinite(unit.guests) ? `Up to ${window.kwambyPlural(unit.guests, "guest")}` : "",
  unit.bedrooms === 0 ? "Studio" : window.kwambyPlural(unit.bedrooms, "bedroom"),
  window.kwambyPlural(unit.beds, "bed"),
  window.kwambyPlural(unit.bathrooms, "bathroom")
].filter(Boolean);

window.kwambyWhatsApp = (message) =>
  `https://wa.me/${window.kwambyContact}?text=${encodeURIComponent(message)}`;
