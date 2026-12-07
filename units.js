window.kwambyContact = "254711457523";

window.kwambyPublishedUnits = fetch("listings.php?view=units")
  .then((response) => response.ok ? response.json() : [])
  .catch(() => []);

window.kwambyUnits = [
  {
    slug: "ocean-view-studio",
    title: "Ocean View Studio",
    type: "Studio example",
    summary: "A furnished serviced stay for two, with the coast close by.",
    description: "Make yourself at home in a furnished serviced apartment in Nyali. Share your dates with our team and we will confirm availability, rates and the details of this unit.",
    bedrooms: "",
    beds: "",
    bathrooms: "",
    guests: "",
    price: "",
    minimumStay: "",
    airbnbUrl: "",
    amenities: ["Furnished apartment", "Serviced stay", "Nyali, Mombasa"],
    photos: [
      {
        src: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=85",
        alt: "Illustrative furnished apartment living room",
        category: "Living area"
      },
      {
        src: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80",
        alt: "Illustrative bright apartment interior",
        category: "Living area"
      },
      {
        src: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1000&q=80",
        alt: "Illustrative apartment lounge",
        category: "Living area"
      },
      {
        src: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=80",
        alt: "Illustrative apartment bedroom",
        category: "Bedroom"
      },
      {
        src: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1000&q=80",
        alt: "Illustrative apartment interior detail",
        category: "Details"
      }
    ]
  },
  {
    slug: "coastal-one-bedroom",
    title: "Coastal One-Bedroom",
    type: "One-bedroom example",
    summary: "A comfortable home base for a longer visit or a work-from-coast stay.",
    description: "Settle into a furnished serviced apartment and enjoy a change of scene in Nyali, Mombasa. Ask our team for confirmed unit details, current rates and availability.",
    bedrooms: "",
    beds: "",
    bathrooms: "",
    guests: "",
    price: "",
    minimumStay: "",
    airbnbUrl: "",
    amenities: ["Furnished apartment", "Serviced stay", "Nyali, Mombasa"],
    photos: [
      {
        src: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1400&q=85",
        alt: "Illustrative furnished apartment",
        category: "Living area"
      },
      {
        src: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80",
        alt: "Illustrative apartment lounge",
        category: "Living area"
      },
      {
        src: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=80",
        alt: "Illustrative apartment bedroom",
        category: "Bedroom"
      },
      {
        src: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1000&q=80",
        alt: "Illustrative apartment interior",
        category: "Living area"
      },
      {
        src: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1000&q=80",
        alt: "Illustrative apartment detail",
        category: "Details"
      }
    ]
  },
  {
    slug: "family-coastal-apartment",
    title: "Family Coastal Apartment",
    type: "Family stay example",
    summary: "A welcoming setting for family time, holiday memories and unhurried days.",
    description: "Enjoy a furnished serviced stay in Nyali, with space to make yourself at home. Contact our team to confirm this unit's layout, capacity, rates and availability.",
    bedrooms: "",
    beds: "",
    bathrooms: "",
    guests: "",
    price: "",
    minimumStay: "",
    airbnbUrl: "",
    amenities: ["Furnished apartment", "Serviced stay", "Nyali, Mombasa"],
    photos: [
      {
        src: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1400&q=85",
        alt: "Illustrative spacious apartment living room",
        category: "Living area"
      },
      {
        src: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80",
        alt: "Illustrative apartment lounge",
        category: "Living area"
      },
      {
        src: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=80",
        alt: "Illustrative apartment bedroom",
        category: "Bedroom"
      },
      {
        src: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80",
        alt: "Illustrative apartment interior",
        category: "Living area"
      },
      {
        src: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1000&q=80",
        alt: "Illustrative apartment detail",
        category: "Details"
      }
    ]
  }
];
