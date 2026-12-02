import { formatDeliveryDate, formatDeliveryTime } from "@/lib/delivery-date";
import { formatGroupedQuantity } from "@/lib/stock-unit";
import { PdfBuilder, wrapTextToWidth } from "./pdf-builder";
import { brl, dataBr } from "./format";
import { montarRomaneio, type EntregaComItens } from "./romaneio";
import type { PedidoParaImpressao } from "./PedidoPrint";

export type PdfPayload =
  | {
      tipo: "romaneio";
      filename: string;
      dados: {
        entregas: EntregaComItens[];
        entregador: string;
        data: string;
      };
    }
  | {
      tipo: "pedido";
      filename: string;
      dados: PedidoParaImpressao;
    };

type LogoJpeg = { bytes: Uint8Array; width: number; height: number };

const MARGEM = 12;
const LARGURA_UTIL = 210 - MARGEM * 2; // 186mm
const X_DIR = MARGEM + LARGURA_UTIL; // 198mm
const ALTURA_MAX = 283; // limite inferior A4 (297 - 14)

const VERDE: [number, number, number] = [31, 77, 43]; // #1f4d2b
const FUNDO_VERDE: [number, number, number] = [238, 245, 238]; // #eef5ee
const FUNDO_SUAVE: [number, number, number] = [246, 250, 246]; // #f6faf6
const PRETO: [number, number, number] = [0, 0, 0];
const CINZA: [number, number, number] = [80, 80, 80];

/**
 * Carrega `/icons/icon-512x512.png`, aplica inversão (negativo) em canvas
 * e devolve JPEG pronto para embutir no PDF.
 */
async function carregarLogoNegativoJpeg(): Promise<LogoJpeg | null> {
  if (typeof window === "undefined") return null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Falha ao carregar logo"));
      el.src = "/icons/icon-512x512.png";
    });

    const size = 200;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);

    const imgData = ctx.getImageData(0, 0, size, size);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 255 - d[i];
      d[i + 1] = 255 - d[i + 1];
      d[i + 2] = 255 - d[i + 2];
    }
    ctx.putImageData(imgData, 0, 0);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    const base64 = dataUrl.split(",")[1];
    if (!base64) return null;
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes, width: size, height: size };
  } catch {
    return null;
  }
}

