"use client";

import { useEffect, useState } from "react";
import { DEFAULT_PRESET_ID, PRINT_PRESETS, getPreset } from "./presets";

type Props = {
  /** layout completo (A4) */
  documento: React.ReactNode;
  /** layout de etiquetas (80x30): uma <EtiquetaEntrega /> por item */
  etiquetas: React.ReactNode;
};

const STORAGE_KEY = "print-preset";

export function PrintSheet({ documento, etiquetas }: Props) {
  const [presetId, setPresetId] = useState(DEFAULT_PRESET_ID);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setPresetId(saved);
    } catch {
      /* storage indisponível: segue com o padrão */
    }
  }, []);

  const preset = getPreset(presetId);
  const largura = preset.widthMm ? preset.widthMm - preset.marginMm * 2 : 0;
  const altura = preset.heightMm ? preset.heightMm - preset.marginMm * 2 : 0;

  return (
    <>
      <style>{`
        @page { size: ${preset.size}; margin: ${preset.marginMm}mm; }
        @media print {
          .no-print { display: none !important; }
          html, body { background: #fff !important; }
          .etiqueta { break-after: page; }
          .etiqueta:last-child { break-after: auto; }
        }
        .print-area { font-size: ${preset.fontPx}px; }
        .etiqueta {
          ${largura ? `width: ${largura}mm;` : ""}
          ${altura ? `height: ${altura}mm;` : ""}
          overflow: hidden;
          line-height: 1.15;
        }
      `}</style>

      <div className="no-print mb-4 flex items-center gap-2">
        <select
          className="rounded border px-2 py-1"
          value={presetId}
          onChange={(e) => {
            setPresetId(e.target.value);
            try {
              localStorage.setItem(STORAGE_KEY, e.target.value);
            } catch {
              /* ignora */
            }
          }}
        >
          {PRINT_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="rounded bg-black px-3 py-1 text-white"
          onClick={() => window.print()}
        >
          Imprimir
        </button>
      </div>

      <div className="print-area mx-auto bg-white text-black">
        {preset.modo === "etiqueta" ? etiquetas : documento}
      </div>
    </>
  );
}
