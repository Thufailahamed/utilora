// One form for "my PC", used by game and program checks. It works without scripts.
export type Pc = {
  cpu: string;
  gpu: string;
  vram: string;
  ram: string;
  disk: string;
  os: string;
};
export const readPc = (
  q: Record<string, string | string[] | undefined>,
): Pc => {
  const one = (k: string, max = 80) =>
    ((Array.isArray(q[k]) ? q[k][0] : q[k]) ?? "").trim().slice(0, max);
  const n = (k: string) => (/^\d{1,6}(\.\d)?$/.test(one(k)) ? one(k) : "");
  return {
    cpu: one("cpu"),
    gpu: one("gpu"),
    vram: n("vram"),
    ram: n("ram"),
    disk: n("disk"),
    os: ["Windows 10", "Windows 11", "macOS", "Linux"].includes(one("os"))
      ? one("os")
      : "",
  };
};
export function PcFields({
  pc,
  names,
  prefix = "",
}: {
  pc: Pc;
  names?: { cpu: string[]; gpu: string[] };
  prefix?: string;
}) {
  const p = prefix;
  return (
    <>
      <div className="tc-pair">
        <label>
          Processor
          <input
            name={`${p}cpu`}
            list="cpus"
            defaultValue={pc.cpu}
            placeholder="Ryzen 5 5600X"
            autoComplete="off"
          />
        </label>
        <label>
          Graphics chip
          <input
            name={`${p}gpu`}
            list="gpus"
            defaultValue={pc.gpu}
            placeholder="GeForce RTX 3060"
            autoComplete="off"
          />
        </label>
      </div>
      <div className="tc-pair">
        <label>
          Video memory in GB
          <input
            type="number"
            name={`${p}vram`}
            min={0}
            step="any"
            defaultValue={pc.vram}
          />
        </label>
        <label>
          Memory in GB
          <input
            type="number"
            name={`${p}ram`}
            min={0}
            step="any"
            defaultValue={pc.ram}
          />
        </label>
        <label>
          Free disk space in GB
          <input
            type="number"
            name={`${p}disk`}
            min={0}
            step="any"
            defaultValue={pc.disk}
          />
        </label>
        <label>
          System
          <select name={`${p}os`} defaultValue={pc.os}>
            <option value="">Choose</option>
            <option>Windows 11</option>
            <option>Windows 10</option>
            <option>macOS</option>
            <option>Linux</option>
          </select>
        </label>
      </div>
      {names && (
        <>
          <datalist id="cpus">
            {names.cpu.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <datalist id="gpus">
            {names.gpu.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </>
      )}
    </>
  );
}
