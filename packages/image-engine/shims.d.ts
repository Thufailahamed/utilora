declare module "utif" {
  const UTIF: {
    decode: (buffer: ArrayBuffer) => Record<string, unknown>[];
    decodeImage: (
      buffer: ArrayBuffer,
      ifd: Record<string, unknown>,
      ifds: Record<string, unknown>[],
    ) => void;
    toRGBA8: (ifd: Record<string, unknown>) => Uint8Array;
  };
  export default UTIF;
}

declare module "gifenc" {
  const gifenc: {
    GIFEncoder: (options?: { auto?: boolean; initialCapacity?: number }) => {
      writeFrame: (
        index: Uint8Array,
        width: number,
        height: number,
        options?: Record<string, unknown>,
      ) => void;
      finish: () => void;
      bytes: () => Uint8Array;
    };
    quantize: (
      rgba: Uint8Array | Uint8ClampedArray,
      maxColors: number,
      options?: Record<string, unknown>,
    ) => number[][];
    applyPalette: (
      rgba: Uint8Array | Uint8ClampedArray,
      palette: number[][],
      format?: string,
    ) => Uint8Array;
  };
  export default gifenc;
}
