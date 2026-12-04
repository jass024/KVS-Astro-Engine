// Offline city list: name, latitude (north +), longitude (east +), standard UTC offset in minutes.
// First a hand-checked list (Indian entries matched to AstroSage's atlas, plus world cities), then
// every Indian district headquarters and town of 5,000+ people from GeoNames (citiesIndia.ts,
// CC BY 4.0), which never repeats a hand-checked place.
// Spec: CLAUDE.md section 4.1. The offset is the STANDARD time of the place; daylight saving
// and historical offsets are never guessed, so the user can still change the offset by hand.

import { INDIA_ALIASES, INDIA_PLACES, INDIA_STATES } from "./citiesIndia";

export interface City {
  name: string;
  /** State (India) or country, for display, e.g. "Rajasthan". */
  region: string;
  lat: number;
  lon: number;
  offsetMinutes: number;
}

const IST = 330;

const STATE: Record<string, string> = {
  "New Delhi": "Delhi", Mumbai: "Maharashtra", Kolkata: "West Bengal", Chennai: "Tamil Nadu",
  Bengaluru: "Karnataka", Hyderabad: "Telangana", Ahmedabad: "Gujarat", Pune: "Maharashtra",
  Jaipur: "Rajasthan", Bikaner: "Rajasthan", Jodhpur: "Rajasthan", Udaipur: "Rajasthan", Ajmer: "Rajasthan",
  Kota: "Rajasthan", "Sri Ganganagar": "Rajasthan", Jaisalmer: "Rajasthan", Alwar: "Rajasthan",
  Sikar: "Rajasthan", Bhilwara: "Rajasthan",
  Lucknow: "Uttar Pradesh", Kanpur: "Uttar Pradesh", Varanasi: "Uttar Pradesh", Prayagraj: "Uttar Pradesh",
  Agra: "Uttar Pradesh", Mathura: "Uttar Pradesh", Meerut: "Uttar Pradesh", Gorakhpur: "Uttar Pradesh",
  Noida: "Uttar Pradesh", Ghaziabad: "Uttar Pradesh",
  Gurugram: "Haryana", Faridabad: "Haryana", Hisar: "Haryana", Rohtak: "Haryana", Chandigarh: "Chandigarh",
  Amritsar: "Punjab", Ludhiana: "Punjab", Jalandhar: "Punjab", Patiala: "Punjab",
  Dehradun: "Uttarakhand", Haridwar: "Uttarakhand", Shimla: "Himachal Pradesh",
  Jammu: "Jammu and Kashmir", Srinagar: "Jammu and Kashmir",
  Bhopal: "Madhya Pradesh", Indore: "Madhya Pradesh", Ujjain: "Madhya Pradesh", Gwalior: "Madhya Pradesh",
  Jabalpur: "Madhya Pradesh", Raipur: "Chhattisgarh", Nagpur: "Maharashtra", Nashik: "Maharashtra",
  Surat: "Gujarat", Vadodara: "Gujarat", Rajkot: "Gujarat", "Panaji (Goa)": "Goa",
  Patna: "Bihar", Ranchi: "Jharkhand", Bhubaneswar: "Odisha", Guwahati: "Assam", Siliguri: "West Bengal",
  Visakhapatnam: "Andhra Pradesh", Vijayawada: "Andhra Pradesh",
  Coimbatore: "Tamil Nadu", Madurai: "Tamil Nadu", Tiruchirappalli: "Tamil Nadu",
  Kochi: "Kerala", Thiruvananthapuram: "Kerala", Kozhikode: "Kerala", Mysuru: "Karnataka", Mangaluru: "Karnataka",
};

const COUNTRY: Record<string, string> = {
  Kathmandu: "Nepal", Colombo: "Sri Lanka", Dhaka: "Bangladesh", Karachi: "Pakistan", Lahore: "Pakistan",
  Dubai: "United Arab Emirates", Muscat: "Oman", Doha: "Qatar", Riyadh: "Saudi Arabia", "Kuwait City": "Kuwait",
  Singapore: "Singapore", "Kuala Lumpur": "Malaysia", Bangkok: "Thailand", "Hong Kong": "China", Tokyo: "Japan",
  Sydney: "Australia", Melbourne: "Australia", Auckland: "New Zealand", "Port Louis (Mauritius)": "Mauritius",
  Nairobi: "Kenya", Johannesburg: "South Africa", Moscow: "Russia", Berlin: "Germany", Paris: "France",
  London: "United Kingdom", "New York": "USA", Toronto: "Canada", Chicago: "USA", Houston: "USA",
  "Los Angeles": "USA", "San Francisco": "USA", Vancouver: "Canada",
};

const india = (name: string, lat: number, lon: number): City => ({
  name, region: STATE[name] ?? "India", lat, lon, offsetMinutes: IST,
});
const world = (name: string, lat: number, lon: number, offsetHours: number): City => ({
  name, region: COUNTRY[name] ?? "", lat, lon, offsetMinutes: Math.round(offsetHours * 60),
});

