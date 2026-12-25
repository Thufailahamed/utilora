// Short buying notes for each category page. General engineering facts only.
export const CATEGORY_NOTES: Record<
  string,
  { intro: string; checks: [string, string][] }
> = {
  smartphones: {
    intro:
      "Screens, chipsets, cameras and batteries, from phones that people still use to this year's releases.",
    checks: [
      [
        "Battery against screen",
        "A 5,000 mAh battery lasts longer in a 6.1 inch phone than in a 6.9 inch one, because the screen draws most of the power.",
      ],
      [
        "Network bands",
        "One model name can hide several regional versions. Match the exact model number with the bands your operator uses.",
      ],
      [
        "Storage you cannot add",
        "Most phones have no card slot. Buy the storage you will need in three years.",
      ],
      [
        "Megapixels",
        "Sensor size, lens and processing decide picture quality. A higher count alone does not.",
      ],
    ],
  },
  tablets: {
    intro: "Tablets with their screens, memory and batteries side by side.",
    checks: [
      [
        "Pixel density",
        "Above about 260 pixels per inch, text looks sharp at reading distance.",
      ],
      [
        "Mobile network",
        "Wi-Fi and cellular versions are separate models. Check which one a shop sells.",
      ],
    ],
  },
  smartwatches: {
    intro:
      "A small, honest list. Few open sources publish smartwatch specifications, so only confirmed models are here.",
    checks: [
      [
        "Phone support",
        "Many watches work with one phone platform only. Check this before anything else.",
      ],
    ],
  },
  laptops: {
    intro:
      "Exact configurations that a test laboratory measured, with battery capacity and idle power that shop pages rarely show.",
    checks: [
      [
        "Idle power",
        "A laptop idles most of the day. Battery capacity divided by idle power tells you more than a claimed number of hours.",
      ],
      [
        "Memory",
        "Many thin laptops have memory soldered to the board. If you cannot add more later, choose 16 GB or more now.",
      ],
      [
        "Weight of the charger",
        "A 200 W laptop needs a large charger. Add it to the weight you will carry.",
      ],
      [
        "Exact model",
        "One product name can cover many configurations. Compare the model number with the shop listing.",
      ],
    ],
  },
  desktops: {
    intro:
      "Towers, mini PCs and all-in-ones, with measured idle power and yearly energy use.",
    checks: [
      [
        "Idle power",
        "A desktop that stays on all day can cost more in electricity than the price difference between two models.",
      ],
      [
        "Room to upgrade",
        "Mini PCs often accept only memory and storage. A tower takes a graphics card too.",
      ],
    ],
  },
  servers: {
    intro:
      "Rack and tower servers with processors, memory slots and measured power at idle and load.",
    checks: [
      [
        "Idle and full load",
        "Most servers run far below their limit, so idle power decides the yearly bill.",
      ],
      [
        "Depth",
        "Check the depth of your rack before you order. Many servers are deeper than network cabinets.",
      ],
    ],
  },
  cpus: {
    intro:
      "Cores, clocks and cache, plus measured Blender rendering results where enough people ran the test.",
    checks: [
      [
        "Socket first",
        "The socket decides which motherboards fit. A new processor can also need a newer BIOS.",
      ],
      [
        "Cores or clock",
        "Rendering and compiling use every core. Most games depend on a few fast cores and a large cache.",
      ],
      [
        "Rated power",
        "The TDP is a design figure. Many processors draw more for short periods, so leave room in the cooler and power supply.",
      ],
      [
        "Graphics inside",
        "Without integrated graphics, the PC shows no picture until you add a graphics card.",
      ],
    ],
  },
  gpus: {
    intro:
      "Start with the chip, which decides the performance. Then choose a card for its size, cooler and connectors.",
    checks: [
      [
        "Video memory",
        "A game or model that does not fit in video memory slows down sharply. Memory cannot be added later.",
      ],
      [
        "Length and slots",
        "Large cards pass 330 mm and take three slots or more. Compare with the clearance of your case.",
      ],
      [
        "Power plugs",
        "Count the 8-pin or 12V-2x6 plugs on your power supply before you order.",
      ],
      [
        "Card or chip",
        "Cards with the same chip usually differ by a few percent in speed. Noise, size and price differ far more.",
      ],
    ],
  },
  motherboards: {
    intro:
      "Sockets, memory slots, M.2 slots and ports for every common board size.",
    checks: [
      [
        "Socket and memory type",
        "Both must match exactly. A DDR5 board does not accept DDR4 memory.",
      ],
      [
        "M.2 slots",
        "Some slots share lanes with SATA ports or the graphics card. The manual says which.",
      ],
      [
        "BIOS update without a processor",
        "This button saves you when a new processor needs a BIOS that is newer than the board in the box.",
      ],
    ],
  },
  ram: {
    intro: "Memory kits by type, speed, latency and height.",
    checks: [
      [
        "Buy one kit",
        "Two separate kits can refuse to run at their rated speed, even when they look identical.",
      ],
      [
        "Rated speed",
        "The advertised speed is an overclocking profile. Turn it on in the BIOS.",
      ],
      ["Height", "Tall heat spreaders can touch a large air cooler."],
    ],
  },
  storage: {
    intro: "SSDs and hard drives by capacity, form factor and interface.",
    checks: [
      [
        "Length",
        "Most M.2 slots take 80 mm drives. Laptops and handhelds may need 30 or 42 mm.",
      ],
      [
        "Interface",
        "A PCIe 5.0 drive works in a 4.0 slot at the speed of the slot.",
      ],
      [
        "Cache",
        "Drives without DRAM are fine for games and documents. Long, heavy writes show the difference.",
      ],
    ],
  },
  "power-supplies": {
    intro: "Capacity, efficiency rating, size and connectors.",
    checks: [
      [
        "Capacity",
        "Add the rated power of the parts, then leave about a third free for short peaks.",
      ],
      [
        "Cables",
        "Never mix modular cables between models. The plugs fit, but the wiring can differ and destroy parts.",
      ],
      [
        "Size",
        "Small cases need SFX units. Some ATX units are too long for compact towers.",
      ],
    ],
  },
  cases: {
    intro:
      "Clearances for graphics cards, coolers and radiators, plus supported board sizes.",
    checks: [
      [
        "Graphics card length",
        "A front radiator reduces the space for the card. Subtract about 55 mm.",
      ],
      ["Cooler height", "The glass panel must close over the cooler."],
      ["Airflow", "A mesh front lets fans work at a lower and quieter speed."],
    ],
  },
  "cpu-coolers": {
    intro:
      "Air and liquid coolers with height, radiator size and supported sockets.",
    checks: [
      [
        "Socket bracket",
        "Older coolers may need a separate bracket for a new socket.",
      ],
      [
        "Height",
        "Compare the height with the clearance of your case, and with the height of your memory.",
      ],
    ],
  },
  "case-fans": {
    intro: "Fans by size, airflow, pressure and noise.",
    checks: [
      [
        "Airflow or pressure",
        "High airflow suits an open front. High static pressure suits radiators and dust filters.",
      ],
      [
        "Connector",
        "A 4-pin PWM fan follows the temperature. A 3-pin fan needs voltage control.",
      ],
    ],
  },
  monitors: {
    intro: "Resolution, refresh rate, panel type and ports for desk monitors.",
    checks: [
      [
        "Pixel density",
        "At 27 inches, 1440p gives about 109 pixels per inch and 4K gives about 163. Higher is sharper, but needs scaling.",
      ],
      [
        "Panel type",
        "IPS keeps colours steady from the side, VA has deeper blacks, and OLED has both but can retain still images.",
      ],
      [
        "The cable",
        "High resolution at a high refresh rate can need DisplayPort 2.1 or HDMI 2.1. Check both ends.",
      ],
    ],
  },
  "commercial-displays": {
    intro: "Signs and meeting room displays with measured power use.",
    checks: [
      [
        "Hours of use",
        "Signage displays are rated for long daily use. A television usually is not.",
      ],
    ],
  },
  televisions: {
    intro: "Certified televisions with measured power and yearly energy use.",
    checks: [
      [
        "Size and distance",
        "For 4K, a distance of about 1.2 times the diagonal lets you see the detail.",
      ],
      [
        "Energy label settings",
        "Measured power uses the default picture mode. Brighter modes draw more.",
      ],
    ],
  },
  cameras: {
    intro: "Camera bodies by sensor size, mount and weight.",
    checks: [
      [
        "The mount",
        "You keep lenses longer than bodies. Look at the lens range before the body.",
      ],
      [
        "Sensor size",
        "A larger sensor collects more light at the same settings, but its lenses are larger too.",
      ],
    ],
  },
  lenses: {
    intro: "Lenses by mount, focal length and aperture.",
    checks: [
      [
        "Crop factor",
        "On an APS-C camera, a 50 mm lens shows about the same view as 75 mm on full frame.",
      ],
      ["Aperture", "A step from f/2.8 to f/2 doubles the light."],
    ],
  },
  headphones: {
    intro:
      "Headphones by style, connection and impedance. Sound quality is not scored, because no open measurements cover them.",
    checks: [
      [
        "Open or closed",
        "Open headphones sound wider but leak sound both ways. Closed ones suit shared rooms.",
      ],
      [
        "Impedance",
        "Above about 150 ohms, many phones and laptops are too quiet without an amplifier.",
      ],
    ],
  },
  keyboards: {
    intro: "Keyboards by layout, switch and connection.",
    checks: [
      [
        "Layout",
        "A 75% board keeps the arrow keys and saves space for the mouse.",
      ],
      ["Hot-swap sockets", "These let you change switches without soldering."],
    ],
  },
  mice: {
    intro: "Mice and trackballs by weight, sensor and connection.",
    checks: [
      [
        "Shape and weight",
        "Hand size and grip matter more than a very high DPI figure.",
      ],
      [
        "Polling rate",
        "1,000 Hz is enough for most people. Higher rates use more processor time and battery.",
      ],
    ],
  },
  printers: {
    intro: "Printers and copiers with technology, speed and energy use.",
    checks: [
      [
        "Cost per page",
        "The price of ink or toner decides the total cost. Divide the cartridge price by its page yield.",
      ],
      [
        "Laser or ink",
        "Laser suits text and long idle periods. Ink suits photos.",
      ],
    ],
  },
  scanners: {
    intro: "Document scanners with resolution, speed and measured power.",
    checks: [
      [
        "Feeder",
        "For stacks of paper, a sheet feeder that scans both sides saves the most time.",
      ],
    ],
  },
  "ups-systems": {
    intro: "Backup power units by capacity, type and measured efficiency.",
    checks: [
      [
        "VA and watts",
        "Both limits apply. The watt figure is usually lower and is reached first.",
      ],
      ["Runtime", "Check the time at your load, not at half load."],
    ],
  },
  "ev-chargers": {
    intro: "Home and public chargers by output, connector and standby power.",
    checks: [
      [
        "Circuit",
        "A 48 A charger needs a 60 A circuit in North America. Ask a licensed electrician.",
      ],
      [
        "Car limit",
        "The car's own charger sets the maximum on AC. A faster box does not change it.",
      ],
    ],
  },
};
