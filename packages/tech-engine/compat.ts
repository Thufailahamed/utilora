import type { SpecValue } from "./types.ts";

export const COMPAT_VERSION = "1.0";
export type Status = "ok" | "conditions" | "no" | "unknown";
export const STATUS_TEXT: Record<Status, string> = {
  ok: "Compatible",
  conditions: "Compatible with conditions",
  no: "Incompatible",
  unknown: "Not enough information",
};
export type Part = { s: string; n: string; v: Record<string, SpecValue> };
export const SLOTS = [
  { id: "cpu", category: "cpus", name: "CPU", many: false, core: true },
  {
    id: "cooler",
    category: "cpu-coolers",
    name: "CPU cooler",
    many: false,
    core: true,
  },
  {
    id: "board",
    category: "motherboards",
    name: "Motherboard",
    many: false,
    core: true,
  },
  { id: "ram", category: "ram", name: "Memory", many: true, core: true },
  {
    id: "gpu",
    category: "gpus",
    name: "Graphics card",
    many: false,
    core: true,
  },
  {
    id: "storage",
    category: "storage",
    name: "Storage",
    many: true,
    core: true,
  },
  { id: "case", category: "cases", name: "Case", many: false, core: true },
  {
    id: "psu",
    category: "power-supplies",
    name: "Power supply",
    many: false,
    core: true,
  },
  {
    id: "fans",
    category: "case-fans",
    name: "Case fans",
    many: true,
    core: false,
  },
  {
    id: "monitor",
    category: "monitors",
    name: "Monitor",
    many: false,
    core: false,
  },
  {
    id: "keyboard",
    category: "keyboards",
    name: "Keyboard",
    many: false,
    core: false,
  },
  { id: "mouse", category: "mice", name: "Mouse", many: false, core: false },
] as const;
export type SlotId = (typeof SLOTS)[number]["id"];
export type Build = Partial<Record<SlotId, Part[]>>;
export type Check = {
  id: string;
  title: string;
  status: Status;
  detail: string;
  fix?: string;
  parts: SlotId[];
};

const num = (p: Part | undefined, k: string) =>
  typeof p?.v[k] === "number" ? (p.v[k] as number) : undefined;
const str = (p: Part | undefined, k: string) =>
  typeof p?.v[k] === "string" ? (p.v[k] as string) : undefined;
const list = (p: Part | undefined, k: string) => {
  const v = p?.v[k];
  return Array.isArray(v) ? v : typeof v === "string" ? [v] : undefined;
};
const socketKey = (s: string) =>
  s
    .toUpperCase()
    .replace(/^(LGA|SOCKET|FCLGA)\s*/, "LGA")
    .replace(/\s+/g, "")
    .replace(/^LGA(AM|TR|STR|FM|SP)/, "$1");
const chip = (board: Part) =>
  /[A-Z]{1,3}\d{2,3}[A-Z]?/.exec(
    (str(board, "chipset") ?? "").toUpperCase(),
  )?.[0];
const generation = (cpu: Part) => {
  const intel = /\bi[3579][ -]?(\d{4,5})/i.exec(cpu.n);
  if (intel)
    return { maker: "intel", gen: Math.floor(Number(intel[1]) / 1000) };
  const amd = /ryzen.*?\b(\d{4})/i.exec(cpu.n);
  if (amd) return { maker: "amd", gen: Math.floor(Number(amd[1]) / 1000) };
  return null;
};

