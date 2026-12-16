import type { Product } from "@/lib/inventory";

/**
 * ⚠️ DEMO DATA — NOT THE STORE'S REAL STOCK OR PRICES.
 *
 * Every product, price and quantity below is a sample so the catalog has
 * something to show. Replace this list with Kuya Jet's actual inventory
 * (see README → "Updating products"), then set IS_DEMO_DATA to false to
 * remove the demo notices from the site.
 */
export const IS_DEMO_DATA = true;

export const products: Product[] = [
  // Motorcycle tires
  { id: "MT-001", name: "Street tire 80/90-17 tubeless", brand: "IRC", category: "moto-tires", description: "Everyday rear tire for underbones and small sport bikes. Good grip on wet concrete.", price: 1450, quantity: 12, featured: true },
  { id: "MT-002", name: "Scooter tire 90/80-14", brand: "Michelin", category: "moto-tires", description: "Rear tire for Click, Beat and Mio-size scooters. Long tread life.", price: 1980, quantity: 6 },
  { id: "MT-003", name: "Scooter tire 110/70-12", brand: "Pirelli", category: "moto-tires", description: "Wide scooter tire with a soft compound for city riding.", price: 2350, quantity: 2 },
  { id: "MT-004", name: "Dual-sport tire 2.75-18", brand: "Dunlop", category: "moto-tires", description: "Block tread for gravel and farm roads. Tube type.", price: 1620, quantity: 0 },
  { id: "MT-005", name: "Sport tire 140/70-17", brand: "Corsa", category: "moto-tires", description: "Rear tire for 150–200cc sport bikes. Rounded profile for leaning into corners.", price: 2890, quantity: 4, featured: true },

  // Car tires
  { id: "CT-001", name: "Passenger tire 185/65 R15", brand: "Bridgestone", category: "car-tires", description: "Quiet, fuel-saving tire for sedans and hatchbacks.", price: 4250, quantity: 8, featured: true },
  { id: "CT-002", name: "Passenger tire 175/70 R13", brand: "GT Radial", category: "car-tires", description: "Budget tire for small cars and older models.", price: 2690, quantity: 3 },
  { id: "CT-003", name: "Light truck tire 195 R15C", brand: "Yokohama", category: "car-tires", description: "Load-rated tire for vans and pickups that carry cargo.", price: 5480, quantity: 0 },

  // Motorcycle parts
  { id: "MP-001", name: "Drive chain 428H × 120 links", brand: "DID", category: "moto-parts", description: "Heavy-duty chain for 110–155cc bikes. Comes with a clip master link.", price: 890, quantity: 10 },
  { id: "MP-002", name: "Sprocket set 14T / 42T", brand: "Osaki", category: "moto-parts", description: "Front and rear sprocket pair. Check your bike's size before buying.", price: 750, quantity: 5 },
  { id: "MP-003", name: "Front brake pads", brand: "Brembo", category: "moto-parts", description: "Sintered pads for disc brakes on most scooters.", price: 680, quantity: 1, featured: true },
  { id: "MP-004", name: "Spark plug CPR8EA-9", brand: "NGK", category: "moto-parts", description: "Standard plug for many 125–155cc four-stroke engines.", price: 220, quantity: 24 },
  { id: "MP-005", name: "Air filter element", brand: "Honda Genuine", category: "moto-parts", description: "Replacement filter for Click 125 / 150. Swap every 12,000 km.", price: 410, quantity: 0 },

  // Accessories
  { id: "AC-001", name: "Full-face helmet, DOT/ICC", brand: "Spyder", category: "accessories", description: "Full-face helmet with clear visor. Sizes M–XL. Ask to try one on in store.", price: 3450, quantity: 5, featured: true },
  { id: "AC-002", name: "Bar-end mirrors, pair", brand: "Rizoma style", category: "accessories", description: "Round aluminium mirrors that mount on the handlebar ends.", price: 950, quantity: 3 },
  { id: "AC-003", name: "LED auxiliary lights, pair", brand: "Mini Driving Light", category: "accessories", description: "Bright white fog lights with switch and wiring.", price: 1250, quantity: 7 },
  { id: "AC-004", name: "Riding gloves, full finger", brand: "Taichi", category: "accessories", description: "Breathable gloves with knuckle guard. Sizes S–XL.", price: 780, quantity: 0, available: false },

  // Tire care
  { id: "TC-001", name: "Tire sealant 450 ml", brand: "Slime", category: "tire-care", description: "Pour-in sealant that seals small punctures as you ride. Works on tube and tubeless.", price: 520, quantity: 15, featured: true },
  { id: "TC-002", name: "Inner tube 2.50/2.75-17", brand: "IRC", category: "tire-care", description: "Butyl inner tube for 17-inch spoke wheels.", price: 260, quantity: 2 },
  { id: "TC-003", name: "Tubeless repair kit", brand: "Stop & Go", category: "tire-care", description: "Plugs, reamer and insert tool for roadside repairs.", price: 390, quantity: 9 },
];