export const CITIES: readonly City[] = [
  india("New Delhi", 28.6139, 77.209),
  india("Mumbai", 19.076, 72.8777),
  india("Kolkata", 22.5726, 88.3639),
  india("Chennai", 13.0827, 80.2707),
  india("Bengaluru", 12.9716, 77.5946),
  india("Hyderabad", 17.385, 78.4867),
  india("Ahmedabad", 23.0225, 72.5714),
  india("Pune", 18.5204, 73.8567),
  // Rajasthan
  india("Jaipur", 26.9124, 75.7873),
  // Matched to AstroSage (about 28N01, 73E22.5), at the owner's request; the city centre is 28.0229, 73.3119.
  india("Bikaner", 28.0167, 73.375),
  india("Jodhpur", 26.2389, 73.0243),
  india("Udaipur", 24.5854, 73.7125),
  india("Ajmer", 26.4499, 74.6399),
  india("Kota", 25.2138, 75.8648),
  india("Sri Ganganagar", 29.9038, 73.8772),
  india("Jaisalmer", 26.9157, 70.9083),
  india("Alwar", 27.553, 76.6346),
  india("Sikar", 27.6094, 75.1399),
  india("Bhilwara", 25.3407, 74.6313),
  // North
  india("Lucknow", 26.8467, 80.9462),
  india("Kanpur", 26.4499, 80.3319),
  india("Varanasi", 25.3176, 82.9739),
  india("Prayagraj", 25.4358, 81.8463),
  india("Agra", 27.1767, 78.0081),
  india("Mathura", 27.4924, 77.6737),
  india("Meerut", 28.9845, 77.7064),
  india("Gorakhpur", 26.7606, 83.3732),
  india("Gurugram", 28.4595, 77.0266),
  india("Noida", 28.5355, 77.391),
  india("Faridabad", 28.4089, 77.3178),
  india("Ghaziabad", 28.6692, 77.4538),
  india("Hisar", 29.1492, 75.7217),
  india("Rohtak", 28.8955, 76.6066),
  india("Chandigarh", 30.7333, 76.7794),
  india("Amritsar", 31.634, 74.8723),
  india("Ludhiana", 30.901, 75.8573),
  india("Jalandhar", 31.326, 75.5762),
  india("Patiala", 30.3398, 76.3869),
  india("Dehradun", 30.3165, 78.0322),
  india("Haridwar", 29.9457, 78.1642),
  india("Shimla", 31.1048, 77.1734),
  india("Jammu", 32.7266, 74.857),
  india("Srinagar", 34.0837, 74.7973),
  // Centre and west
  india("Bhopal", 23.2599, 77.4126),
  india("Indore", 22.7196, 75.8577),
  india("Ujjain", 23.1765, 75.7885),
  india("Gwalior", 26.2183, 78.1828),
  india("Jabalpur", 23.1815, 79.9864),
  india("Raipur", 21.2514, 81.6296),
  india("Nagpur", 21.1458, 79.0882),
  india("Nashik", 19.9975, 73.7898),
  india("Surat", 21.1702, 72.8311),
  india("Vadodara", 22.3072, 73.1812),
  india("Rajkot", 22.3039, 70.8022),
  india("Panaji (Goa)", 15.4909, 73.8278),
  // East
  india("Patna", 25.5941, 85.1376),
  india("Ranchi", 23.3441, 85.3096),
  india("Bhubaneswar", 20.2961, 85.8245),
  india("Guwahati", 26.1445, 91.7362),
  india("Siliguri", 26.7271, 88.3953),
  // South
  india("Visakhapatnam", 17.6868, 83.2185),
  india("Vijayawada", 16.5062, 80.648),
  india("Coimbatore", 11.0168, 76.9558),
  india("Madurai", 9.9252, 78.1198),
  india("Tiruchirappalli", 10.7905, 78.7047),
  india("Kochi", 9.9312, 76.2673),
  india("Thiruvananthapuram", 8.5241, 76.9366),
  india("Kozhikode", 11.2588, 75.7804),
  india("Mysuru", 12.2958, 76.6394),
  india("Mangaluru", 12.9141, 74.856),
  // Neighbours and the world (standard time; check daylight saving yourself)
  world("Kathmandu", 27.7172, 85.324, 5.75),
  world("Colombo", 6.9271, 79.8612, 5.5),
  world("Dhaka", 23.8103, 90.4125, 6),
  world("Karachi", 24.8607, 67.0011, 5),
  world("Lahore", 31.5204, 74.3587, 5),
  world("Dubai", 25.2048, 55.2708, 4),
  world("Muscat", 23.588, 58.3829, 4),
  world("Doha", 25.2854, 51.531, 3),
  world("Riyadh", 24.7136, 46.6753, 3),
  world("Kuwait City", 29.3759, 47.9774, 3),
  world("Singapore", 1.3521, 103.8198, 8),
  world("Kuala Lumpur", 3.139, 101.6869, 8),
  world("Bangkok", 13.7563, 100.5018, 7),
  world("Hong Kong", 22.3193, 114.1694, 8),
  world("Tokyo", 35.6762, 139.6503, 9),
  world("Sydney", -33.8688, 151.2093, 10),
  world("Melbourne", -37.8136, 144.9631, 10),
  world("Auckland", -36.8485, 174.7633, 12),
  world("Port Louis (Mauritius)", -20.1609, 57.5012, 4),
  world("Nairobi", -1.2921, 36.8219, 3),
  world("Johannesburg", -26.2041, 28.0473, 2),
  world("Moscow", 55.7558, 37.6173, 3),
  world("Berlin", 52.52, 13.405, 1),
  world("Paris", 48.8566, 2.3522, 1),
  world("London", 51.5074, -0.1278, 0),
  world("New York", 40.7128, -74.006, -5),
  world("Toronto", 43.6532, -79.3832, -5),
  world("Chicago", 41.8781, -87.6298, -6),
  world("Houston", 29.7604, -95.3698, -6),
  world("Los Angeles", 34.0522, -118.2437, -8),
  world("San Francisco", 37.7749, -122.4194, -8),
  world("Vancouver", 49.2827, -123.1207, -8),
  // Every Indian district headquarters and town of 5,000+ people (GeoNames, CC BY 4.0).
  ...INDIA_PLACES.split("\n").map((line): City => {
    const [name, state, lat, lon] = line.split("|");
    return { name, region: INDIA_STATES[Number(state)], lat: Number(lat), lon: Number(lon), offsetMinutes: IST };
  }),
];