/** Socket match is necessary but not enough: several sockets span chipsets that need newer firmware or reject some chips. */
function cpuBoard(cpu: Part, board: Part): Check {
  const base = {
    id: "cpu-board",
    title: "CPU and motherboard",
    parts: ["cpu", "board"] as SlotId[],
  };
  const a = str(cpu, "socket");
  const b = str(board, "socket");
  if (!a || !b)
    return {
      ...base,
      status: "unknown",
      detail: `The socket of ${a ? board.n : cpu.n} is not in our records.`,
    };
  if (socketKey(a) !== socketKey(b))
    return {
      ...base,
      status: "no",
      detail: `The CPU needs socket ${a}. The motherboard has ${b}.`,
      fix: `Choose a motherboard with socket ${a}.`,
    };
  const g = generation(cpu);
  const c = chip(board);
  const key = socketKey(a);
  const conditions = (detail: string): Check => ({
    ...base,
    status: "conditions",
    detail,
    fix: "Check the CPU support list on the motherboard maker's site, and ask the shop which BIOS version is installed.",
  });
  if (!c)
    return conditions(
      `Both use socket ${a}, but the chipset is not in our records.`,
    );
  if (key === "LGA1151" && g?.maker === "intel") {
    const old =
      /^(H110|B150|Q150|H170|Q170|Z170|B250|Q250|H270|Q270|Z270|C23\d)/.test(c);
    if (old && g.gen >= 8)
      return {
        ...base,
        status: "no",
        detail: `${c} boards use the same socket but do not support 8th and 9th generation Core chips.`,
        fix: "Choose a 300-series board.",
      };
    if (!old && g.gen <= 7)
      return {
        ...base,
        status: "no",
        detail: `${c} boards do not support 6th and 7th generation Core chips.`,
        fix: "Choose a 100- or 200-series board.",
      };
    if (old && g.gen === 7 && /1[1567]0/.test(c))
      return conditions(
        `${c} boards need a BIOS update for 7th generation chips.`,
      );
  }
  if (key === "LGA1200" && g?.gen === 11) {
    if (/^(H410|B460)$/.test(c))
      return {
        ...base,
        status: "no",
        detail: `${c} boards do not support 11th generation Core chips.`,
        fix: "Choose a Z490, H470 or 500-series board.",
      };
    if (/^(Z490|H470|Q470)/.test(c))
      return conditions(
        `${c} boards need a BIOS update for 11th generation chips.`,
      );
  }
  if (key === "LGA1700" && g && g.gen >= 13 && /6\d0/.test(c))
    return conditions(
      `${c} boards need a BIOS update for ${g.gen}th generation chips.`,
    );
  if (key === "AM4" && g?.maker === "amd") {
    if (g.gen >= 5 && /^(A320|B350|X370)/.test(c))
      return conditions(
        `${c} boards take Ryzen 5000 chips only with a late BIOS, and not every board has one.`,
      );
    if (g.gen >= 5 && /^(B450|X470|A520|B550|X570)/.test(c))
      return conditions(
        `${c} boards made before late 2020 need a BIOS update for Ryzen 5000.`,
      );
    if (g.gen <= 2 && /^(A520|B550)/.test(c))
      return {
        ...base,
        status: "no",
        detail: `${c} boards do not support ${g.gen}000-series Ryzen chips.`,
        fix: "Choose a B450 or X470 board.",
      };
  }
  if (key === "AM5" && g && g.gen >= 9 && /^(A620|B650|X670)/.test(c))
    return conditions(
      `${c} boards made before mid 2024 need a BIOS update for Ryzen 9000.`,
    );
  if (key === "AM5" && g && g.gen === 8)
    return conditions(
      `${c} boards made before 2024 may need a BIOS update for Ryzen 8000.`,
    );
  return {
    ...base,
    status: "ok",
    detail: `Both use socket ${a}. ${c} supports this generation.`,
  };
}

