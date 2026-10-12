export function EtiquetaEntrega({
  ordem,
  pedidoNumero,
  cliente,
  endereco,
  itens,
}: {
  ordem?: number;
  pedidoNumero: string;
  cliente: string;
  endereco?: string | null;
  itens: { nome: string; quantidade: number; unidade: string }[];
}) {
  const resumo = itens.map((i) => `${i.quantidade}${i.unidade} ${i.nome}`).join(" · ");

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
      <div className="line-clamp-2">{resumo}</div>
    </div>
  );
}