/** Case, extra spaces and accents ignored: "Chümoukedima" finds "Chumoukedima", "Mahe" finds "Mahé". */
const norm = (s: string) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
const BY_NAME = new Map<string, City>();
for (const c of CITIES) if (!BY_NAME.has(norm(c.name))) BY_NAME.set(norm(c.name), c);

/** Well-known former or English names of large cities (the city keeps its current name). */
const FAMOUS_ALIASES: ReadonlyArray<readonly [string, string]> = [
  ["Bombay", "Mumbai"], ["Calcutta", "Kolkata"], ["Madras", "Chennai"], ["Gurgaon", "Gurugram"],
  ["Allahabad", "Prayagraj"], ["Poona", "Pune"], ["Baroda", "Vadodara"], ["Benares", "Varanasi"], ["Banaras", "Varanasi"],
  ["Trivandrum", "Thiruvananthapuram"], ["Cochin", "Kochi"], ["Calicut", "Kozhikode"], ["Gauhati", "Guwahati"],
  ["Simla", "Shimla"], ["Vizag", "Visakhapatnam"], ["Trichy", "Tiruchirappalli"], ["Panaji", "Panaji (Goa)"],
];

/** Other names that lead to a city: GeoNames and district-list spellings, and the famous ones above. */
export const CITY_ALIASES: ReadonlyArray<readonly [string, City]> = (() => {
  const out: Array<readonly [string, City]> = [];
  const add = (alias: string, target: string) => {
    const c = BY_NAME.get(norm(target));
    if (c && !BY_NAME.has(norm(alias))) out.push([alias, c]);
  };
  for (const line of INDIA_ALIASES.split("\n")) {
    const [alias, target] = line.split("|");
    if (alias && target) add(alias, target);
  }
  for (const [alias, target] of FAMOUS_ALIASES) add(alias, target);
  for (const [alias, c] of out) BY_NAME.set(norm(alias), c);
  return out;
})();

/** Every name the place box accepts: city names first, then aliases. */
export const PLACE_NAMES: readonly string[] = [...CITIES.map((c) => c.name), ...CITY_ALIASES.map(([a]) => a)];

/**
 * Find a city by name (case, extra spaces and accents ignored). "Bikaner, Rajasthan" also finds "Bikaner"
 * when the state or country matches; names shared by several places carry their state in the list.
 */
export function findCity(name: string): City | null {
  const wanted = norm(name);
  if (!wanted) return null;
  const exact = BY_NAME.get(wanted);
  if (exact) return exact;
  const m = /^(.+?),\s*(.+)$/.exec(wanted);
  if (m) {
    const c = BY_NAME.get(m[1]);
    if (c && norm(c.region) === m[2]) return c;
  }
  return null;
}

/** "Bikaner, Rajasthan"; a name that already carries its state is not repeated. */
export function cityLabel(c: City): string {
  return !c.region || c.name.toLowerCase().includes(c.region.toLowerCase()) ? c.name : `${c.name}, ${c.region}`;
}

/** "28.0229° N, 73.3119° E" */
export function formatCoordinates(lat: number, lon: number): string {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? "N" : "S"}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? "E" : "W"}`;
}