function memory(
  ram: Part[],
  cpu: Part | undefined,
  board: Part | undefined,
): Check[] {
  const out: Check[] = [];
  const parts: SlotId[] = ["ram", "board"];
  if (board) {
    const want = str(board, "ramType");
    const types = [...new Set(ram.map((r) => str(r, "ramType")))];
    const base = { id: "ram-type", title: "Memory type", parts };
    if (!want || types.includes(undefined))
      out.push({
        ...base,
        status: "unknown",
        detail: "The memory type of one part is not in our records.",
      });
    else if (types.some((x) => x !== want))
      out.push({
        ...base,
        status: "no",
        detail: `The motherboard takes ${want}. The memory is ${types.join(" and ")}.`,
        fix: `Choose ${want} memory.`,
      });
    else
      out.push({
        ...base,
        status: "ok",
        detail: `The motherboard and the memory both use ${want}.`,
      });
    const laptop = ram.some((r) =>
      /SO-?DIMM|26\d-pin|204-pin/i.test(str(r, "formFactor") ?? ""),
    );
    const mini = /ITX|STX/i.test(str(board, "formFactor") ?? "");
    if (laptop && !mini)
      out.push({
        id: "ram-form",
        title: "Memory size",
        parts,
        status: "no",
        detail:
          "This is laptop memory (SO-DIMM). Desktop boards take full-size DIMMs.",
        fix: "Choose a 288-pin DIMM kit.",
      });
    else if (laptop)
      out.push({
        id: "ram-form",
        title: "Memory size",
        parts,
        status: "conditions",
        detail: "This is laptop memory. A few small boards take it.",
        fix: "Check the memory slot type in the board's manual.",
      });
    const slots = num(board, "ramSlots");
    const sticks = ram.map((r) => num(r, "modules"));
    if (slots && !sticks.includes(undefined)) {
      const used = sticks.reduce<number>((a, x) => a + x!, 0);
      out.push(
        used > slots
          ? {
              id: "ram-slots",
              title: "Memory slots",
              parts,
              status: "no",
              detail: `${used} modules do not fit in ${slots} slots.`,
              fix: "Choose fewer, larger modules.",
            }
          : {
              id: "ram-slots",
              title: "Memory slots",
              parts,
              status: "ok",
              detail: `${used} of ${slots} slots used.`,
            },
      );
    } else
      out.push({
        id: "ram-slots",
        title: "Memory slots",
        parts,
        status: "unknown",
        detail: "The slot count or module count is not in our records.",
      });
    const max = num(board, "maxMemory");
    const total = ram.reduce((a, r) => a + (num(r, "capacity") ?? NaN), 0);
    if (max && Number.isFinite(total))
      out.push(
        total > max
          ? {
              id: "ram-max",
              title: "Memory capacity",
              parts,
              status: "no",
              detail: `${total} GB is over the board's ${max} GB limit.`,
              fix: `Stay at or below ${max} GB.`,
            }
          : {
              id: "ram-max",
              title: "Memory capacity",
              parts,
              status: "ok",
              detail: `${total} GB of a possible ${max} GB.`,
            },
      );
    if (ram.some((r) => /^registered|rdimm/i.test(str(r, "registered") ?? "")))
      out.push(
        /TR|SP|LGA(2011|2066|3647|4189|4677|4710)/.test(
          socketKey(str(board, "socket") ?? ""),
        )
          ? {
              id: "ram-reg",
              title: "Registered memory",
              parts,
              status: "conditions",
              detail: "Registered memory works only on boards made for it.",
              fix: "Check the board's memory support list.",
            }
          : {
              id: "ram-reg",
              title: "Registered memory",
              parts,
              status: "no",
              detail: "Consumer boards do not start with registered memory.",
              fix: "Choose unbuffered memory.",
            },
      );
    if (
      ram.some((r) => /^ecc/i.test(str(r, "ecc") ?? "")) &&
      board.v.ecc !== true
    )
      out.push({
        id: "ram-ecc",
        title: "ECC memory",
        parts,
        status: "conditions",
        detail:
          "Error correction works only if both the CPU and the board support it.",
        fix: "Check both support pages for ECC.",
      });
  }
  const types = list(cpu, "memoryTypes");
  const wanted = str(ram[0], "ramType");
  if (cpu && types && wanted && !types.some((x) => x.startsWith(wanted)))
    out.push({
      id: "ram-cpu",
      title: "Memory and CPU",
      parts: ["ram", "cpu"],
      status: "no",
      detail: `The CPU supports ${types.join(" and ")}. The memory is ${wanted}.`,
      fix: `Choose ${types[0]} memory.`,
    });
  if (ram.length > 1)
    out.push({
      id: "ram-mixed",
      title: "Mixed kits",
      parts: ["ram"],
      status: "conditions",
      detail: "Separate kits may not run at their rated speed together.",
      fix: "Buy one kit with the total capacity you want.",
    });
  return out;
}

const forms = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .replace("EXTENDEDATX", "EATX")
    .replace("MICROATX", "MATX")
    .replace("MINIITX", "ITX");
