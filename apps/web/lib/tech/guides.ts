// Buying guides. The text is written by hand; the picks are chosen by fixed
// rules from the catalogue, and every page shows the rule it used.
import type { Filters } from "@utilora/tech-engine";

export type Guide = {
  slug: string;
  title: string;
  description: string;
  category: string;
  group:
    | "PC parts"
    | "Laptops and desktops"
    | "Displays"
    | "Phones"
    | "Photo and audio"
    | "Home and office";
  intro: string[];
  /** Rules for the picks. `sort` uses the same names as the category pages. */
  filters: Filters;
  sort: string;
  rule: string;
  columns: string[];
  points: [string, string][];
  faq: [string, string][];
  tools?: [string, string][];
  published: string;
};
const num = (key: string, min?: number, max?: number): Filters => ({
  numbers: {
    [key]: {
      ...(min !== undefined && { min }),
      ...(max !== undefined && { max }),
    },
  },
});
const DAY = "2026-12-25";

export const GUIDES: Guide[] = [
  {
    slug: "gpu-for-local-ai",
    title: "How to choose a graphics card for local AI",
    category: "gpus",
    group: "PC parts",
    published: DAY,
    description:
      "Video memory decides which models run on your own PC. See what 8, 12, 16, 24 and 32 GB allow.",
    intro: [
      "For language and image models, the amount of video memory comes before everything else. A model that fits runs at full speed. A model that does not fit spills into main memory and slows down by a factor of ten or more.",
      "At 4-bit quantisation, a language model needs a little over half a gigabyte for each billion parameters, plus room for the conversation. An 8 billion model fits an 8 GB card. A 14 billion model wants 12 GB, and a 32 billion model wants 24 GB.",
      "Speed comes second. Once a model fits, the rate at which it writes follows the memory bandwidth of the card, not the number of shader cores.",
    ],
    filters: { kind: "chip", ...num("vram", 12) },
    sort: "vram.down",
    rule: "Graphics chips with at least 12 GB, ordered by video memory.",
    columns: ["vram", "vramType", "bus", "tdp"],
    points: [
      [
        "Memory first",
        "Buy the most video memory you can afford, even if the chip is a generation older.",
      ],
      [
        "Software support",
        "NVIDIA cards work with nearly every tool. AMD and Intel cards work with a growing list, so check yours first.",
      ],
      [
        "Two cards",
        "Tools such as llama.cpp can split a model across two cards. The board, case and power supply must be ready for that.",
      ],
      [
        "Used workstation cards",
        "They offer a lot of memory, but some have no fan and need server airflow.",
      ],
    ],
    faq: [
      [
        "Can I use main memory instead?",
        "Yes. The model runs, but slowly: main memory in a normal PC is about ten times slower than video memory.",
      ],
      [
        "Does the PCIe version matter?",
        "Only while the model loads, or when part of it stays in main memory.",
      ],
    ],
    tools: [
      ["/tech/tools/llm-vram-calculator", "LLM memory calculator"],
      ["/tech/ai-hardware", "Check a model against your PC"],
    ],
  },
  {
    slug: "gpu-for-blender",
    title: "Best measured graphics chips for Blender",
    category: "gpus",
    group: "PC parts",
    published: DAY,
    description:
      "Ranked by the median of real Blender benchmark runs, with memory and power beside the result.",
    intro: [
      "This list needs no opinion. Blender publishes the results that owners submit, and we take the median for every chip with at least five runs of the same version.",
      "A scene must fit in video memory, or rendering slows down or fails. Product shots and simple animation work in 8 GB. Large scenes with many textures want 16 GB or more.",
    ],
    filters: { kind: "chip" },
    sort: "bench",
    rule: "Graphics chips with a measured Blender 4.5 result, fastest first.",
    columns: ["vram", "tdp", "shaders"],
    points: [
      [
        "OptiX and other backends",
        "NVIDIA cards use OptiX, which adds ray tracing hardware. That is a large part of their lead.",
      ],
      [
        "Work per watt",
        "Long renders cost electricity and heat a room. Divide the result by the rated power before you decide.",
      ],
      [
        "The processor still matters",
        "Simulation, modelling and compositing run on the processor.",
      ],
    ],
    faq: [
      [
        "Do these results predict game performance?",
        "No. Games depend on other parts of the chip.",
      ],
      [
        "Why is my card missing?",
        "Fewer than five people submitted a result for this version.",
      ],
    ],
    tools: [["/tech/benchmarks/gpu", "All graphics results"]],
  },
  {
    slug: "quiet-low-power-gpu",
    title: "Graphics cards for small and quiet PCs",
    category: "gpus",
    group: "PC parts",
    published: DAY,
    description:
      "Cards under 200 mm and 130 W that fit compact cases and modest power supplies.",
    intro: [
      "A small case sets three limits at once: length, width in slots and heat. A card that respects all three can stay quiet, because its cooler does not have to fight for air.",
      "Below about 75 W, a card can take all its power from the slot. That makes it a simple upgrade for an office PC with no spare power plug.",
    ],
    filters: {
      kind: "card",
      numbers: { length: { max: 200 }, tdp: { max: 130 } },
    },
    sort: "new",
    rule: "Graphics cards up to 200 mm long and 130 W, newest first.",
    columns: ["chip", "vram", "tdp", "length", "slots"],
    points: [
      [
        "Low-profile brackets",
        "Slim cases need a half-height card. Check that the short bracket is in the box.",
      ],
      [
        "Power plug",
        "Confirm whether the exact card needs a plug. Two cards with one chip can differ.",
      ],
      [
        "Fan stop",
        "Many cards stop their fans at low load, which makes desktop work silent.",
      ],
    ],
    faq: [
      [
        "Is a card without a fan a good idea?",
        "Only with steady air from a case fan. In a closed box it will throttle.",
      ],
    ],
    tools: [["/tech/pc-builder", "Check clearances in the builder"]],
  },
  {
    slug: "cpu-for-rendering",
    title: "Best measured processors for rendering",
    category: "cpus",
    group: "PC parts",
    published: DAY,
    description:
      "Processors ranked by median Blender results, with cores, socket and rated power.",
    intro: [
      "Rendering splits perfectly between cores, so it shows the full strength of a processor. That makes a rendering result a fair guide for compiling, video export and other work that uses every core.",
      "It is a poor guide for games and office work, which wait on a few fast cores.",
    ],
    filters: {},
    sort: "bench",
    rule: "Processors with a measured Blender 4.5 result, fastest first.",
    columns: ["cores", "threads", "boostClock", "socket", "tdp"],
    points: [
      [
        "Cooling",
        "A processor that runs hot for an hour needs a stronger cooler than one that is busy for seconds.",
      ],
      [
        "Memory",
        "Plan 2 GB or more for each thread when you compile large projects.",
      ],
      [
        "Workstation platforms",
        "Threadripper and Xeon boards cost far more than the processor suggests. Price the whole platform.",
      ],
    ],
    faq: [
      [
        "Should I render on the graphics card?",
        "Usually yes, if the scene fits in its memory. It is several times faster.",
      ],
    ],
    tools: [["/tech/benchmarks/cpu", "All processor results"]],
  },
  {
    slug: "cpu-for-am5",
    title: "Which AM5 processor should you buy?",
    category: "cpus",
    group: "PC parts",
    published: DAY,
    description:
      "Every AM5 processor in the catalogue with cores, cache, graphics and power limits.",
    intro: [
      "AM5 is AMD's current desktop socket, and AMD has said it will support the socket through 2027 and beyond. A board you buy now should take a later processor after a BIOS update.",
      "Three groups matter. Models with a large stacked cache suit games. Models with twelve or sixteen cores suit rendering and compiling. Models with stronger built-in graphics suit small PCs without a card.",
    ],
    filters: { options: { socket: ["AM5"] } },
    sort: "new",
    rule: "Processors for socket AM5, newest first.",
    columns: ["cores", "boostClock", "l3", "tdp", "hasIgpu"],
    points: [
      [
        "DDR5 only",
        "AM5 boards do not accept DDR4, so an old memory kit cannot move over.",
      ],
      [
        "Eco mode",
        "A lower power limit in the BIOS costs a few percent of speed and cuts heat sharply.",
      ],
      ["Cooler", "Coolers for AM4 with the standard bracket also fit AM5."],
    ],
    faq: [
      [
        "Do I need a new board for each generation?",
        "No, but update the BIOS before you swap the processor.",
      ],
    ],
    tools: [["/tech/motherboards?socket=AM5", "AM5 motherboards"]],
  },
  {
    slug: "ssd-for-everyday-pc",
    title: "Choosing an SSD: what makes a difference",
    category: "storage",
    group: "PC parts",
    published: DAY,
    description:
      "Size, slot and interface explained, with current 2 TB and larger NVMe drives.",
    intro: [
      "Moving from a hard drive to any SSD is a change you feel every minute. Moving from one NVMe drive to a faster one is hard to notice outside large file copies.",
      "Spend on capacity first. Drives slow down when they are almost full, and a second drive later costs more than a larger one now.",
    ],
    filters: {
      options: { type: ["SSD"] },
      flags: { nvme: true },
      numbers: { capacity: { min: 2000 } },
    },
    sort: "new",
    rule: "NVMe SSDs of 2 TB or more, newest first.",
    columns: ["capacity", "formFactor", "interface"],
    points: [
      [
        "PCIe 4.0 is enough",
        "PCIe 5.0 drives cost more and run hotter. They pay off when you move hundreds of gigabytes often.",
      ],
      [
        "Heat",
        "Use the heatsink on the motherboard. Remove any plastic film first.",
      ],
      [
        "Endurance",
        "The rated terabytes written last most people for decades.",
      ],
    ],
    faq: [
      [
        "Can I put an M.2 drive in any laptop?",
        "Check the length and whether the slot supports NVMe. Some small laptops take only 30 mm drives.",
      ],
    ],
    tools: [
      ["/tech/tools/ssd-endurance", "SSD endurance calculator"],
      ["/tech/tools/file-copy-time", "File copy time calculator"],
    ],
  },
  {
    slug: "hard-drives-for-nas",
    title: "Hard drives for a NAS or home server",
    category: "storage",
    group: "PC parts",
    published: DAY,
    description:
      "Large 3.5 inch drives, how many to buy and how much space survives in each RAID level.",
    intro: [
      "A home server keeps its disks spinning for years, close together, in a warm box. Drives sold for NAS use are built for vibration and long hours. Desktop drives can work, but may drop out of an array after a read error.",
      "Decide the number of drives before the size. Four 8 TB drives in RAID 5 give 24 TB and survive one failure. Two 24 TB drives in a mirror give the same space, use less power and rebuild more simply.",
    ],
    filters: {
      options: { type: ["HDD"], formFactor: ['3.5"'] },
      numbers: { capacity: { min: 8000 } },
    },
    sort: "capacity.down",
    rule: "3.5 inch hard drives of 8 TB or more, largest first.",
    columns: ["capacity", "rpm", "interface"],
    points: [
      [
        "RAID is not a backup",
        "Keep one copy outside the server, and preferably outside the house.",
      ],
      [
        "Recording method",
        "Avoid shingled (SMR) drives in RAID. Rebuilds can take days or fail.",
      ],
      ["Buy one spare", "The same model may be gone when you need it."],
    ],
    faq: [
      [
        "Is 7,200 rpm better than 5,400?",
        "It is faster and louder. For streaming and backup, the slower drive is enough.",
      ],
    ],
    tools: [
      ["/tech/tools/raid-capacity", "RAID capacity calculator"],
      ["/tech/tools/price-per-terabyte", "Price per terabyte calculator"],
    ],
  },
  {
    slug: "ddr5-memory-kits",
    title: "DDR5 memory: speed, latency and capacity",
    category: "ram",
    group: "PC parts",
    published: DAY,
    description:
      "What the numbers on a DDR5 kit mean, and two-module kits of 32 GB or more.",
    intro: [
      "A kit carries two important numbers. 6000 is the speed in million transfers per second. CL30 is the delay in cycles. Together they give the real delay: 30 cycles at that speed take 10 nanoseconds.",
      "Two modules beat four. With four modules, most platforms fall back to a much lower speed.",
    ],
    filters: {
      options: { ramType: ["DDR5"] },
      numbers: {
        capacity: { min: 32 },
        modules: { min: 2, max: 2 },
        speed: { min: 5600 },
      },
    },
    sort: "latency.up",
    rule: "DDR5 kits with two modules, 32 GB or more and at least 5,600 MT/s, shortest delay first.",
    columns: ["capacity", "speed", "cas", "latency", "height"],
    points: [
      [
        "The good middle",
        "6,000 MT/s with CL30 works well on current AMD and Intel desktops.",
      ],
      [
        "Turn the profile on",
        "Without XMP or EXPO, the kit runs at a standard speed near 4,800 to 5,600.",
      ],
      ["Height", "Tall heat spreaders collide with large air coolers."],
    ],
    faq: [
      [
        "Is 32 GB enough?",
        "For games and most work, yes. Choose 64 GB for large projects, virtual machines or local AI.",
      ],
    ],
    tools: [["/tech/tools/memory-latency", "RAM latency calculator"]],
  },
  {
    slug: "power-supply-guide",
    title: "How to choose a power supply",
    category: "power-supplies",
    group: "PC parts",
    published: DAY,
    description:
      "How many watts you need, what 80 Plus means and which plugs to count.",
    intro: [
      "The power supply is the one part that can damage all the others, so do not leave it for last. Start with the plugs your graphics card needs, then the capacity, then the size of the case.",
      "Add the rated power of the processor and graphics card, add about 75 W for the rest, and choose roughly a third more. That covers short peaks and keeps the fan slow.",
    ],
    filters: {
      options: {
        efficiency: ["80+ Gold", "80+ Platinum", "80+ Titanium"],
        modular: ["Full"],
        formFactor: ["ATX"],
      },
      numbers: { wattage: { min: 750, max: 1000 } },
    },
    sort: "relevance",
    rule: "Fully modular ATX units from 750 to 1,000 W with 80 Plus Gold or better, best documented first.",
    columns: ["wattage", "efficiency", "length", "pcie8", "hpwr"],
    points: [
      [
        "ATX 3.0 and later",
        "These units handle the short peaks of new graphics cards and carry the 16-pin plug.",
      ],
      ["Old cables", "Never reuse cables from another unit."],
      [
        "Efficiency in money",
        "From Bronze to Gold saves a few percent. It pays back only for PCs that work hard for many hours.",
      ],
    ],
    faq: [
      [
        "Does a larger unit use more electricity?",
        "No. It delivers what the parts ask for. Far below 20% load it becomes a little less efficient.",
      ],
    ],
    tools: [["/tech/tools/psu-calculator", "Power supply calculator"]],
  },
  {
    slug: "small-form-factor-cases",
    title: "Small PC cases that take a real graphics card",
    category: "cases",
    group: "PC parts",
    published: DAY,
    description:
      "Cases under 20 litres with room for cards of 300 mm or longer.",
    intro: [
      "Small cases have grown clever. Several hold a full-length card in less than 20 litres by placing it behind the motherboard on a riser cable.",
      "The price of the space is planning. Cooler height, card thickness and power supply size all depend on each other, so choose the case first and the parts second.",
    ],
    filters: { numbers: { volume: { max: 20 }, maxGpu: { min: 300 } } },
    sort: "volume.up",
    rule: "Cases up to 20 litres that accept cards of 300 mm or more, smallest first.",
    columns: ["volume", "maxGpu", "maxCooler", "boards"],
    points: [
      [
        "Riser cable",
        "Match its PCIe version with your card, or set the slot to an older version in the BIOS.",
      ],
      ["Cooler height", "Many sandwich cases stop at 47 to 70 mm."],
      ["Power supply", "Plan for SFX and short cables."],
    ],
    faq: [
      [
        "Do small PCs run hotter?",
        "Slightly. Good cases place vents directly beside the card and the cooler.",
      ],
    ],
    tools: [["/tech/pc-builder", "Plan it in the builder"]],
  },
  {
    slug: "am5-motherboards",
    title: "AM5 motherboards: which features are worth it",
    category: "motherboards",
    group: "PC parts",
    published: DAY,
    description:
      "Compare AM5 boards by M.2 slots, network speed, USB ports and BIOS update button.",
    intro: [
      "Boards with the same chipset run games at the same speed. You pay for slots, ports and the power stages around the socket.",
      "Write down what you will plug in: drives, USB devices, network and one or two cards. Then buy the cheapest board that has those connections and good reviews of its power stages.",
    ],
    filters: { options: { socket: ["AM5"] }, numbers: { m2Count: { min: 3 } } },
    sort: "new",
    rule: "AM5 boards with at least three M.2 slots, newest first.",
    columns: ["chipset", "formFactor", "m2Count", "lan", "flashback"],
    points: [
      [
        "B or X chipset",
        "B850 covers most builds. X870 guarantees USB4 and more lanes.",
      ],
      [
        "BIOS button",
        "It lets you update without a working processor. Worth a little extra.",
      ],
      [
        "Shared lanes",
        "Read the manual page about M.2 slots before you fill all of them.",
      ],
    ],
    faq: [
      [
        "Is built-in Wi-Fi worth it?",
        "Yes, if no cable reaches the desk. Adding a card later costs a slot and about the same money.",
      ],
    ],
  },
  {
    slug: "cpu-cooler-guide",
    title: "Air or liquid: choosing a CPU cooler",
    category: "cpu-coolers",
    group: "PC parts",
    published: DAY,
    description:
      "When a tower cooler is enough and when a radiator helps, with quiet models.",
    intro: [
      "A single-tower cooler handles processors up to about 125 W without noise. A twin tower handles 200 W. Above that, a 280 or 360 mm radiator keeps the fans slower.",
      "Liquid coolers have a pump that wears out and coolant that slowly evaporates. Expect to replace the whole unit after six or more years. An air cooler needs only a new fan.",
    ],
    filters: {
      options: { type: ["Air"] },
      numbers: { noiseMin: { max: 20 }, height: { min: 120 } },
    },
    sort: "relevance",
    rule: "Tower air coolers with a stated minimum noise of 20 dB or less, best documented first.",
    columns: ["height", "fanSize", "noiseMin", "rpmMax"],
    points: [
      [
        "Height",
        "Compare with the clearance of the case. 160 mm fits most mid towers.",
      ],
      ["Bracket", "Confirm that the box includes the bracket for your socket."],
      [
        "Noise figures",
        "Makers measure at different distances, so treat them as a rough guide.",
      ],
    ],
    faq: [
      [
        "How often should I replace thermal paste?",
        "Only when you remove the cooler, or after several years if temperatures rise.",
      ],
    ],
  },
  {
    slug: "laptops-for-developers",
    title: "Laptops for software developers",
    category: "laptops",
    group: "Laptops and desktops",
    published: DAY,
    description:
      "At least 32 GB of memory and 12 cores, ordered by battery size, from laboratory-tested configurations.",
    intro: [
      "Compilers, containers and a browser with fifty tabs share one resource: memory. 16 GB works today. 32 GB is what you will want for the years you keep the machine, and many thin laptops cannot be upgraded.",
      "After memory, look at cores, then the screen. A taller 16:10 or 3:2 screen shows more lines of code than a wide one of the same diagonal.",
    ],
    filters: {
      numbers: { ram: { min: 32 }, cores: { min: 12 }, screen: { max: 16.5 } },
    },
    sort: "batteryWh.down",
    rule: "Laptops with 32 GB or more, 12 cores or more and a screen up to 16 inches, largest battery first.",
    columns: ["processor", "cores", "ram", "screen", "batteryWh", "idle"],
    points: [
      [
        "Sustained speed",
        "A thin laptop slows down during long builds. Look for tests of several minutes, not seconds.",
      ],
      [
        "Keyboard and ports",
        "Try the keyboard in a shop. You will use it more than any other part.",
      ],
      [
        "System support",
        "For Linux, check that the maker or the community supports the exact model.",
      ],
    ],
    faq: [
      [
        "Do developers need a separate graphics card?",
        "Only for games, 3D or machine learning. It costs battery and weight.",
      ],
    ],
  },
  {
    slug: "laptops-for-battery-life",
    title: "Laptops with low idle power and large batteries",
    category: "laptops",
    group: "Laptops and desktops",
    published: DAY,
    description: "Measured idle power, not claimed hours, decides this list.",
    intro: [
      "Makers quote hours from tests that suit them. A laboratory measures something more useful: how much power a laptop draws while it waits for you, with the screen on.",
      "Divide the battery in watt-hours by that idle figure and you get the ceiling of what is possible. A 60 Wh battery at 4 W gives 15 hours. Real use is shorter, but the order of models stays similar.",
    ],
    filters: { numbers: { idle: { max: 4 }, batteryWh: { min: 50 } } },
    sort: "idle.up",
    rule: "Laptops that idle at 4 W or less with a battery of 50 Wh or more, lowest idle power first.",
    columns: ["idle", "batteryWh", "screen", "processor", "ram"],
    points: [
      [
        "Screen brightness",
        "Each step up costs power. A bright room halves the difference between models.",
      ],
      [
        "Battery age",
        "After 500 full cycles, expect about 80% of the capacity.",
      ],
      ["Charging limit", "Many laptops can stop at 80%, which slows ageing."],
    ],
    faq: [
      [
        "Can I take the battery on a plane?",
        "Up to 100 Wh is allowed in hand luggage on almost every airline.",
      ],
    ],
  },
  {
    slug: "laptops-for-students",
    title: "Laptops for university students",
    category: "laptops",
    group: "Laptops and desktops",
    published: DAY,
    description:
      "Portable laptops with 16 GB of memory and enough battery for a day of lectures.",
    intro: [
      "A student laptop travels every day and must survive several years. Size, battery and repair matter more than the fastest processor.",
      "Ask the department first. Engineering and architecture courses can require Windows software or a graphics card, and design courses may assume a Mac.",
    ],
    filters: {
      numbers: {
        screen: { max: 14.1 },
        ram: { min: 16 },
        batteryWh: { min: 50 },
      },
    },
    sort: "score",
    rule: "Laptops up to 14 inches with 16 GB or more and a battery of 50 Wh or more, highest score first.",
    columns: ["screen", "ram", "batteryWh", "idle", "processor"],
    points: [
      [
        "Warranty",
        "Accidental damage cover is worth more here than for a laptop that stays on a desk.",
      ],
      [
        "Refurbished business models",
        "They are easy to repair and often cheaper than new budget laptops.",
      ],
      [
        "Student prices",
        "Most makers and shops have them. Ask before you order.",
      ],
    ],
    faq: [
      [
        "Is 8 GB enough?",
        "It works for text and web today, but it leaves no room for the years ahead.",
      ],
    ],
  },
  {
    slug: "efficient-desktops",
    title: "Mini PCs and desktops that use little power",
    category: "desktops",
    group: "Laptops and desktops",
    published: DAY,
    description:
      "Desktops with measured idle power below 10 W, suitable as a home server or an always-on PC.",
    intro: [
      "A computer that runs all day is paid for twice, once in the shop and once on the electricity bill. At 0.30 per kilowatt-hour, every 10 W of idle power costs about 26 a year.",
      "Mini PCs with laptop processors idle at a few watts. That makes them better home servers than an old tower, even when the tower is free.",
    ],
    filters: { options: { type: ["Desktop"] }, numbers: { idle: { max: 10 } } },
    sort: "idle.up",
    rule: "Desktops with a measured idle power of 10 W or less, lowest first.",
    columns: ["idle", "annual", "processor", "cores", "ram"],
    points: [
      [
        "Drives",
        "A mini PC holds one or two SSDs. For many large disks, choose a NAS or a tower.",
      ],
      ["Network", "Look for 2.5 Gb/s if you move large files at home."],
      [
        "Fan",
        "Small fans are audible at night. Check reviews for noise at low load.",
      ],
    ],
    faq: [
      [
        "What does my own PC draw?",
        "A plug-in power meter costs little and gives the exact answer.",
      ],
    ],
    tools: [["/tech/tools/pc-running-cost", "PC running cost calculator"]],
  },
  {
    slug: "monitors-for-programming",
    title: "Monitors for programming and text",
    category: "monitors",
    group: "Displays",
    published: DAY,
    description:
      "Sharp screens from 27 inches with IPS panels and 140 pixels per inch or more.",
    intro: [
      "Sharp letters make long days easier. On a 27 inch screen, 4K gives about 163 pixels per inch, which looks close to print. 1440p gives about 109, which is fine without scaling but shows its pixels.",
      "A single 32 inch 4K screen or a 34 inch ultrawide avoids the bezel in the middle that two screens put in front of you.",
    ],
    filters: {
      options: { panel: ["IPS"] },
      numbers: { ppi: { min: 138 }, screen: { min: 26, max: 33 } },
    },
    sort: "new",
    rule: "IPS monitors from 26 to 33 inches with at least 138 pixels per inch, newest first.",
    columns: ["screen", "resolution", "ppi", "refresh", "brightness"],
    points: [
      [
        "USB-C with power",
        "One cable for picture, data and charging. Check that the wattage matches your laptop.",
      ],
      [
        "Stand",
        "Height adjustment is worth more than any picture feature. A VESA arm also solves it.",
      ],
      [
        "Matte coating",
        "It reduces reflections. A heavy one can make white look grainy.",
      ],
    ],
    faq: [
      [
        "Is a high refresh rate useful for text?",
        "120 Hz makes scrolling smoother. It is pleasant, not necessary.",
      ],
    ],
    tools: [
      ["/tech/tools/pixel-density", "Pixel density calculator"],
      ["/tech/tools/display-scaling", "Display scaling calculator"],
    ],
  },
  {
    slug: "monitors-for-gaming",
    title: "Fast gaming monitors at 1440p",
    category: "monitors",
    group: "Displays",
    published: DAY,
    description:
      "27 inch class monitors with 2560 × 1440 pixels and 165 Hz or more.",
    intro: [
      "1440p at 27 inches is the balance most players settle on. It is clearly sharper than 1080p and needs less than half the graphics power of 4K.",
      "Match the refresh rate with what your graphics card can deliver in the games you play. A 360 Hz screen fed with 90 frames shows 90 frames.",
    ],
    filters: {
      options: { resolution: ["2560 × 1440"] },
      numbers: { refresh: { min: 165 }, screen: { min: 26, max: 28 } },
    },
    sort: "refresh.down",
    rule: "Monitors of 26 to 28 inches with 2560 × 1440 pixels and at least 165 Hz, fastest first.",
    columns: ["refresh", "response", "panel", "sync", "brightness"],
    points: [
      [
        "Response time",
        "Advertised values are best cases. Independent tests show the real one.",
      ],
      [
        "Adaptive sync",
        "Nearly every new monitor supports it over DisplayPort.",
      ],
      [
        "OLED",
        "The clearest motion there is. Hide the taskbar and use a screen saver.",
      ],
    ],
    faq: [
      [
        "Do I need DisplayPort 2.1?",
        "Not at 1440p. DisplayPort 1.4 is enough for most rates, with compression for the highest.",
      ],
    ],
    tools: [
      ["/tech/tools/display-bandwidth", "Cable bandwidth calculator"],
      ["/tech/tools/frame-time", "Frame time calculator"],
    ],
  },
  {
    slug: "televisions-energy-use",
    title: "Televisions compared by yearly energy use",
    category: "televisions",
    group: "Displays",
    published: DAY,
    description:
      "Certified televisions with measured yearly energy, by size and panel.",
    intro: [
      "A large television can use as much energy as a refrigerator. Two sets of the same size can differ by a factor of two, and the difference is invisible in the shop.",
      "The figures here come from certification tests in the default picture mode, so they compare well with each other. Brighter modes use more.",
    ],
    filters: {},
    sort: "annual.up",
    rule: "Certified televisions, lowest yearly energy first.",
    columns: ["screen", "panel", "backlight", "annual", "power"],
    points: [
      ["Size drives use", "From 55 to 75 inches, energy use roughly doubles."],
      [
        "Automatic brightness",
        "Leave it on. It saves energy and is easier on the eyes at night.",
      ],
      [
        "Standby features",
        "Voice wake and quick start can keep a television half awake all day.",
      ],
    ],
    faq: [
      [
        "How far should I sit?",
        "For 4K, about 1.2 times the diagonal fills your view without visible pixels.",
      ],
    ],
    tools: [["/tech/tools/viewing-distance", "Viewing distance calculator"]],
  },
  {
    slug: "phones-with-replaceable-battery",
    title: "Phones with a battery you can replace",
    category: "smartphones",
    group: "Phones",
    published: DAY,
    description:
      "Smartphones whose battery comes out by hand, with screen, memory and 5G support.",
    intro: [
      "The battery is the first part of a phone that wears out. When you can change it in ten seconds, a phone lasts for years longer, and a spare one replaces the power bank.",
      "The choice is small and falls into two groups: rugged phones for work, and models built for repair. Most older entries on this list no longer get security updates, so sort by date.",
    ],
    filters: { flags: { removable: true }, year: { min: 2018 } },
    sort: "new",
    rule: "Smartphones since 2018 with a removable battery, newest first.",
    columns: ["battery", "screen", "ram", "fiveG", "os"],
    points: [
      [
        "Updates",
        "Ask how many years of security updates remain. A fresh battery does not help an unsafe system.",
      ],
      [
        "Spare batteries",
        "Buy one with the phone, from the maker. Old stock ages on the shelf.",
      ],
      [
        "Water",
        "Some models keep a water rating with a removable back. Check that the seal is in good condition.",
      ],
    ],
    faq: [
      [
        "Can other phone batteries be replaced?",
        "Yes, by a repair shop or with tools and patience. The back is usually glued.",
      ],
    ],
  },
  {
    slug: "compact-phones",
    title: "Compact phones under 6.2 inches",
    category: "smartphones",
    group: "Phones",
    published: DAY,
    description: "Small smartphones since 2020 that you can use with one hand.",
    intro: [
      "Few makers still build small phones. Width decides whether your thumb reaches across, and about 72 mm is the limit for many hands.",
      "Expect a smaller battery. The smaller screen uses less, but not enough to make up for it.",
    ],
    filters: { numbers: { screen: { max: 6.2 } }, year: { min: 2020 } },
    sort: "new",
    rule: "Smartphones since 2020 with a screen up to 6.2 inches, newest first.",
    columns: ["screen", "width", "weight", "battery", "chipset"],
    points: [
      [
        "Measure your current phone",
        "Compare its width and weight with the table. Your hand already knows them.",
      ],
      [
        "Folding phones",
        "They are small in the pocket and large in the hand, at a higher price and with a hinge.",
      ],
    ],
    faq: [
      [
        "Is a 6.1 inch phone small?",
        "It depends on the frame. Thin borders make a 6.1 inch phone as small as an older 5.5 inch one.",
      ],
    ],
    tools: [["/tech/tools/device-size-comparison", "Compare real sizes"]],
  },
  {
    slug: "portrait-lenses",
    title: "Lenses for portraits",
    category: "lenses",
    group: "Photo and audio",
    published: DAY,
    description:
      "Bright prime lenses from 75 to 135 mm, by mount and aperture.",
    intro: [
      "Portraits need distance more than anything else. From two metres, faces keep natural proportions, and a lens around 85 mm on full frame fills the picture from there.",
      "On an APS-C camera, 50 to 56 mm gives the same view. On Micro Four Thirds, 42 to 45 mm does.",
    ],
    filters: {
      options: { type: ["Prime"] },
      numbers: { focalMin: { min: 75, max: 135 }, fast: { max: 2 } },
    },
    sort: "relevance",
    rule: "Prime lenses from 75 to 135 mm with an aperture of f/2 or brighter.",
    columns: ["mount", "focal", "aperture", "stabilised"],
    points: [
      [
        "f/1.8 is plenty",
        "At f/1.2, one eye is sharp and the other is not. The brighter lens also weighs and costs far more.",
      ],
      [
        "Mount",
        "Choose from the list of your own camera. Adapters slow down focus.",
      ],
      [
        "Light",
        "A window and a white wall improve a portrait more than a new lens.",
      ],
    ],
    faq: [
      [
        "Is a zoom good enough?",
        "A 70 to 200 mm f/2.8 is a favourite of professionals. It is heavy, and it replaces several primes.",
      ],
    ],
    tools: [
      ["/tech/tools/depth-of-field", "Depth of field calculator"],
      ["/tech/tools/field-of-view", "Field of view calculator"],
    ],
  },
  {
    slug: "full-frame-cameras",
    title: "Full frame cameras and what they give you",
    category: "cameras",
    group: "Photo and audio",
    published: DAY,
    description:
      "Interchangeable-lens cameras with a full frame sensor, by mount and release date.",
    intro: [
      "A full frame sensor has a little more than twice the area of APS-C. In the same light and at the same settings, it records about one step more light in total. You see that in dark rooms and in the blur behind a subject.",
      "The body is the smaller part of the cost. Good full frame lenses are larger and dearer, so price the kit you will own in three years.",
    ],
    filters: {
      options: { sensor: ["Full frame"] },
      flags: { interchangeable: true },
    },
    sort: "new",
    rule: "Full frame cameras with interchangeable lenses, newest first.",
    columns: ["mount", "weight", "width"],
    points: [
      [
        "Pick the mount",
        "Look at the lenses you want and their prices before the body.",
      ],
      [
        "Used bodies",
        "A five-year-old full frame camera takes the same pictures as on its first day.",
      ],
      [
        "Weight",
        "Hold it with a lens attached. Many people leave heavy cameras at home.",
      ],
    ],
    faq: [
      [
        "Is APS-C worse?",
        "For travel, sport and wildlife it is often the better choice: smaller, cheaper and with more reach.",
      ],
    ],
    tools: [
      ["/tech/tools/sensor-size-comparison", "Compare sensor sizes"],
      ["/tech/tools/crop-factor", "Crop factor calculator"],
    ],
  },
  {
    slug: "duplex-laser-printers",
    title: "Laser printers that print both sides",
    category: "printers",
    group: "Home and office",
    published: DAY,
    description:
      "Certified laser and LED printers for standard paper with automatic two-sided printing.",
    intro: [
      "For letters, invoices and essays, a laser printer is the calmest choice. It does not dry out, it prints sharp text and it wakes up quickly.",
      "The price of the printer says little. Divide the price of a toner cartridge by its page yield and multiply by the pages you print in three years.",
    ],
    filters: {
      options: { technology: ["Laser or LED"], paper: ["Standard"] },
      flags: { duplex: true },
    },
    sort: "speed.down",
    rule: "Laser or LED printers for standard paper with automatic duplex, fastest first.",
    columns: ["type", "colour", "speed", "sleep"],
    points: [
      [
        "Black only",
        "If you rarely need colour, a black printer has one cartridge to buy instead of four.",
      ],
      [
        "Drivers",
        "Printers that support AirPrint or IPP Everywhere work without a driver.",
      ],
      ["Starter cartridges", "The toner in the box is often half full."],
    ],
    faq: [
      [
        "Should I turn it off at night?",
        "Sleep mode uses about a watt. A switch at the wall saves the rest.",
      ],
    ],
    tools: [["/tech/tools/printing-cost", "Printing cost calculator"]],
  },
  {
    slug: "ups-for-home",
    title: "Choosing a UPS for a PC, NAS or router",
    category: "ups-systems",
    group: "Home and office",
    published: DAY,
    description:
      "How large a UPS you need, and tower models with measured efficiency.",
    intro: [
      "A UPS buys time. For a router, that means an hour of internet during a power cut. For a PC or NAS, it means five minutes to save and shut down cleanly.",
      "Add up the watts you want to keep alive, and leave the printer and heater out. Then choose a unit whose watt rating is at least a quarter above the total.",
    ],
    filters: { flags: { rack: false } },
    sort: "relevance",
    rule: "UPS units that stand on the floor or a shelf, best documented first.",
    columns: ["watts", "va", "topology", "eff100"],
    points: [
      [
        "Pure sine wave",
        "Some PC power supplies switch off on the stepped wave of cheap units.",
      ],
      [
        "USB connection",
        "It lets the UPS tell the computer to shut down on its own.",
      ],
      ["Battery", "Plan a new battery every three to five years."],
    ],
    faq: [
      [
        "Can I plug a power strip into it?",
        "Makers advise against it. Never connect a laser printer to the battery outlets.",
      ],
    ],
    tools: [["/tech/tools/ups-runtime", "UPS runtime calculator"]],
  },
];
export const guideBySlug = (slug: string) =>
  GUIDES.find((g) => g.slug === slug);
/** Guides that help with one category, for links from other pages. */
export const guidesFor = (category: string) =>
  GUIDES.filter((g) => g.category === category);
