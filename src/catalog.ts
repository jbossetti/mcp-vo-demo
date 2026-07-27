/**
 * Catálogo compartido de VO Viajes.
 * Lo importan el servidor MCP (validación autoritativa) y la UI
 * (vista previa standalone), para que nunca se desincronicen.
 */

export const AGENCY_NAME = "VO Viajes";
export const CURRENCY = "ARS" as const;
export const TAX_RATE = 0.21;
export const MAX_TRAVELERS = 6;

export const SEARCH_DATA_MARKER = "VO_PAQUETES_DATA:";
export const PAYMENT_DATA_MARKER = "VO_PAGO_DATA:";

export type SceneKind = "mountain" | "beach" | "city";

export type TravelPackage = {
  id: string;
  title: string;
  destination: string;
  country: string;
  hotel: string;
  stars: number;
  nights: number;
  departure: string;
  includes: string[];
  pricePerPerson: number;
  rating: number;
  reviews: number;
  badge: string;
  scene: SceneKind;
  variant: number;
};

export type DestinationInfo = {
  name: string;
  country: string;
  tagline: string;
  aliases: string[];
};

export type SearchData = {
  agency: string;
  currency: typeof CURRENCY;
  demoMode: boolean;
  query: string;
  destination: { name: string; country: string; tagline: string } | null;
  packages: TravelPackage[];
  availableDestinations: string[];
};

export type PaymentData = {
  orderId: string;
  packageId: string;
  packageTitle: string;
  destination: string;
  hotel: string;
  nights: number;
  departure: string;
  travelers: number;
  currency: typeof CURRENCY;
  pricePerPerson: number;
  subtotal: number;
  taxes: number;
  total: number;
  status: "pago_realizado";
  message: string;
};

export const DESTINATIONS: DestinationInfo[] = [
  {
    name: "Bariloche",
    country: "Argentina",
    tagline: "Montañas, lagos y bosques en plena Patagonia.",
    aliases: [
      "bariloche",
      "san carlos de bariloche",
      "patagonia",
      "rio negro",
      "sur argentino",
      "argentina"
    ]
  },
  {
    name: "Cancún",
    country: "México",
    tagline: "Arena blanca y mar turquesa en el Caribe mexicano.",
    aliases: [
      "cancun",
      "caribe",
      "riviera maya",
      "mexico",
      "playa del carmen",
      "quintana roo"
    ]
  },
  {
    name: "París",
    country: "Francia",
    tagline: "La ciudad luz: arte, cafés y la Torre Eiffel.",
    aliases: ["paris", "francia", "europa", "ciudad luz"]
  }
];