const reach = (
  id: string,
  title: string,
  parts: SlotId[],
  need: number | undefined,
  room: number | undefined,
  what: string,
  margin = 5,
): Check => {
  if (need === undefined || room === undefined)
    return {
      id,
      title,
      parts,
      status: "unknown",
      detail: `${need === undefined ? `The ${what}` : `The case's limit for the ${what}`} is not in our records.`,
      fix: "Compare the maker's spec sheets before you buy.",
    };
  if (need > room)
    return {
      id,
      title,
      parts,
      status: "no",
      detail: `The ${what} is ${need} mm. The case allows ${room} mm.`,
      fix: `Choose one of ${room} mm or less, or a larger case.`,
    };
  if (room - need < margin)
    return {
      id,
      title,
      parts,
      status: "conditions",
      detail: `The ${what} is ${need} mm and the case allows ${room} mm. That leaves ${Math.round(room - need)} mm.`,
      fix: "Check for front fans or a radiator that reduce the space.",
    };
  return {
    id,
    title,
    parts,
    status: "ok",
    detail: `${need} mm needed, ${room} mm available.`,
  };
};

/** Watts for parts whose own figure is unknown are fixed allowances, listed on the page. */
export const POWER_ALLOWANCE = {
  board: 45,
  ram: 5,
  ssd: 8,
  hdd: 10,
  fan: 3,
  pump: 15,
};
export type PowerLine = {
  name: string;
  watts: number;
  basis: "rated" | "allowance";
};
export type Power = {
  lines: PowerLine[];
  total: number;
  suggested: number | null;
  missing: string[];
};
export function power(build: Build): Power {
  const lines: PowerLine[] = [];
  const missing: string[] = [];
  const cpu = build.cpu?.[0];
  const gpu = build.gpu?.[0];
  if (cpu) {
    const w = Math.max(num(cpu, "ppt") ?? 0, num(cpu, "tdp") ?? 0);
    if (w) lines.push({ name: cpu.n, watts: w, basis: "rated" });
    else missing.push(cpu.n);
  }
  if (gpu) {
    const w = num(gpu, "tdp");
    if (w) lines.push({ name: gpu.n, watts: w, basis: "rated" });
    else missing.push(gpu.n);
  }
  const allow = (name: string, watts: number) =>
    lines.push({ name, watts, basis: "allowance" });
  if (build.board?.[0]) allow("Motherboard", POWER_ALLOWANCE.board);
  const sticks =
    build.ram?.reduce((a, r) => a + (num(r, "modules") ?? 1), 0) ?? 0;
  if (sticks)
    allow(
      `Memory, ${sticks} ${sticks === 1 ? "module" : "modules"}`,
      sticks * POWER_ALLOWANCE.ram,
    );
  for (const d of build.storage ?? [])
    allow(
      d.n,
      str(d, "type") === "HDD" ? POWER_ALLOWANCE.hdd : POWER_ALLOWANCE.ssd,
    );
  const fans =
    build.fans?.reduce((a, r) => a + (num(r, "quantity") ?? 1), 0) ?? 0;
  if (fans) allow(`Case fans, ${fans}`, fans * POWER_ALLOWANCE.fan);
  if (str(build.cooler?.[0], "type") === "Liquid")
    allow("Cooler pump and fans", POWER_ALLOWANCE.pump);
  const total = lines.reduce((a, l) => a + l.watts, 0);
  // Half again covers short graphics-card spikes and keeps the supply in its efficient range.
  return {
    lines,
    total,
    missing,
    suggested:
      cpu && !missing.length ? Math.ceil((total * 1.5) / 50) * 50 : null,
  };
}

