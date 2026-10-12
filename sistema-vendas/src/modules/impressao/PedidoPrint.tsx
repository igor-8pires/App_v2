import { brl, dataBr } from "./format";

export type PedidoParaImpressao = {
  numero: string;
  data: Date | string;
  cliente: { nome: string; endereco?: string | null; telefone?: string | null };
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

export function PedidoPrint({ pedido }: { pedido: PedidoParaImpressao }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h1 className="text-lg font-bold">Pedido #{pedido.numero}</h1>
        <span>{dataBr(pedido.data)}</span>
      </div>

      <div className="mt-2">
        <strong>{pedido.cliente.nome}</strong>
        {pedido.cliente.endereco && <div>{pedido.cliente.endereco}</div>}
        {pedido.cliente.telefone && <div>{pedido.cliente.telefone}</div>}
        {pedido.vendedor && <div className="text-xs">Vendedor: {pedido.vendedor}</div>}
      </div>

      <table className="mt-3 w-full border-collapse">
        <thead>
          <tr className="border-b text-left">
            <th className="py-1">Item</th>
            <th className="py-1 text-right">Qtd</th>
            <th className="py-1 text-right">Unit.</th>
            <th className="py-1 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {pedido.itens.map((i, idx) => (
            <tr key={idx} className="break-inside-avoid border-b">
              <td className="py-1">{i.nome}</td>
              <td className="py-1 text-right">
                {i.quantidade} {i.unidade}
                {i.digitado && <div className="text-xs">({i.digitado})</div>}
              </td>
              <td className="py-1 text-right">{brl(i.precoUnitario)}</td>
              <td className="py-1 text-right">{brl(i.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          {pedido.desconto > 0 && (
            <>
              <tr>
                <td colSpan={3} className="pt-2 text-right">Subtotal</td>
                <td className="pt-2 text-right">{brl(pedido.subtotal)}</td>
              </tr>
              <tr>
                <td colSpan={3} className="text-right">Desconto</td>
                <td className="text-right">- {brl(pedido.desconto)}</td>
              </tr>
            </>
          )}
          <tr>
            <td colSpan={3} className="pt-2 text-right font-bold">Total</td>
            <td className="pt-2 text-right font-bold">{brl(pedido.total)}</td>
          </tr>
        </tfoot>
      </table>

      {pedido.observacao && <p className="mt-3 text-sm">Obs.: {pedido.observacao}</p>}
    </div>
  );
}