function desenharCabecalhoPires(
  doc: PdfBuilder,
  logo: LogoJpeg | null,
  opts: {
    opcoes?: { label: string; marcado?: boolean }[];
    badgeDireita?: string;
  },
): number {
  const y = MARGEM;
  const hTop = 21;
  const hBar = 6;

  // Fundo e borda externa do cabeçalho
  doc.setFillColor(...FUNDO_VERDE);
  doc.setStrokeColor(...VERDE);
  doc.setLineWidth(0.45);
  doc.rect(MARGEM, y, LARGURA_UTIL, hTop + hBar, "fillStroke");

  // Linha divisória da faixa de endereço
  doc.setLineWidth(0.3);
  doc.line(MARGEM, y + hTop, X_DIR, y + hTop);

  // Logo quadrada à esquerda
  const logoSize = 15;
  const logoX = MARGEM + 3;
  const logoY = y + 3;
  doc.setFillColor(255, 255, 255);
  doc.setStrokeColor(...VERDE);
  doc.setLineWidth(0.3);
  doc.rect(logoX, logoY, logoSize, logoSize, "fillStroke");
  if (logo) {
    doc.addJpeg(
      logo.bytes,
      logo.width,
      logo.height,
      logoX + 0.4,
      logoY + 0.4,
      logoSize - 0.8,
      logoSize - 0.8,
    );
  }

  // Título central
  const textX = logoX + logoSize + 4;
  doc.setFillColor(...VERDE);
  doc.text("DISTRIBUIDORA DE BEBIDAS EM GERAL", textX, y + 8.5, {
    font: "bold",
    sizePt: 11.5,
  });
  doc.text(
    "Distribuidor exclusivo do Chopp Palazzo e Refrigerante Jaboti",
    textX,
    y + 13.5,
    { font: "normal", sizePt: 8 },
  );

  // Contatos à direita
  const rightX = X_DIR - 3;
  doc.text("Fones: (19) 9.9653-7852", rightX, y + 6.5, {
    font: "bold",
    sizePt: 9,
    align: "right",
  });
  doc.text("piresbebidas@outlook.com", rightX, y + 10.5, {
    font: "normal",
    sizePt: 7.5,
    align: "right",
  });

  if (opts.opcoes && opts.opcoes.length > 0) {
    let opY = y + 12.2;
    for (const op of opts.opcoes) {
      const boxW = 4.5;
      const boxH = 3.6;
      const labelW = 20;
      const boxX = rightX - labelW - boxW - 1.5;
      doc.setFillColor(255, 255, 255);
      doc.setStrokeColor(...VERDE);
      doc.setLineWidth(0.3);
      doc.rect(boxX, opY, boxW, boxH, "fillStroke");
      doc.setFillColor(...VERDE);
      if (op.marcado) {
        doc.text("X", boxX + boxW / 2, opY + 2.8, {
          font: "bold",
          sizePt: 8,
          align: "center",
        });
      }
      doc.text(op.label, boxX + boxW + 1.5, opY + 2.8, {
        font: "bold",
        sizePt: 7.5,
      });
      opY += 4.3;
    }
  } else if (opts.badgeDireita) {
    const bw = 36;
    const bh = 4.8;
    const bx = rightX - bw;
    const by = y + 13.2;
    doc.setFillColor(255, 255, 255);
    doc.setStrokeColor(...VERDE);
    doc.setLineWidth(0.3);
    doc.rect(bx, by, bw, bh, "fillStroke");
    doc.setFillColor(...VERDE);
    doc.text(opts.badgeDireita, bx + bw / 2, by + 3.4, {
      font: "bold",
      sizePt: 7.5,
      align: "center",
    });
  }

  // Faixa de endereço inferior
  doc.setFillColor(...VERDE);
  doc.text(
    "Av. Dr. Ivo Xavier Ferreira, 3245 - Pirassununga/SP",
    MARGEM + 3,
    y + hTop + 4.1,
    { font: "normal", sizePt: 8 },
  );
  doc.text("Em frente a Marcenaria Baldin", rightX, y + hTop + 4.1, {
    font: "normal",
    sizePt: 8,
    align: "right",
  });

  return y + hTop + hBar;
}