function supply(build: Build): Check[] {
  const psu = build.psu![0]!;
  const out: Check[] = [];
  const p = power(build);
  const w = num(psu, "wattage");
  if (w === undefined || p.missing.length || (!build.cpu && !build.gpu))
    out.push({
      id: "psu-watts",
      title: "Power",
      parts: ["psu"],
      status: "unknown",
      detail: p.missing.length
        ? `The power draw of ${p.missing.join(" and ")} is not in our records.`
        : "Add a CPU or a graphics card to check the wattage.",
    });
  else if (w < p.total)
    out.push({
      id: "psu-watts",
      title: "Power",
      parts: ["psu"],
      status: "no",
      detail: `The parts can draw about ${p.total} W. The supply gives ${w} W.`,
      fix: `Choose ${p.suggested ?? Math.ceil((p.total * 1.5) / 50) * 50} W or more.`,
    });
  else if (w < p.total * 1.25)
    out.push({
      id: "psu-watts",
      title: "Power",
      parts: ["psu"],
      status: "conditions",
      detail: `${w} W covers about ${p.total} W with little room for short spikes.`,
      fix: `Choose ${Math.ceil((p.total * 1.5) / 50) * 50} W for comfort.`,
    });
  else
    out.push({
      id: "psu-watts",
      title: "Power",
      parts: ["psu"],
      status: "ok",
      detail: `About ${p.total} W needed, ${w} W available.`,
    });

  const gpu = build.gpu?.[0];
  if (gpu) {
    const plugs = list(gpu, "powerPlugs");
    const base = {
      id: "psu-gpu",
      title: "Graphics card power plugs",
      parts: ["psu", "gpu"] as SlotId[],
    };
    if (!plugs) {
      const small = num(gpu, "tdp");
      out.push(
        small !== undefined && small <= 75
          ? {
              ...base,
              status: "conditions",
              detail:
                "Cards up to 75 W can run from the slot, but some still have a plug.",
              fix: "Check the card's photos or manual.",
            }
          : {
              ...base,
              status: "unknown",
              detail: "The card's power plugs are not in our records.",
              fix: "Check the card's spec sheet against the supply's cables.",
            },
      );
    } else {
      const count = (re: RegExp) =>
        plugs.reduce(
          (a, x) => a + (re.test(x) ? Number(/^(\d+)/.exec(x)?.[1] ?? 1) : 0),
          0,
        );
      const need16 = count(/12V/);
      const need8 = count(/8-pin|6-pin/);
      const have16 = num(psu, "hpwr") ?? 0;
      const have8 = num(psu, "pcie8");
      if (need16 > have16)
        out.push(
          have8 === undefined
            ? {
                ...base,
                status: "unknown",
                detail: "The supply's connectors are not in our records.",
              }
            : have8 >= 2
              ? {
                  ...base,
                  status: "conditions",
                  detail: `The card uses a 16-pin plug and this supply has none listed. It has ${have8} PCIe 8-pin plugs for an adapter.`,
                  fix: "Use the adapter from the card's box, on separate cables, or choose a supply with a 12V-2x6 cable.",
                }
              : {
                  ...base,
                  status: "no",
                  detail:
                    "The card uses a 16-pin plug and this supply cannot feed one.",
                  fix: "Choose a supply with a 12V-2x6 cable.",
                },
        );
      else if (need8 && have8 === undefined)
        out.push({
          ...base,
          status: "unknown",
          detail: "The supply's PCIe connectors are not in our records.",
        });
      else if (need8 > (have8 ?? 0))
        out.push({
          ...base,
          status: "no",
          detail: `The card needs ${need8} PCIe plugs. The supply has ${have8}.`,
          fix: "Choose a supply with more PCIe plugs.",
        });
      else
        out.push({
          ...base,
          status: "ok",
          detail: `The supply has the plugs for ${plugs.join(" and ")}.`,
        });
    }
  }
  const box = build.case?.[0];
  if (box) {
    const form = str(psu, "formFactor");
    const takes = list(box, "psuForms");
    const base = {
      id: "psu-case",
      title: "Power supply and case",
      parts: ["psu", "case"] as SlotId[],
    };
    const full =
      /^(ATX|E?ATX|Micro ?ATX).*(Tower|Desktop)|Full Tower|Mid Tower/i.test(
        str(box, "formFactor") ?? "",
      );
    if (!form)
      out.push({
        ...base,
        status: "unknown",
        detail: "The supply's size is not in our records.",
      });
    else if (takes)
      out.push(
        takes.some((x) => forms(x) === forms(form))
          ? {
              ...base,
              status: "ok",
              detail: `The case takes ${form} supplies.`,
            }
          : /^SFX/i.test(form) && takes.some((x) => forms(x) === "ATX")
            ? {
                ...base,
                status: "conditions",
                detail: "An SFX supply needs a bracket in an ATX opening.",
                fix: "Check that the bracket is included.",
              }
            : {
                ...base,
                status: "no",
                detail: `The case takes ${takes.join(", ")}. The supply is ${form}.`,
                fix: `Choose a ${takes[0]} supply.`,
              },
      );
    else
      out.push(
        full && form === "ATX"
          ? {
              ...base,
              status: "conditions",
              detail:
                "Tower cases normally take ATX supplies, but this case's record does not say so.",
              fix: "Confirm it in the case manual.",
            }
          : {
              ...base,
              status: "unknown",
              detail: "The case's supply size is not in our records.",
            },
      );
    const len = num(psu, "length");
    const room = num(box, "maxPsu");
    if (len && room)
      out.push(
        reach(
          "psu-length",
          "Power supply length",
          ["psu", "case"],
          len,
          room,
          "power supply",
        ),
      );
  }
  return out;
}

