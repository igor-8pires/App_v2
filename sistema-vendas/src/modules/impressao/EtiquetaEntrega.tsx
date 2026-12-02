import { formatGroupedQuantity } from "@/lib/stock-unit";

export function EtiquetaEntrega({
  ordem,
  pedidoNumero,
  cliente,
  endereco,
  dataEntrega,
  itens,
}: {
  ordem?: number;
  pedidoNumero: string;
  cliente: string;
  endereco?: string | null;
  dataEntrega?: string | null;
  itens: {
    nome: string;
    quantidade: number;
    unidade: string;
    unidadeCompra?: string | null;
    unidadesPorUnidadeCompra?: number | null;
  }[];
}) {
  const resumo = itens
    .map(
      (i) =>
        `${formatGroupedQuantity({
          quantity: i.quantidade,
          unit: i.unidade,
          purchaseUnit: i.unidadeCompra,
          unitsPerPurchaseUnit: i.unidadesPorUnidadeCompra,
        })} ${i.nome}`,
    )
    .join(" · ");

  return (
    <div className="etiqueta">
      <div className="flex justify-between gap-1 font-bold">
        <span className="truncate">
          {ordem != null ? `${ordem}. ` : ""}
          {cliente}
        </span>
        <span className="shrink-0">#{pedidoNumero}</span>
      </div>
      {endereco && <div className="truncate">{endereco}</div>}
      {dataEntrega && <div className="truncate font-medium">Entrega: {dataEntrega}</div>}
      <div className="line-clamp-2">{resumo}</div>
    </div>
  );
}
