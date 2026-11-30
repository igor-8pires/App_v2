/**
 * Gerador minimalista de PDF 1.4 em TypeScript puro (sem dependências externas).
 * Suporta A4/tamanhos customizados, múltiplas páginas, retângulos, linhas,
 * texto em Helvetica/Courier com codificação WinAnsi (acentos PT-BR) e imagens JPEG.
 */

const PT_PER_MM = 72 / 25.4;

type FontKey = "normal" | "bold" | "mono" | "monoBold";

const FONT_RESOURCE: Record<FontKey, string> = {
  normal: "/F1",
  bold: "/F2",
  mono: "/F3",
  monoBold: "/F4",
};

const FONT_BASE_NAME: Record<FontKey, string> = {
  normal: "Helvetica",
  bold: "Helvetica-Bold",
  mono: "Courier",
  monoBold: "Courier-Bold",
};

/** Tabela de mapeamento Unicode -> Windows-1252 (WinAnsiEncoding) para caracteres > 0x7F */
const WIN_ANSI_EXTRA: Record<number, number> = {
  0x20ac: 0x80, // €
  0x201a: 0x82,
  0x0192: 0x83,
  0x201e: 0x84,
  0x2026: 0x85, // …
  0x2020: 0x86,
  0x2021: 0x87,
  0x02c6: 0x88,
  0x2030: 0x89,
  0x0160: 0x8a,
  0x2039: 0x8b,
  0x0152: 0x8c,
  0x017d: 0x8e,
  0x2018: 0x91,
  0x2019: 0x92,
  0x201c: 0x93,
  0x201d: 0x94,
  0x2022: 0x95, // •
  0x2013: 0x96, // –
  0x2014: 0x97, // —
  0x02dc: 0x98,
  0x2122: 0x99,
  0x0161: 0x9a,
  0x203a: 0x9b,
  0x0153: 0x9c,
  0x017e: 0x9e,
  0x0178: 0x9f,
};

function encodeWinAnsi(text: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7e) {
      if (code === 0x28 || code === 0x29 || code === 0x5c) {
        // Escapa (, ) e \ dentro de literal PDF
        bytes.push(0x5c, code);
      } else {
        bytes.push(code);
      }
    } else if (code >= 0xa0 && code <= 0xff) {
      bytes.push(code);
    } else if (WIN_ANSI_EXTRA[code] !== undefined) {
      bytes.push(WIN_ANSI_EXTRA[code]);
    } else if (code === 0x09 || code === 0x0a || code === 0x0d) {
      bytes.push(0x20);
    } else {
      bytes.push(0x3f); // '?'
    }
  }
  return new Uint8Array(bytes);
}

function asciiBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/** Estimativa de largura em pt para Helvetica/Courier */
export function estimateTextWidthPt(
  text: string,
  sizePt: number,
  font: FontKey = "normal",
): number {
  if (font === "mono" || font === "monoBold") {
    return text.length * sizePt * 0.6;
  }
  const factor = font === "bold" ? 0.56 : 0.52;
  let units = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if ("ilI1.,:;|!' ".includes(ch)) units += 0.3;
    else if ("mwMW@#%".includes(ch)) units += 0.82;
    else if (ch >= "A" && ch <= "Z") units += 0.66;
    else units += factor;
  }
  return units * sizePt;
}