function storage(drives: Part[], board: Part, box?: Part): Check[] {
  const out: Check[] = [];
  const parts: SlotId[] = ["storage", "board"];
  const m2 = drives.filter((d) =>
    /M\.?2/i.test(`${str(d, "formFactor")} ${str(d, "interface")}`),
  );
  const sata = drives.filter(
    (d) => !m2.includes(d) && /SATA/i.test(str(d, "interface") ?? ""),
  );
  const slots = list(board, "m2");
  if (m2.length) {
    if (!slots)
      out.push({
        id: "m2",
        title: "M.2 slots",
        parts,
        status: "unknown",
        detail: "The board's M.2 slots are not in our records.",
      });
    else if (m2.length > slots.length)
      out.push({
        id: "m2",
        title: "M.2 slots",
        parts,
        status: "no",
        detail: `${m2.length} M.2 drives do not fit in ${slots.length} slots.`,
        fix: "Choose a SATA drive or a board with more M.2 slots.",
      });
    else {
      const sataStick = m2.some((d) => /SATA/i.test(str(d, "interface") ?? ""));
      const long = m2.some((d) => {
        const size = /22\d{2,3}|2230|2242/.exec(
          str(d, "formFactor") ?? "",
        )?.[0];
        return (
          size &&
          !slots.some(
            (s) =>
              s.includes(size) || new RegExp(`-${size}|${size}-|22110`).test(s),
          )
        );
      });
      out.push(
        sataStick
          ? {
              id: "m2",
              title: "M.2 slots",
              parts,
              status: "conditions",
              detail:
                "This is an M.2 drive that speaks SATA. Not every M.2 slot does.",
              fix: "Check which slot supports SATA drives.",
            }
          : long
            ? {
                id: "m2",
                title: "M.2 slots",
                parts,
                status: "conditions",
                detail: "No listed slot names this drive's length.",
                fix: "Check the board's mounting points.",
              }
            : {
                id: "m2",
                title: "M.2 slots",
                parts,
                status: "ok",
                detail: `${m2.length} of ${slots.length} slots used.`,
              },
      );
      if (m2.length > 1)
        out.push({
          id: "m2-lanes",
          title: "Shared lanes",
          parts,
          status: "conditions",
          detail:
            "Using several M.2 slots can switch off SATA ports or halve a PCIe slot.",
          fix: "Read the lane-sharing table in the board's manual.",
        });
    }
  }
  if (sata.length) {
    const ports = num(board, "sata");
    out.push(
      ports === undefined
        ? {
            id: "sata",
            title: "SATA ports",
            parts,
            status: "unknown",
            detail: "The board's SATA ports are not in our records.",
          }
        : sata.length > ports
          ? {
              id: "sata",
              title: "SATA ports",
              parts,
              status: "no",
              detail: `${sata.length} SATA drives need more than ${ports} ports.`,
              fix: "Remove a drive or add a SATA card.",
            }
          : {
              id: "sata",
              title: "SATA ports",
              parts,
              status: "ok",
              detail: `${sata.length} of ${ports} ports used.`,
            },
    );
    const big = sata.filter((d) =>
      /3\.5/.test(str(d, "formFactor") ?? ""),
    ).length;
    const bays = num(box, "bays35");
    if (box && big)
      out.push(
        bays === undefined
          ? {
              id: "bays",
              title: "Drive bays",
              parts: ["storage", "case"],
              status: "unknown",
              detail: "The case's 3.5-inch bays are not in our records.",
            }
          : big > bays
            ? {
                id: "bays",
                title: "Drive bays",
                parts: ["storage", "case"],
                status: "no",
                detail: `${big} large drives do not fit in ${bays} bays.`,
                fix: "Choose a case with more 3.5-inch bays.",
              }
            : {
                id: "bays",
                title: "Drive bays",
                parts: ["storage", "case"],
                status: "ok",
                detail: `${big} of ${bays} large bays used.`,
              },
      );
  }
  return out;
}

