"use client";

import { useEffect, useState } from "react";
import { DEFAULT_PRESET_ID, PRINT_PRESETS, getPreset } from "./presets";
import {
  abrirOuBaixarPdf,
  gerarPdfPedido,
  gerarPdfRomaneio,
  type PdfPayload,
} from "./pdf-pires";

type Props = {
  /** layout completo (A4) */
  documento: React.ReactNode;
  /** layout de etiquetas (80x30): uma <EtiquetaEntrega /> por item */
  etiquetas: React.ReactNode;
  /** dados opcionais para gerar PDF vetorial isolado do HTML */
  pdf?: PdfPayload;
};

const STORAGE_KEY = "print-preset";

export function PrintSheet({ documento, etiquetas, pdf }: Props) {
  const [presetId, setPresetId] = useState(DEFAULT_PRESET_ID);
  const [gerandoPdf, setGerandoPdf] = useState(false);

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
  const isEtiqueta = preset.modo === "etiqueta";

  async function handlePdf(modo: "abrir" | "baixar") {
    if (!pdf || gerandoPdf) return;
    setGerandoPdf(true);
    try {
      const bytes =
        pdf.tipo === "romaneio"
          ? await gerarPdfRomaneio(pdf.dados)
          : await gerarPdfPedido(pdf.dados);
      abrirOuBaixarPdf(bytes, pdf.filename, modo);
    } finally {
      setGerandoPdf(false);
    }
  }

  return (
    <div className="w-full px-3 py-4 sm:px-6 print:p-0">
      <style>{`
        [data-sync-bar] { display: none !important; }
        @page { size: ${preset.size}; margin: ${preset.marginMm}mm; }
        @media print {
          .no-print, [data-sync-bar], header { display: none !important; }
          html, body { background: #fff !important; }
          .print-area {
            width: 100% !important;
            max-width: none !important;
            padding: 0 !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
          }
          .pires-form, .pires-form * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .etiqueta { break-after: page; }
          .etiqueta:last-child { break-after: auto; }
        }
        .print-area { font-size: ${preset.fontPx}px; }
        .pires-form table thead { background: transparent; }
        .pires-form table tbody tr:hover { background: transparent; }
        .etiqueta {
          ${largura ? `width: ${largura}mm;` : ""}
          ${altura ? `height: ${altura}mm;` : ""}
          overflow: hidden;
          line-height: 1.15;
        }
      `}</style>

      <div
        className={`no-print mx-auto mb-4 flex flex-wrap items-center gap-2 ${
          isEtiqueta ? "max-w-md" : "max-w-[210mm]"
        }`}
      >
        <select
          className="rounded border bg-white px-2 py-1 text-sm"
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

        {pdf && !isEtiqueta && (
          <>
            <button
              type="button"
              disabled={gerandoPdf}
              className="rounded bg-[#1f4d2b] px-3 py-1 text-sm font-medium text-white hover:bg-[#173a20] disabled:opacity-50"
              onClick={() => handlePdf("abrir")}
            >
              {gerandoPdf ? "Gerando PDF..." : "Abrir PDF"}
            </button>
            <button
              type="button"
              disabled={gerandoPdf}
              className="rounded border border-[#1f4d2b] bg-white px-3 py-1 text-sm font-medium text-[#1f4d2b] hover:bg-[#eef5ee] disabled:opacity-50"
              onClick={() => handlePdf("baixar")}
            >
              Baixar PDF
            </button>
          </>
        )}

        <button
          type="button"
          className="rounded border border-slate-300 bg-white px-3 py-1 text-sm font-medium text-slate-700 hover:bg-slate-50"
          onClick={() => window.print()}
        >
          Imprimir página
        </button>
      </div>

      <div
        className={`print-area mx-auto bg-white text-black ${
          isEtiqueta
            ? "w-fit p-2"
            : "w-full max-w-[210mm] border border-slate-300 p-5 shadow-md sm:p-8"
        }`}
      >
        {isEtiqueta ? etiquetas : documento}
      </div>
    </div>
  );
}
