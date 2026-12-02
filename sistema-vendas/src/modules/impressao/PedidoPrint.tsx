import { formatDeliveryDate, formatDeliveryTime } from "@/lib/delivery-date";
import { CabecalhoPires } from "./CabecalhoPires";
import { brl, dataBr } from "./format";

export type PedidoParaImpressao = {
  numero: string;
  data: Date | string;
  dataEntrega?: Date | string | null;
  tipo?: "PEDIDO" | "ORCAMENTO";
  cliente: {
    nome: string;
    endereco?: string | null;
    cidade?: string | null;
    telefone?: string | null;
  };
  vendedor?: string | null;
  itens: {
    nome: string;
    unidade: string;
    quantidade: number;
    /** ex.: "2 CAIXA", quando digitado em outra unidade */
    digitado?: string | null;
    precoUnitario: number; // já calculado no backend
    total: number; // já calculado no backend
  }[];
  subtotal: number;
  desconto: number;
  total: number;
  observacao?: string | null;
};

const MIN_LINHAS_PAPEL = 15;

export function PedidoPrint({ pedido }: { pedido: PedidoParaImpressao }) {
  const isOrcamento = pedido.tipo === "ORCAMENTO";
  const linhasVazias = Math.max(0, MIN_LINHAS_PAPEL - pedido.itens.length);

  return (
    <div className="pires-form text-[#1f4d2b]">
      <CabecalhoPires
        opcoes={[
          { label: "PEDIDO", marcado: !isOrcamento },
          { label: "ORÇAMENTO", marcado: isOrcamento },
        ]}
      />

      {/* Campos do cabeçalho igual ao bloco de papel */}
      <div className="mt-1.5 space-y-1.5 border-[1.5px] border-b-0 border-[#1f4d2b] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-4">
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold">Data:</span>
              <span className="border-b border-[#1f4d2b]/70 px-2 font-medium text-black">
                {dataBr(pedido.data)}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold">Entrega:</span>
              <span className="min-w-20 border-b border-[#1f4d2b]/70 px-2 font-medium text-black">
                {formatDeliveryDate(pedido.dataEntrega) ?? ""}
              </span>
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-bold">Nº:</span>
            <span className="font-mono font-bold text-black">#{pedido.numero}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[2fr_1fr]">
          <div className="flex items-baseline gap-1.5 border-b border-[#1f4d2b]/70 pb-0.5">
            <span className="shrink-0 font-bold">Sr.(a):</span>
            <span className="font-semibold text-black">{pedido.cliente.nome}</span>
          </div>
          <div className="flex items-baseline gap-1.5 border-b border-[#1f4d2b]/70 pb-0.5">
            <span className="shrink-0 font-bold">Fone:</span>
            <span className="text-black">{pedido.cliente.telefone ?? ""}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[2fr_1fr]">
          <div className="flex items-baseline gap-1.5 border-b border-[#1f4d2b]/70 pb-0.5">
            <span className="shrink-0 font-bold">Endereço:</span>
            <span className="text-black">{pedido.cliente.endereco ?? ""}</span>
          </div>
          <div className="flex items-baseline gap-1.5 border-b border-[#1f4d2b]/70 pb-0.5">
            <span className="shrink-0 font-bold">Horário:</span>
            <span className="text-black">{formatDeliveryTime(pedido.dataEntrega) ?? ""}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr]">
          <div className="flex items-baseline gap-1.5 border-b border-[#1f4d2b]/70 pb-0.5">
            <span className="shrink-0 font-bold">Cidade:</span>
            <span className="text-black">{pedido.cliente.cidade ?? ""}</span>
          </div>
          <div className="flex items-baseline gap-1.5 border-b border-[#1f4d2b]/70 pb-0.5">
            <span className="shrink-0 font-bold">Vendedor:</span>
            <span className="text-black">{pedido.vendedor ?? ""}</span>
          </div>
        </div>
      </div>

      {/* Tabela principal: Quant. | Unid. | DISCRIMINAÇÃO | TOTAL */}
      <table className="w-full border-collapse border-[1.5px] border-[#1f4d2b] text-xs">
        <thead>
          <tr className="bg-[#eef5ee] text-[#1f4d2b]">
            <th className="w-14 border border-[#1f4d2b] px-1.5 py-1 text-center font-bold">
              Quant.
            </th>
            <th className="w-14 border border-[#1f4d2b] px-1.5 py-1 text-center font-bold">
              Unid.
            </th>
            <th className="border border-[#1f4d2b] px-2 py-1 text-center font-bold tracking-widest uppercase">
              DISCRIMINAÇÃO
            </th>
            <th className="w-28 border border-[#1f4d2b] px-2 py-1 text-center font-bold tracking-wider uppercase">
              TOTAL
            </th>
          </tr>
        </thead>
        <tbody>
          {pedido.itens.map((i, idx) => (
            <tr key={idx} className="break-inside-avoid">
              <td className="border border-[#1f4d2b]/70 px-1.5 py-1 text-center font-mono text-black">
                {i.quantidade}
              </td>
              <td className="border border-[#1f4d2b]/70 px-1.5 py-1 text-center text-black uppercase">
                {i.unidade}
              </td>
              <td className="border border-[#1f4d2b]/70 px-2 py-1 text-black">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium">
                    {i.nome}
                    {i.digitado && (
                      <span className="ml-1 text-[10px] text-[#1f4d2b]">
                        ({i.digitado})
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-[10px] text-black/60">
                    {brl(i.precoUnitario)}/{i.unidade}
                  </span>
                </div>
              </td>
              <td className="border border-[#1f4d2b]/70 px-2 py-1 text-right font-mono font-medium text-black">
                {brl(i.total)}
              </td>
            </tr>
          ))}

          {Array.from({ length: linhasVazias }).map((_, idx) => (
            <tr key={`empty-${idx}`}>
              <td className="h-6 border border-[#1f4d2b]/60 px-1.5">&nbsp;</td>
              <td className="h-6 border border-[#1f4d2b]/60 px-1.5">&nbsp;</td>
              <td className="h-6 border border-[#1f4d2b]/60 px-2">&nbsp;</td>
              <td className="h-6 border border-[#1f4d2b]/60 px-2">&nbsp;</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Rodapé de Total */}
      <div className="border-[1.5px] border-t-0 border-[#1f4d2b] bg-[#f6faf6] px-3 py-2">
        {pedido.desconto > 0 && (
          <div className="mb-1.5 flex flex-col items-end gap-0.5 text-xs text-black/80">
            <div>
              Subtotal: <span className="font-mono">{brl(pedido.subtotal)}</span>
            </div>
            <div>
              Desconto: <span className="font-mono">- {brl(pedido.desconto)}</span>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 text-[11px] text-black/80">
            {pedido.observacao && (
              <span>
                <strong className="text-[#1f4d2b]">Obs.:</strong> {pedido.observacao}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-extrabold tracking-wide uppercase">
              TOTAL R$
            </span>
            <div className="min-w-28 border-2 border-[#1f4d2b] bg-white px-2.5 py-1 text-right font-mono text-sm font-bold text-black">
              {brl(pedido.total)}
            </div>
          </div>
        </div>
      </div>

      {/* Linha de assinatura do cliente */}
      <div className="mt-3 flex items-baseline gap-1.5 text-[11px]">
        <span className="shrink-0 font-medium">
          Ass. Cliente (quando Confirmado Pedido):
        </span>
        <span className="w-full border-b border-[#1f4d2b]" />
      </div>
    </div>
  );
}