export function wrapTextToWidth(
  text: string,
  maxWidthMm: number,
  sizePt: number,
  font: FontKey = "normal",
): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const maxPt = maxWidthMm * PT_PER_MM;
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (estimateTextWidthPt(candidate, sizePt, font) <= maxPt || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

type JpegAsset = {
  name: string;
  bytes: Uint8Array;
  widthPx: number;
  heightPx: number;
};

export class PdfBuilder {
  readonly widthMm: number;
  readonly heightMm: number;
  private readonly widthPt: number;
  private readonly heightPt: number;
  private pages: Uint8Array[][] = [];
  private currentPage: Uint8Array[] = [];
  private images: JpegAsset[] = [];

  constructor(widthMm = 210, heightMm = 297) {
    this.widthMm = widthMm;
    this.heightMm = heightMm;
    this.widthPt = widthMm * PT_PER_MM;
    this.heightPt = heightMm * PT_PER_MM;
    this.addPage();
  }

  addPage() {
    this.currentPage = [];
    this.pages.push(this.currentPage);
  }

  private pushOp(op: string) {
    this.currentPage.push(asciiBytes(`${op}\n`));
  }

  private toY(yMm: number): number {
    return this.heightPt - yMm * PT_PER_MM;
  }

  setFillColor(r: number, g: number, b: number) {
    this.pushOp(
      `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} rg`,
    );
  }

  setStrokeColor(r: number, g: number, b: number) {
    this.pushOp(
      `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} RG`,
    );
  }

  setLineWidth(mm: number) {
    this.pushOp(`${(mm * PT_PER_MM).toFixed(3)} w`);
  }

  rect(
    xMm: number,
    yMm: number,
    wMm: number,
    hMm: number,
    mode: "fill" | "stroke" | "fillStroke" = "stroke",
  ) {
    const x = (xMm * PT_PER_MM).toFixed(2);
    const y = (this.heightPt - (yMm + hMm) * PT_PER_MM).toFixed(2);
    const w = (wMm * PT_PER_MM).toFixed(2);
    const h = (hMm * PT_PER_MM).toFixed(2);
    const op = mode === "fill" ? "f" : mode === "stroke" ? "S" : "B";
    this.pushOp(`${x} ${y} ${w} ${h} re ${op}`);
  }

  line(x1Mm: number, y1Mm: number, x2Mm: number, y2Mm: number) {
    const x1 = (x1Mm * PT_PER_MM).toFixed(2);
    const y1 = this.toY(y1Mm).toFixed(2);
    const x2 = (x2Mm * PT_PER_MM).toFixed(2);
    const y2 = this.toY(y2Mm).toFixed(2);
    this.pushOp(`${x1} ${y1} m ${x2} ${y2} l S`);
  }

  text(
    str: string,
    xMm: number,
    yMm: number,
    opts?: {
      font?: FontKey;
      sizePt?: number;
      align?: "left" | "center" | "right";
    },
  ) {
    const font = opts?.font ?? "normal";
    const sizePt = opts?.sizePt ?? 10;
    const align = opts?.align ?? "left";
    let xPt = xMm * PT_PER_MM;

    if (align !== "left") {
      const wPt = estimateTextWidthPt(str, sizePt, font);
      xPt = align === "center" ? xPt - wPt / 2 : xPt - wPt;
    }

    const yPt = this.toY(yMm);
    const prefix = asciiBytes(
      `BT ${FONT_RESOURCE[font]} ${sizePt.toFixed(1)} Tf ${xPt.toFixed(2)} ${yPt.toFixed(2)} Td (`,
    );
    const body = encodeWinAnsi(str);
    const suffix = asciiBytes(`) Tj ET\n`);
    this.currentPage.push(prefix, body, suffix);
  }

  addJpeg(
    bytes: Uint8Array,
    widthPx: number,
    heightPx: number,
    xMm: number,
    yMm: number,
    wMm: number,
    hMm: number,
  ) {
    const name = `/Im${this.images.length + 1}`;
    this.images.push({ name, bytes, widthPx, heightPx });

    const wPt = (wMm * PT_PER_MM).toFixed(2);
    const hPt = (hMm * PT_PER_MM).toFixed(2);
    const xPt = (xMm * PT_PER_MM).toFixed(2);
    const yPt = (this.heightPt - (yMm + hMm) * PT_PER_MM).toFixed(2);

    this.pushOp(`q ${wPt} 0 0 ${hPt} ${xPt} ${yPt} cm ${name} Do Q`);
  }

  toBytes(): Uint8Array {
    const objects: Uint8Array[] = [];
    const addObject = (chunks: Uint8Array[]): number => {
      objects.push(concatBytes(chunks));
      return objects.length; // 1-based object id
    };

    // 1..4: Fontes padrão com WinAnsiEncoding
    const fontIds: Record<FontKey, number> = {
      normal: addObject([
        asciiBytes(
          `<< /Type /Font /Subtype /Type1 /BaseFont /${FONT_BASE_NAME.normal} /Encoding /WinAnsiEncoding >>`,
        ),
      ]),
      bold: addObject([
        asciiBytes(
          `<< /Type /Font /Subtype /Type1 /BaseFont /${FONT_BASE_NAME.bold} /Encoding /WinAnsiEncoding >>`,
        ),
      ]),
      mono: addObject([
        asciiBytes(
          `<< /Type /Font /Subtype /Type1 /BaseFont /${FONT_BASE_NAME.mono} /Encoding /WinAnsiEncoding >>`,
        ),
      ]),
      monoBold: addObject([
        asciiBytes(
          `<< /Type /Font /Subtype /Type1 /BaseFont /${FONT_BASE_NAME.monoBold} /Encoding /WinAnsiEncoding >>`,
        ),
      ]),
    };

    // Imagens XObject
    const imageEntries: string[] = [];
    for (const img of this.images) {
      const imgId = addObject([
        asciiBytes(
          `<< /Type /XObject /Subtype /Image /Width ${img.widthPx} /Height ${img.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`,
        ),
        img.bytes,
        asciiBytes(`\nendstream`),
      ]);
      imageEntries.push(`${img.name} ${imgId} 0 R`);
    }

    const resourcesDict = `<< /Font << /F1 ${fontIds.normal} 0 R /F2 ${fontIds.bold} 0 R /F3 ${fontIds.mono} 0 R /F4 ${fontIds.monoBold} 0 R >>${
      imageEntries.length > 0 ? ` /XObject << ${imageEntries.join(" ")} >>` : ""
    } >>`;

    // Reserva ID do catálogo /Pages
    const pagesObjId = objects.length + 1;
    objects.push(new Uint8Array(0)); // placeholder

    const pageIds: number[] = [];
    for (const pageChunks of this.pages) {
      const streamBytes = concatBytes(pageChunks);
      const contentId = addObject([
        asciiBytes(`<< /Length ${streamBytes.length} >>\nstream\n`),
        streamBytes,
        asciiBytes(`endstream`),
      ]);
      const pageId = addObject([
        asciiBytes(
          `<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 ${this.widthPt.toFixed(2)} ${this.heightPt.toFixed(2)}] /Resources ${resourcesDict} /Contents ${contentId} 0 R >>`,
        ),
      ]);
      pageIds.push(pageId);
    }

    // Preenche objeto /Pages
    objects[pagesObjId - 1] = asciiBytes(
      `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`,
    );

    const catalogId = addObject([
      asciiBytes(`<< /Type /Catalog /Pages ${pagesObjId} 0 R >>`),
    ]);

    // Monta arquivo final com offsets exatos
    const parts: Uint8Array[] = [asciiBytes("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n")];
    const offsets: number[] = [0];
    let currentOffset = parts[0].length;

    for (let i = 0; i < objects.length; i++) {
      offsets.push(currentOffset);
      const header = asciiBytes(`${i + 1} 0 obj\n`);
      const footer = asciiBytes(`\nendobj\n`);
      parts.push(header, objects[i], footer);
      currentOffset += header.length + objects[i].length + footer.length;
    }

    const xrefOffset = currentOffset;
    const xrefLines = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`];
    for (let i = 1; i < offsets.length; i++) {
      xrefLines.push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
    }
    xrefLines.push(
      `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`,
    );
    parts.push(asciiBytes(xrefLines.join("")));

    return concatBytes(parts);
  }
}
