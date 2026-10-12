export type PrintPreset = {
  id: string;
  label: string;
  /** valor do CSS @page size */
  size: string;
  widthMm: number | null;
  heightMm: number | null;
  marginMm: number;
  fontPx: number;
  modo: "documento" | "etiqueta";
};

export const PRINT_PRESETS: PrintPreset[] = [
  {
    id: "a4",
    label: "A4",
    size: "A4 portrait",
    widthMm: null,
    heightMm: null,
    marginMm: 12,
    fontPx: 13,
    modo: "documento",
  },
  {
    id: "e8030",
    label: "Etiqueta 80x30 mm",
    size: "80mm 30mm",
    widthMm: 80,
    heightMm: 30,
    marginMm: 2,
    fontPx: 9,
    modo: "etiqueta",
  },
];

export const DEFAULT_PRESET_ID = "a4";

export const getPreset = (id: string): PrintPreset =>
  PRINT_PRESETS.find((p) => p.id === id) ?? PRINT_PRESETS[0];
