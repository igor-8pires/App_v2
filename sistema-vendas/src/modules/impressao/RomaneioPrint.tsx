import { formatGroupedQuantity } from "@/lib/stock-unit";
import { CabecalhoPires } from "./CabecalhoPires";
import { montarRomaneio, type EntregaComItens } from "./romaneio";

export function RomaneioPrint({
  entregas,
  entregador,
  data,
}: {
  entregas: EntregaComItens[];
  entregador: string;
  data: string;
}) {
  const { carga, paradas } = montarRomaneio(entregas);

  return (
    <div className="pires-form text-[#1f4d2b]">
      <CabecalhoPires badgeDireita="RELAÇÃO DE CARGA" />

      {/* Campos de identificação estilo formulário de papel */}
      <div className="mt-2 space-y-1.5 border-[1.5px] border-[#1f4d2b] px-3 py-2 text-xs">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_2fr_auto]">
          <div className="flex items-baseline gap-1.5 border-b border-[#1f4d2b]/70 pb-0.5">
            <span className="font-bold">Data:</span>
            <span className="font-medium text-black">{data}</span>
          </div>
          <div className="flex items-baseline gap-1.5 border-b border-[#1f4d2b]/70 pb-0.5">
            <span className="font-bold">Entregador:</span>
            <span className="font-medium text-black">{entregador}</span>
          </div>
          <div className="flex items-baseline gap-1.5 border-b border-[#1f4d2b]/70 pb-0.5">
            <span className="font-bold">Paradas:</span>
            <span className="font-mono font-semibold text-black">{paradas.length}</span>
          </div>
        </div>
      </div>

      {/* Tabela 1: Itens para carregar */}
      <div className="mt-3">
        <table className="w-full border-collapse border-[1.5px] border-[#1f4d2b] text-xs">
          <thead>
            <tr className="bg-[#eef5ee] text-[#1f4d2b]">
              <th className="w-10 border border-[#1f4d2b] px-1.5 py-1 text-center font-bold">
                Conf.
              </th>
              <th className="w-40 border border-[#1f4d2b] px-2 py-1 text-center font-bold">
                Qtd.
              </th>
              <th className="border border-[#1f4d2b] px-2 py-1 text-left font-bold tracking-wider uppercase">
                DISCRIMINAÇÃO — CARREGAR
              </th>
            </tr>
          </thead>
          <tbody>
            {carga.map((c) => (
              <tr key={`${c.nome}-${c.unidade}`} className="break-inside-avoid">
                <td className="border border-[#1f4d2b]/70 px-1.5 py-1.5 text-center">
                  <span className="inline-block h-3.5 w-3.5 border border-[#1f4d2b]" />
                </td>
                <td className="border border-[#1f4d2b]/70 px-2 py-1.5 text-center font-mono font-semibold text-black">
                  {formatGroupedQuantity({
                    quantity: c.quantidade,
                    unit: c.unidade,
                    purchaseUnit: c.unidadeCompra,
                    unitsPerPurchaseUnit: c.unidadesPorUnidadeCompra,
                  })}
                </td>
                <td className="border border-[#1f4d2b]/70 px-2 py-1.5 font-medium text-black">
                  {c.nome}
                </td>
              </tr>
            ))}
            {carga.length === 0 && (
              <tr>
                <td
                  colSpan={3}
                  className="border border-[#1f4d2b]/70 px-2 py-3 text-center text-black/70"
                >
                  Nenhuma entrega pendente.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Tabela 2: Paradas da rota */}
      <div className="mt-3">
        <table className="w-full border-collapse border-[1.5px] border-[#1f4d2b] text-xs">
          <thead>
            <tr className="bg-[#eef5ee] text-[#1f4d2b]">
              <th className="w-8 border border-[#1f4d2b] px-1.5 py-1 text-center font-bold">
                #
              </th>
              <th className="w-20 border border-[#1f4d2b] px-1.5 py-1 text-center font-bold">
                Pedido
              </th>
              <th className="border border-[#1f4d2b] px-2 py-1 text-left font-bold tracking-wider uppercase">
                PARADAS — CLIENTE / ENDEREÇO
              </th>
              <th className="w-36 border border-[#1f4d2b] px-2 py-1 text-center font-bold">
                Ass. / Recebido
              </th>
            </tr>
          </thead>
          <tbody>
            {paradas.map((p) => (
              <tr key={p.id} className="break-inside-avoid">
                <td className="border border-[#1f4d2b]/70 px-1.5 py-2 text-center font-bold text-black">
                  {p.ordem}
                </td>
                <td className="border border-[#1f4d2b]/70 px-1.5 py-2 text-center font-mono text-[11px] text-black">
                  #{p.pedidoNumero}
                </td>
                <td className="border border-[#1f4d2b]/70 px-2 py-2 text-black">
                  <div className="font-bold">{p.cliente.nome}</div>
                  {p.dataEntrega && (
                    <div className="text-[11px] font-medium text-[#1f4d2b]">
                      Entrega: {p.dataEntrega}
                    </div>
                  )}
                  {p.cliente.endereco && (
                    <div className="text-[11px] text-black/80">{p.cliente.endereco}</div>
                  )}
                  {p.itens.length > 0 && (
                    <div className="mt-0.5 text-[10px] text-[#1f4d2b]">
                      {p.itens
                        .map(
                          (i) =>
                            `${formatGroupedQuantity({
                              quantity: i.quantidade,
                              unit: i.unidade,
                              purchaseUnit: i.unidadeCompra,
                              unitsPerPurchaseUnit: i.unidadesPorUnidadeCompra,
                            })} ${i.produtoNome}`,
                        )
                        .join(" · ")}
                    </div>
                  )}
                </td>
                <td className="border border-[#1f4d2b]/70 px-2 py-2 align-bottom">
                  <div className="border-b border-[#1f4d2b]/60 pt-4" />
                </td>
              </tr>
            ))}
            {paradas.length === 0 && (
              <tr>
                <td
                  colSpan={4}
                  className="border border-[#1f4d2b]/70 px-2 py-3 text-center text-black/70"
                >
                  Nenhuma parada na rota.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Rodapé com assinaturas */}
      <div className="mt-4 grid grid-cols-1 gap-4 pt-2 text-[11px] sm:grid-cols-2">
        <div className="flex items-baseline gap-1.5">
          <span className="shrink-0 font-medium">Conferido por:</span>
          <span className="w-full border-b border-[#1f4d2b]" />
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="shrink-0 font-medium">Ass. Entregador:</span>
          <span className="w-full border-b border-[#1f4d2b]" />
        </div>
      </div>
    </div>
  );
}