export const PACKAGES: TravelPackage[] = [
  // ── Bariloche ────────────────────────────────────────────────
  {
    id: "brc-esencial",
    title: "Bariloche Esencial",
    destination: "Bariloche",
    country: "Argentina",
    hotel: "Hotel Cerro Sur",
    stars: 3,
    nights: 4,
    departure: "12 sep 2026",
    includes: ["Vuelo ida y vuelta", "Traslados", "Desayuno"],
    pricePerPerson: 780000,
    rating: 4.5,
    reviews: 312,
    badge: "Más vendido",
    scene: "mountain",
    variant: 0
  },
  {
    id: "brc-lago-premium",
    title: "Lago & Bosque Premium",
    destination: "Bariloche",
    country: "Argentina",
    hotel: "Hotel Costa del Lago",
    stars: 5,
    nights: 5,
    departure: "3 oct 2026",
    includes: ["Vuelo ida y vuelta", "Traslados", "Media pensión", "Spa"],
    pricePerPerson: 1890000,
    rating: 4.9,
    reviews: 187,
    badge: "Premium",
    scene: "mountain",
    variant: 1
  },
  {
    id: "brc-aventura",
    title: "Aventura en el Cerro",
    destination: "Bariloche",
    country: "Argentina",
    hotel: "Refugio Catedral",
    stars: 3,
    nights: 3,
    departure: "22 ago 2026",
    includes: ["Vuelo ida y vuelta", "Excursión Cerro Catedral", "Desayuno"],
    pricePerPerson: 690000,
    rating: 4.4,
    reviews: 268,
    badge: "Oferta",
    scene: "mountain",
    variant: 2
  },
  {
    id: "brc-romantica",
    title: "Escapada Romántica",
    destination: "Bariloche",
    country: "Argentina",
    hotel: "Hostería del Bosque",
    stars: 4,
    nights: 4,
    departure: "18 sep 2026",
    includes: ["Vuelo ida y vuelta", "Cena romántica", "Circuito Chico", "Desayuno"],
    pricePerPerson: 1150000,
    rating: 4.7,
    reviews: 142,
    badge: "Recomendado",
    scene: "mountain",
    variant: 3
  },
  {
    id: "brc-familiar",
    title: "Familiar Todo Incluido",
    destination: "Bariloche",
    country: "Argentina",
    hotel: "Resort Península",
    stars: 4,
    nights: 7,
    departure: "10 oct 2026",
    includes: ["Vuelo ida y vuelta", "All inclusive", "Traslados", "Actividades para chicos"],
    pricePerPerson: 1600000,
    rating: 4.6,
    reviews: 203,
    badge: "Todo incluido",
    scene: "mountain",
    variant: 4
  },

  // ── Cancún ───────────────────────────────────────────────────
  {
    id: "cun-caribe",
    title: "Caribe Clásico",
    destination: "Cancún",
    country: "México",
    hotel: "Hotel Playa Azul",
    stars: 4,
    nights: 7,
    departure: "5 sep 2026",
    includes: ["Vuelo ida y vuelta", "All inclusive", "Traslados"],
    pricePerPerson: 2850000,
    rating: 4.6,
    reviews: 421,
    badge: "Más vendido",
    scene: "beach",
    variant: 0
  },
  {
    id: "cun-riviera",
    title: "Riviera Maya Deluxe",
    destination: "Cancún",
    country: "México",
    hotel: "Maya Palace Resort",
    stars: 5,
    nights: 7,
    departure: "26 sep 2026",
    includes: ["Vuelo ida y vuelta", "All inclusive", "Traslados", "Acceso a parques"],
    pricePerPerson: 3900000,
    rating: 4.8,
    reviews: 356,
    badge: "Premium",
    scene: "beach",
    variant: 1
  },
  {
    id: "cun-luna-de-miel",
    title: "Luna de Miel Caribe",
    destination: "Cancún",
    country: "México",
    hotel: "Secreto Azul · solo adultos",
    stars: 5,
    nights: 8,
    departure: "14 nov 2026",
    includes: ["Vuelo ida y vuelta", "All inclusive", "Cena en la playa", "Suite vista al mar"],
    pricePerPerson: 4400000,
    rating: 4.9,
    reviews: 178,
    badge: "Solo adultos",
    scene: "beach",
    variant: 2
  },
  {
    id: "cun-expres",
    title: "Cancún Exprés",
    destination: "Cancún",
    country: "México",
    hotel: "Hotel Centro Coral",
    stars: 3,
    nights: 5,
    departure: "19 ago 2026",
    includes: ["Vuelo ida y vuelta", "Desayuno", "Traslados"],
    pricePerPerson: 2300000,
    rating: 4.3,
    reviews: 264,
    badge: "Oferta",
    scene: "beach",
    variant: 3
  },
  {
    id: "cun-aventura-maya",
    title: "Aventura Maya",
    destination: "Cancún",
    country: "México",
    hotel: "Hotel Selva Tulum",
    stars: 4,
    nights: 6,
    departure: "17 oct 2026",
    includes: ["Vuelo ida y vuelta", "Chichén Itzá", "Cenotes", "Desayuno"],
    pricePerPerson: 3100000,
    rating: 4.7,
    reviews: 289,
    badge: "Recomendado",
    scene: "beach",
    variant: 4
  },

  // ── París ────────────────────────────────────────────────────
  {
    id: "par-clasico",
    title: "París Clásico",
    destination: "París",
    country: "Francia",
    hotel: "Hôtel Saint-Germain",
    stars: 3,
    nights: 5,
    departure: "9 sep 2026",
    includes: ["Vuelo ida y vuelta", "Desayuno", "City tour"],
    pricePerPerson: 3400000,
    rating: 4.5,
    reviews: 388,
    badge: "Más vendido",
    scene: "city",
    variant: 0
  },
  {
    id: "par-romantico",
    title: "París Romántico",
    destination: "París",
    country: "Francia",
    hotel: "Hôtel Le Marais",
    stars: 4,
    nights: 6,
    departure: "2 oct 2026",
    includes: ["Vuelo ida y vuelta", "Crucero por el Sena", "Entrada al Louvre", "Desayuno"],
    pricePerPerson: 4200000,
    rating: 4.8,
    reviews: 246,
    badge: "Recomendado",
    scene: "city",
    variant: 1
  },
  {
    id: "par-deluxe",
    title: "París Deluxe",
    destination: "París",
    country: "Francia",
    hotel: "Grand Hôtel Champs-Élysées",
    stars: 5,
    nights: 7,
    departure: "7 nov 2026",
    includes: ["Vuelo ida y vuelta", "Traslados privados", "Desayuno", "Cena con vista"],
    pricePerPerson: 5900000,
    rating: 4.9,
    reviews: 131,
    badge: "Premium",
    scene: "city",
    variant: 2
  },
  {
    id: "par-versalles",
    title: "París + Versalles",
    destination: "París",
    country: "Francia",
    hotel: "Hôtel Rive Gauche",
    stars: 4,
    nights: 5,
    departure: "20 sep 2026",
    includes: ["Vuelo ida y vuelta", "Excursión a Versalles", "Desayuno"],
    pricePerPerson: 3800000,
    rating: 4.6,
    reviews: 197,
    badge: "Cupos limitados",
    scene: "city",
    variant: 3
  },
  {
    id: "par-expres",
    title: "París Exprés",
    destination: "París",
    country: "Francia",
    hotel: "Hôtel Gare du Nord",
    stars: 3,
    nights: 3,
    departure: "28 ago 2026",
    includes: ["Vuelo ida y vuelta", "Desayuno"],
    pricePerPerson: 2950000,
    rating: 4.3,
    reviews: 224,
    badge: "Oferta",
    scene: "city",
    variant: 4
  }
];