export async function gerarPdfRomaneio(dados: {
  entregas: EntregaComItens[];
  entregador: string;
  data: string;
}): Promise<Uint8Array> {
  const logo = await carregarLogoNegativoJpeg();
  const doc = new PdfBuilder(210, 297);
  const { carga, paradas } = montarRomaneio(dados.entregas);

  let y = desenharCabecalhoPires(doc, logo, { badgeDireita: "RELAÇÃO DE CARGA" });
  y += 3;

  // Bloco de identificação
  doc.setStrokeColor(...VERDE);
  doc.setLineWidth(0.4);
  doc.rect(MARGEM, y, LARGURA_UTIL, 9, "stroke");

  doc.setFillColor(...VERDE);
  doc.text("Data:", MARGEM + 3, y + 6, { font: "bold", sizePt: 8.5 });
  doc.setFillColor(...PRETO);
  doc.text(dados.data, MARGEM + 12, y + 6, { font: "normal", sizePt: 8.5 });

  doc.setFillColor(...VERDE);
  doc.text("Entregador:", MARGEM + 42, y + 6, { font: "bold", sizePt: 8.5 });
  doc.setFillColor(...PRETO);
  doc.text(dados.entregador, MARGEM + 61, y + 6, { font: "normal", sizePt: 8.5 });

  doc.setFillColor(...VERDE);
  doc.text("Paradas:", X_DIR - 18, y + 6, { font: "bold", sizePt: 8.5 });
  doc.setFillColor(...PRETO);
  doc.text(String(paradas.length), X_DIR - 3, y + 6, {
    font: "monoBold",
    sizePt: 8.5,
    align: "right",
  });

  y += 12;

  // --- Tabela 1: Carregar ---
  const colConf = 11;
  const colQtd = 40;
  const colDesc = LARGURA_UTIL - colConf - colQtd;

  const desenharCabecalhoCarga = () => {
    doc.setFillColor(...FUNDO_VERDE);
    doc.setStrokeColor(...VERDE);
    doc.setLineWidth(0.4);
    doc.rect(MARGEM, y, LARGURA_UTIL, 6.5, "fillStroke");
    doc.setLineWidth(0.25);
    doc.line(MARGEM + colConf, y, MARGEM + colConf, y + 6.5);
    doc.line(MARGEM + colConf + colQtd, y, MARGEM + colConf + colQtd, y + 6.5);

    doc.setFillColor(...VERDE);
    doc.text("Conf.", MARGEM + colConf / 2, y + 4.4, {
      font: "bold",
      sizePt: 8,
      align: "center",
    });
    doc.text("Qtd.", MARGEM + colConf + colQtd / 2, y + 4.4, {
      font: "bold",
      sizePt: 8,
      align: "center",
    });
    doc.text(
      "DISCRIMINAÇÃO — CARREGAR",
      MARGEM + colConf + colQtd + 2.5,
      y + 4.4,
      { font: "bold", sizePt: 8 },
    );
    y += 6.5;
  };

  desenharCabecalhoCarga();

  if (carga.length === 0) {
    doc.setStrokeColor(...VERDE);
    doc.setLineWidth(0.25);
    doc.rect(MARGEM, y, LARGURA_UTIL, 8, "stroke");
    doc.setFillColor(...CINZA);
    doc.text("Nenhuma entrega pendente.", MARGEM + LARGURA_UTIL / 2, y + 5.2, {
      font: "normal",
      sizePt: 8.5,
      align: "center",
    });
    y += 8;
  } else {
    for (const c of carga) {
      const qtdTexto = formatGroupedQuantity({
        quantity: c.quantidade,
        unit: c.unidade,
        purchaseUnit: c.unidadeCompra,
        unitsPerPurchaseUnit: c.unidadesPorUnidadeCompra,
      });
      const qtdLinhas = wrapTextToWidth(qtdTexto, colQtd - 3, 8, "monoBold");
      const descLinhas = wrapTextToWidth(c.nome, colDesc - 5, 8.5, "normal");
      const rowH = Math.max(
        6.5,
        Math.max(descLinhas.length, qtdLinhas.length) * 4 + 2.5,
      );
      if (y + rowH > ALTURA_MAX) {
        doc.addPage();
        y = MARGEM;
        desenharCabecalhoCarga();
      }

      doc.setStrokeColor(...VERDE);
      doc.setLineWidth(0.25);
      doc.rect(MARGEM, y, LARGURA_UTIL, rowH, "stroke");
      doc.line(MARGEM + colConf, y, MARGEM + colConf, y + rowH);
      doc.line(MARGEM + colConf + colQtd, y, MARGEM + colConf + colQtd, y + rowH);

      // Quadradinho de conferência
      doc.rect(MARGEM + colConf / 2 - 1.6, y + rowH / 2 - 1.6, 3.2, 3.2, "stroke");

      doc.setFillColor(...PRETO);
      qtdLinhas.forEach((linha, idx) => {
        doc.text(linha, MARGEM + colConf + colQtd / 2, y + 4.5 + idx * 4, {
          font: "monoBold",
          sizePt: 8,
          align: "center",
        });
      });

      descLinhas.forEach((linha, idx) => {
        doc.text(
          linha,
          MARGEM + colConf + colQtd + 2.5,
          y + 4.5 + idx * 4,
          { font: "normal", sizePt: 8.5 },
        );
      });

      y += rowH;
    }
  }

  y += 5;

  // --- Tabela 2: Paradas ---
  const pColOrd = 9;
  const pColPed = 21;
  const pColAss = 38;
  const pColCli = LARGURA_UTIL - pColOrd - pColPed - pColAss;

  const desenharCabecalhoParadas = () => {
    doc.setFillColor(...FUNDO_VERDE);
    doc.setStrokeColor(...VERDE);
    doc.setLineWidth(0.4);
    doc.rect(MARGEM, y, LARGURA_UTIL, 6.5, "fillStroke");
    doc.setLineWidth(0.25);
    doc.line(MARGEM + pColOrd, y, MARGEM + pColOrd, y + 6.5);
    doc.line(MARGEM + pColOrd + pColPed, y, MARGEM + pColOrd + pColPed, y + 6.5);
    doc.line(X_DIR - pColAss, y, X_DIR - pColAss, y + 6.5);

    doc.setFillColor(...VERDE);
    doc.text("#", MARGEM + pColOrd / 2, y + 4.4, {
      font: "bold",
      sizePt: 8,
      align: "center",
    });
    doc.text("Pedido", MARGEM + pColOrd + pColPed / 2, y + 4.4, {
      font: "bold",
      sizePt: 8,
      align: "center",
    });
    doc.text(
      "PARADAS — CLIENTE / ENDEREÇO",
      MARGEM + pColOrd + pColPed + 2.5,
      y + 4.4,
      { font: "bold", sizePt: 8 },
    );
    doc.text("Ass. / Recebido", X_DIR - pColAss / 2, y + 4.4, {
      font: "bold",
      sizePt: 8,
      align: "center",
    });
    y += 6.5;
  };

  if (y + 16 > ALTURA_MAX) {
    doc.addPage();
    y = MARGEM;
  }
  desenharCabecalhoParadas();

  if (paradas.length === 0) {
    doc.setStrokeColor(...VERDE);
    doc.setLineWidth(0.25);
    doc.rect(MARGEM, y, LARGURA_UTIL, 8, "stroke");
    doc.setFillColor(...CINZA);
    doc.text("Nenhuma parada na rota.", MARGEM + LARGURA_UTIL / 2, y + 5.2, {
      font: "normal",
      sizePt: 8.5,
      align: "center",
    });
    y += 8;
  } else {
    for (const p of paradas) {
      const endLinhas = p.cliente.endereco
        ? wrapTextToWidth(p.cliente.endereco, pColCli - 5, 7.5, "normal")
        : [];
      const dataEntregaLinha = p.dataEntrega ? `Entrega: ${p.dataEntrega}` : null;
      const resumoItens = p.itens
        .map(
          (i) =>
            `${formatGroupedQuantity({
              quantity: i.quantidade,
              unit: i.unidade,
              purchaseUnit: i.unidadeCompra,
              unitsPerPurchaseUnit: i.unidadesPorUnidadeCompra,
            })} ${i.produtoNome}`,
        )
        .join(" · ");
      const itensLinhas = resumoItens
        ? wrapTextToWidth(resumoItens, pColCli - 5, 7.2, "normal")
        : [];

      const rowH = Math.max(
        11,
        6 +
          (dataEntregaLinha ? 3.5 : 0) +
          endLinhas.length * 3.5 +
          itensLinhas.length * 3.4 +
          2,
      );

      if (y + rowH > ALTURA_MAX) {
        doc.addPage();
        y = MARGEM;
        desenharCabecalhoParadas();
      }

      doc.setStrokeColor(...VERDE);
      doc.setLineWidth(0.25);
      doc.rect(MARGEM, y, LARGURA_UTIL, rowH, "stroke");
      doc.line(MARGEM + pColOrd, y, MARGEM + pColOrd, y + rowH);
      doc.line(MARGEM + pColOrd + pColPed, y, MARGEM + pColOrd + pColPed, y + rowH);
      doc.line(X_DIR - pColAss, y, X_DIR - pColAss, y + rowH);

      doc.setFillColor(...PRETO);
      doc.text(String(p.ordem), MARGEM + pColOrd / 2, y + 5, {
        font: "bold",
        sizePt: 8.5,
        align: "center",
      });
      doc.text(`#${p.pedidoNumero}`, MARGEM + pColOrd + pColPed / 2, y + 5, {
        font: "mono",
        sizePt: 7.5,
        align: "center",
      });

      let ty = y + 4.5;
      const cx = MARGEM + pColOrd + pColPed + 2.5;
      doc.text(p.cliente.nome, cx, ty, { font: "bold", sizePt: 8.5 });
      ty += 3.8;

      if (dataEntregaLinha) {
        doc.setFillColor(...VERDE);
        doc.text(dataEntregaLinha, cx, ty, { font: "normal", sizePt: 7.5 });
        ty += 3.5;
      }

      doc.setFillColor(...CINZA);
      for (const el of endLinhas) {
        doc.text(el, cx, ty, { font: "normal", sizePt: 7.5 });
        ty += 3.5;
      }

      doc.setFillColor(...VERDE);
      for (const il of itensLinhas) {
        doc.text(il, cx, ty, { font: "normal", sizePt: 7.2 });
        ty += 3.4;
      }

      // Linha de assinatura dentro da célula
      doc.setStrokeColor(...VERDE);
      doc.line(X_DIR - pColAss + 3, y + rowH - 3, X_DIR - 3, y + rowH - 3);

      y += rowH;
    }
  }

  // Rodapé com assinaturas
  if (y + 14 > ALTURA_MAX) {
    doc.addPage();
    y = MARGEM;
  }
  y += 10;
  doc.setFillColor(...VERDE);
  doc.setStrokeColor(...VERDE);
  doc.setLineWidth(0.3);
  doc.text("Conferido por:", MARGEM, y, { font: "normal", sizePt: 8.5 });
  doc.line(MARGEM + 23, y + 0.5, MARGEM + 88, y + 0.5);

  doc.text("Ass. Entregador:", MARGEM + 96, y, { font: "normal", sizePt: 8.5 });
  doc.line(MARGEM + 123, y + 0.5, X_DIR, y + 0.5);

  return doc.toBytes();
}