/** Runs every rule that the chosen parts allow. */
export function checkBuild(build: Build): Check[] {
  const [cpu, cooler, board, gpu, box, monitor] = (
    ["cpu", "cooler", "board", "gpu", "case", "monitor"] as const
  ).map((k) => build[k]?.[0]);
  const out: Check[] = [];
  if (cpu && board) out.push(cpuBoard(cpu, board));
  if (cpu && cooler) {
    const s = str(cpu, "socket");
    const fits = list(cooler, "sockets");
    const base = {
      id: "cooler-socket",
      title: "Cooler and CPU",
      parts: ["cooler", "cpu"] as SlotId[],
    };
    if (!s || !fits)
      out.push({
        ...base,
        status: "unknown",
        detail: "The cooler's sockets are not in our records.",
      });
    else if (fits.some((x) => socketKey(x) === socketKey(s)))
      out.push({ ...base, status: "ok", detail: `The cooler lists ${s}.` });
    else if (
      socketKey(s) === "LGA1851" &&
      fits.some((x) => socketKey(x) === "LGA1700")
    )
      out.push({
        ...base,
        status: "conditions",
        detail:
          "The cooler lists LGA 1700, which has the same mounting holes as LGA 1851.",
        fix: "Confirm LGA 1851 on the cooler maker's site.",
      });
    else if (socketKey(s) === "AM5" && fits.some((x) => socketKey(x) === "AM4"))
      out.push({
        ...base,
        status: "conditions",
        detail:
          "The cooler lists AM4. Many AM4 mounts also fit AM5, but not those that replace the backplate.",
        fix: "Confirm AM5 on the cooler maker's site.",
      });
    else
      out.push({
        ...base,
        status: "no",
        detail: `The cooler does not list ${s}.`,
        fix: `Choose a cooler for ${s}.`,
      });
  }
  if (cooler && box) {
    const rad = num(cooler, "radiator");
    if (str(cooler, "type") === "Liquid")
      out.push({
        id: "radiator",
        title: "Radiator",
        parts: ["cooler", "case"],
        status: "unknown",
        detail: `Our case records do not list radiator positions${rad ? ` for a ${rad} mm radiator` : ""}.`,
        fix: "Check the radiator table on the case maker's page.",
      });
    else
      out.push(
        reach(
          "cooler-height",
          "Cooler height",
          ["cooler", "case"],
          num(cooler, "height"),
          num(box, "maxCooler"),
          "cooler",
        ),
      );
  }
  if (
    cooler &&
    build.ram?.length &&
    str(cooler, "type") === "Air" &&
    (num(cooler, "height") ?? 0) >= 150
  ) {
    const tall = Math.max(...build.ram.map((r) => num(r, "height") ?? 0));
    if (tall > 40)
      out.push({
        id: "ram-cooler",
        title: "Memory under the cooler",
        parts: ["ram", "cooler"],
        status: "conditions",
        detail: `The memory is ${tall} mm tall and large air coolers can hang over the slots.`,
        fix: "Check the cooler's memory clearance.",
      });
  }
  if (cpu && !cooler && cpu.v.cooler === false)
    out.push({
      id: "cooler-none",
      title: "Cooler",
      parts: ["cpu"],
      status: "conditions",
      detail: "This CPU is sold without a cooler.",
      fix: "Add a CPU cooler.",
    });
  if (build.ram?.length && (board || cpu))
    out.push(...memory(build.ram, cpu, board));
  if (board && box) {
    const f = str(board, "formFactor");
    const takes = list(box, "boards");
    const base = {
      id: "board-case",
      title: "Motherboard and case",
      parts: ["board", "case"] as SlotId[],
    };
    if (!f || !takes)
      out.push({
        ...base,
        status: "unknown",
        detail: "The board size or the case's limits are not in our records.",
      });
    else if (takes.some((x) => forms(x) === forms(f)))
      out.push({
        ...base,
        status: "ok",
        detail: `The case takes ${f} boards.`,
      });
    else
      out.push({
        ...base,
        status: "no",
        detail: `The case takes ${takes.join(", ")}. The board is ${f}.`,
        fix: `Choose a case for ${f} boards.`,
      });
  }
  if (board && box) {
    const usbC = list(box, "frontUsb")?.some((x) => /type-?c/i.test(x));
    if (usbC && !num(board, "usbC"))
      out.push({
        id: "front-usb",
        title: "Front USB-C",
        parts: ["case", "board"],
        status: "conditions",
        detail:
          "The case has a front USB-C port. A matching board header is not listed.",
        fix: "Check the board for a front USB-C header. The port does nothing without one.",
      });
  }
  if (gpu && box) {
    out.push(
      reach(
        "gpu-length",
        "Graphics card length",
        ["gpu", "case"],
        num(gpu, "length"),
        num(box, "maxGpu"),
        "graphics card",
        10,
      ),
    );
    const wide = num(gpu, "slots");
    const slots = num(box, "slots");
    if (wide && slots && Math.ceil(wide) > slots)
      out.push({
        id: "gpu-slots",
        title: "Graphics card width",
        parts: ["gpu", "case"],
        status: "no",
        detail: `The card fills ${Math.ceil(wide)} slots. The case has ${slots}.`,
        fix: "Choose a thinner card.",
      });
  }
  if (gpu && board) {
    const x16 = list(board, "pcie")?.some((x) => /x16/.test(x));
    out.push(
      x16 === undefined
        ? {
            id: "gpu-board",
            title: "Graphics card slot",
            parts: ["gpu", "board"],
            status: "unknown",
            detail: "The board's PCIe slots are not in our records.",
          }
        : x16
          ? {
              id: "gpu-board",
              title: "Graphics card slot",
              parts: ["gpu", "board"],
              status: "ok",
              detail:
                "The board has a x16 slot. PCIe versions work with each other at the slower speed.",
            }
          : {
              id: "gpu-board",
              title: "Graphics card slot",
              parts: ["gpu", "board"],
              status: "no",
              detail: "The board has no x16 slot.",
              fix: "Choose a board with a x16 slot.",
            },
    );
  }
  if (cpu && !gpu && cpu.v.hasIgpu === false)
    out.push({
      id: "video",
      title: "Picture output",
      parts: ["cpu", "gpu"],
      status: "conditions",
      detail:
        "This CPU has no graphics, so the PC shows no picture without a graphics card.",
      fix: "Add a graphics card or choose a CPU with graphics.",
    });
  if (build.storage?.length && board)
    out.push(...storage(build.storage, board, box));
  if (build.psu?.[0]) out.push(...supply(build));
  if (monitor && gpu) {
    const outs = list(gpu, "outputs");
    const ports = list(monitor, "ports");
    const base = {
      id: "monitor",
      title: "Monitor connection",
      parts: ["monitor", "gpu"] as SlotId[],
    };
    if (!outs || !ports)
      out.push({
        ...base,
        status: "unknown",
        detail: "The ports of one part are not in our records.",
      });
    else {
      const kinds = ["DisplayPort", "HDMI", "DVI", "VGA"].filter(
        (k) =>
          outs.some((x) => x.includes(k)) && ports.some((x) => x.includes(k)),
      );
      out.push(
        kinds.length
          ? {
              ...base,
              status: "ok",
              detail: `Both have ${kinds.join(" and ")}.`,
            }
          : {
              ...base,
              status: "conditions",
              detail: "They share no listed port.",
              fix: "Use an adapter, and check that it supports your resolution and refresh rate.",
            },
      );
    }
  }
  return out;
}
const ORDER: Status[] = ["no", "unknown", "conditions", "ok"];
export const worst = (checks: Check[]): Status =>
  ORDER.find((s) => checks.some((c) => c.status === s)) ?? "unknown";
/** True when adding a part creates a clear conflict. */
export const conflicts = (build: Build, slot: SlotId, part: Part) =>
  checkBuild({ ...build, [slot]: [part] }).some(
    (c) => c.status === "no" && c.parts.includes(slot),
  );