export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function findDestination(query: string): DestinationInfo | null {
  const q = normalizeText(query);
  if (!q) return null;

  for (const destination of DESTINATIONS) {
    const candidates = [destination.name, destination.country, ...destination.aliases].map(
      normalizeText
    );
    const match = candidates.some(
      (candidate) =>
        candidate === q ||
        (q.length >= 3 && candidate.includes(q)) ||
        q.includes(candidate)
    );
    if (match) return destination;
  }

  return null;
}

export function searchPackages(query: string): SearchData {
  const destination = findDestination(query);
  const packages = destination
    ? PACKAGES.filter((pkg) => pkg.destination === destination.name)
    : [];

  return {
    agency: AGENCY_NAME,
    currency: CURRENCY,
    demoMode: true,
    query,
    destination: destination
      ? {
          name: destination.name,
          country: destination.country,
          tagline: destination.tagline
        }
      : null,
    packages,
    availableDestinations: DESTINATIONS.map((item) => item.name)
  };
}

export function computeTotals(
  pkg: TravelPackage,
  travelers: number
): { subtotal: number; taxes: number; total: number } {
  const subtotal = pkg.pricePerPerson * travelers;
  const taxes = Math.round(subtotal * TAX_RATE);
  return { subtotal, taxes, total: subtotal + taxes };
}

export function buildPayment(
  packageId: string,
  travelers: number,
  orderId: string
): PaymentData | null {
  const pkg = PACKAGES.find((item) => item.id === packageId);
  if (!pkg) return null;

  const { subtotal, taxes, total } = computeTotals(pkg, travelers);

  return {
    orderId,
    packageId: pkg.id,
    packageTitle: pkg.title,
    destination: `${pkg.destination}, ${pkg.country}`,
    hotel: pkg.hotel,
    nights: pkg.nights,
    departure: pkg.departure,
    travelers,
    currency: CURRENCY,
    pricePerPerson: pkg.pricePerPerson,
    subtotal,
    taxes,
    total,
    status: "pago_realizado",
    message:
      "¡Pago realizado! Tu reserva de demostración quedó confirmada. No se procesó dinero real."
  };
}