export async function gerarPdfPedido(
  pedido: PedidoParaImpressao,
): Promise<Uint8Array> {
  const logo = await carregarLogoNegativoJpeg();
  const doc = new PdfBuilder(210, 297);
  const isOrcamento = pedido.tipo === "ORCAMENTO";

  let y = desenharCabecalhoPires(doc, logo, {
    opcoes: [
      { label: "PEDIDO", marcado: !isOrcamento },
      { label: "ORÇAMENTO", marcado: isOrcamento },
    ],
  });
  y += 2;

  // Bloco de campos do pedido
  const boxH = 26;
  doc.setStrokeColor(...VERDE);
  doc.setLineWidth(0.4);
  doc.rect(MARGEM, y, LARGURA_UTIL, boxH, "stroke");

  const padX = MARGEM + 3;
  doc.setLineWidth(0.2);

  // Linha 1: Data / Entrega / Nº
  let ly = y + 5.2;
  doc.setFillColor(...VERDE);
  doc.text("Data:", padX, ly, { font: "bold", sizePt: 8.5 });
  doc.setFillColor(...PRETO);
  doc.text(dataBr(pedido.data), padX + 10, ly, { font: "normal", sizePt: 8.5 });
  doc.line(padX + 9, ly + 0.8, padX + 38, ly + 0.8);

  doc.setFillColor(...VERDE);
  doc.text("Entrega:", padX + 46, ly, { font: "bold", sizePt: 8.5 });
  doc.setFillColor(...PRETO);
  doc.text(formatDeliveryDate(pedido.dataEntrega) ?? "", padX + 61, ly, {
    font: "normal",
    sizePt: 8.5,
  });
  doc.line(padX + 60, ly + 0.8, padX + 92, ly + 0.8);

  doc.setFillColor(...VERDE);
  doc.text("Nº:", X_DIR - 28, ly, { font: "bold", sizePt: 8.5 });
  doc.setFillColor(...PRETO);
  doc.text(`#${pedido.numero}`, X_DIR - 3, ly, {
    font: "monoBold",
    sizePt: 9,
    align: "right",
  });

  // Linha 2: Sr.(a) / Fone
  ly += 6.2;
  doc.setFillColor(...VERDE);
  doc.text("Sr.(a):", padX, ly, { font: "bold", sizePt: 8.5 });
  doc.setFillColor(...PRETO);
  doc.text(pedido.cliente.nome, padX + 11, ly, { font: "bold", sizePt: 8.5 });
  doc.line(padX, ly + 0.8, MARGEM + 125, ly + 0.8);

  doc.setFillColor(...VERDE);
  doc.text("Fone:", MARGEM + 128, ly, { font: "bold", sizePt: 8.5 });
  doc.setFillColor(...PRETO);
  doc.text(pedido.cliente.telefone ?? "", MARGEM + 138, ly, {
    font: "normal",
    sizePt: 8.5,
  });
  doc.line(MARGEM + 128, ly + 0.8, X_DIR - 3, ly + 0.8);

  // Linha 3: Endereço / Horário
  ly += 6.2;
  doc.setFillColor(...VERDE);
  doc.text("Endereço:", padX, ly, { font: "bold", sizePt: 8.5 });
  doc.setFillColor(...PRETO);
  doc.text(pedido.cliente.endereco ?? "", padX + 17, ly, {
    font: "normal",
    sizePt: 8.5,
  });
  doc.line(padX, ly + 0.8, MARGEM + 135, ly + 0.8);

  doc.setFillColor(...VERDE);
  doc.text("Horário:", MARGEM + 138, ly, { font: "bold", sizePt: 8.5 });
  doc.setFillColor(...PRETO);
  doc.text(formatDeliveryTime(pedido.dataEntrega) ?? "", MARGEM + 153, ly, {
    font: "normal",
    sizePt: 8.5,
  });
  doc.line(MARGEM + 138, ly + 0.8, X_DIR - 3, ly + 0.8);

  // Linha 4: Cidade / Vendedor
  ly += 6.2;
  doc.setFillColor(...VERDE);
  doc.text("Cidade:", padX, ly, { font: "bold", sizePt: 8.5 });
  doc.setFillColor(...PRETO);
  doc.text(pedido.cliente.cidade ?? "", padX + 13, ly, {
    font: "normal",
    sizePt: 8.5,
  });
  doc.line(padX, ly + 0.8, MARGEM + 96, ly + 0.8);

  doc.setFillColor(...VERDE);
  doc.text("Vendedor:", MARGEM + 99, ly, { font: "bold", sizePt: 8.5 });
  doc.setFillColor(...PRETO);
  doc.text(pedido.vendedor ?? "", MARGEM + 116, ly, {
    font: "normal",
    sizePt: 8.5,
  });
  doc.line(MARGEM + 99, ly + 0.8, X_DIR - 3, ly + 0.8);

  y += boxH;

  // Tabela principal: Quant. | Unid. | DISCRIMINAÇÃO | TOTAL
  const cQtd = 16;
  const cUnid = 16;
  const cTot = 30;
  const cDesc = LARGURA_UTIL - cQtd - cUnid - cTot;

  const desenharCabecalhoTabela = () => {
    doc.setFillColor(...FUNDO_VERDE);
    doc.setStrokeColor(...VERDE);
    doc.setLineWidth(0.4);
    doc.rect(MARGEM, y, LARGURA_UTIL, 6.5, "fillStroke");
    doc.setLineWidth(0.25);
    doc.line(MARGEM + cQtd, y, MARGEM + cQtd, y + 6.5);
    doc.line(MARGEM + cQtd + cUnid, y, MARGEM + cQtd + cUnid, y + 6.5);
    doc.line(X_DIR - cTot, y, X_DIR - cTot, y + 6.5);

    doc.setFillColor(...VERDE);
    doc.text("Quant.", MARGEM + cQtd / 2, y + 4.4, {
      font: "bold",
      sizePt: 8,
      align: "center",
    });
    doc.text("Unid.", MARGEM + cQtd + cUnid / 2, y + 4.4, {
      font: "bold",
      sizePt: 8,
      align: "center",
    });
    doc.text(
      "DISCRIMINAÇÃO",
      MARGEM + cQtd + cUnid + cDesc / 2,
      y + 4.4,
      { font: "bold", sizePt: 8, align: "center" },
    );
    doc.text("TOTAL", X_DIR - cTot / 2, y + 4.4, {
      font: "bold",
      sizePt: 8,
      align: "center",
    });
    y += 6.5;
  };

  desenharCabecalhoTabela();

  const totalLinhas = Math.max(15, pedido.itens.length);
  for (let idx = 0; idx < totalLinhas; idx++) {
    const item = pedido.itens[idx];
    const rowH = 6.5;
    if (y + rowH > ALTURA_MAX - 24) {
      doc.addPage();
      y = MARGEM;
      desenharCabecalhoTabela();
    }

    doc.setStrokeColor(...VERDE);
    doc.setLineWidth(0.22);
    doc.rect(MARGEM, y, LARGURA_UTIL, rowH, "stroke");
    doc.line(MARGEM + cQtd, y, MARGEM + cQtd, y + rowH);
    doc.line(MARGEM + cQtd + cUnid, y, MARGEM + cQtd + cUnid, y + rowH);
    doc.line(X_DIR - cTot, y, X_DIR - cTot, y + rowH);

    if (item) {
      doc.setFillColor(...PRETO);
      doc.text(String(item.quantidade), MARGEM + cQtd / 2, y + 4.4, {
        font: "mono",
        sizePt: 8.5,
        align: "center",
      });
      doc.text(item.unidade.toUpperCase(), MARGEM + cQtd + cUnid / 2, y + 4.4, {
        font: "normal",
        sizePt: 8,
        align: "center",
      });

      const label = item.digitado ? `${item.nome} (${item.digitado})` : item.nome;
      const unitTxt = `${brl(item.precoUnitario)}/${item.unidade}`;
      doc.text(label, MARGEM + cQtd + cUnid + 2, y + 4.4, {
        font: "normal",
        sizePt: 8.5,
      });
      doc.setFillColor(...CINZA);
      doc.text(unitTxt, X_DIR - cTot - 2, y + 4.4, {
        font: "normal",
        sizePt: 7,
        align: "right",
      });

      doc.setFillColor(...PRETO);
      doc.text(brl(item.total), X_DIR - 2, y + 4.4, {
        font: "monoBold",
        sizePt: 8.5,
        align: "right",
      });
    }

    y += rowH;
  }

  // Caixa de Total R$
  const footerH = pedido.desconto > 0 ? 19 : 13;
  doc.setFillColor(...FUNDO_SUAVE);
  doc.setStrokeColor(...VERDE);
  doc.setLineWidth(0.4);
  doc.rect(MARGEM, y, LARGURA_UTIL, footerH, "fillStroke");

  let fy = y + 4.5;
  if (pedido.desconto > 0) {
    doc.setFillColor(...CINZA);
    doc.text(`Subtotal: ${brl(pedido.subtotal)}`, X_DIR - 3, fy, {
      font: "normal",
      sizePt: 8,
      align: "right",
    });
    fy += 4;
    doc.text(`Desconto: - ${brl(pedido.desconto)}`, X_DIR - 3, fy, {
      font: "normal",
      sizePt: 8,
      align: "right",
    });
    fy += 2;
  }

  if (pedido.observacao) {
    doc.setFillColor(...VERDE);
    doc.text("Obs.:", MARGEM + 3, y + footerH - 4.5, {
      font: "bold",
      sizePt: 8,
    });
    doc.setFillColor(...PRETO);
    doc.text(pedido.observacao, MARGEM + 12, y + footerH - 4.5, {
      font: "normal",
      sizePt: 8,
    });
  }

  // Caixa TOTAL R$
  const boxTotalW = 34;
  const boxTotalH = 7.5;
  const boxTotalX = X_DIR - boxTotalW - 2.5;
  const boxTotalY = y + footerH - boxTotalH - 2.5;
  doc.setFillColor(...VERDE);
  doc.text("TOTAL R$", boxTotalX - 3, boxTotalY + 5.2, {
    font: "bold",
    sizePt: 10,
    align: "right",
  });
  doc.setFillColor(255, 255, 255);
  doc.setStrokeColor(...VERDE);
  doc.setLineWidth(0.5);
  doc.rect(boxTotalX, boxTotalY, boxTotalW, boxTotalH, "fillStroke");
  doc.setFillColor(...PRETO);
  doc.text(brl(pedido.total), boxTotalX + boxTotalW - 2.5, boxTotalY + 5.2, {
    font: "monoBold",
    sizePt: 9.5,
    align: "right",
  });

  y += footerH + 7;
  doc.setFillColor(...VERDE);
  doc.setStrokeColor(...VERDE);
  doc.setLineWidth(0.3);
  doc.text("Ass. Cliente (quando Confirmado Pedido):", MARGEM, y, {
    font: "normal",
    sizePt: 8,
  });
  doc.line(MARGEM + 62, y + 0.5, X_DIR, y + 0.5);

  return doc.toBytes();
}

export function abrirOuBaixarPdf(
  bytes: Uint8Array,
  filename: string,
  modo: "abrir" | "baixar",
) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);

  if (modo === "abrir") {
    const win = window.open(url, "_blank", "noopener,noreferrer");
    if (!win) {
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
    }
  } else {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
  }

  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
