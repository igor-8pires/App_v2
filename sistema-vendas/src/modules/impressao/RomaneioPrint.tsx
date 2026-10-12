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
    <div>
      <h1 className="text-lg font-bold">Relação de carga</h1>
      <p>
        {entregador} · {data}
      </p>
      <h2 className="mt-3 font-semibold">Carregar</h2>
      <table className="w-full border-collapse">
        <tbody>
          {carga.map((c) => (
            <tr key={`${c.nome}-${c.unidade}`} className="border-b">
              <td className="py-1">☐ {c.nome}</td>
              <td className="py-1 text-right font-mono">
                {c.quantidade} {c.unidade}
              </td>
            </tr>
          ))}
          {carga.length === 0 && (
            <tr>
              <td className="py-2">Nenhuma entrega pendente.</td>
            </tr>
          )}
        </tbody>
      </table>

      <h2 className="mt-3 font-semibold">Paradas</h2>
      {paradas.map((p) => (
        <div key={p.id} className="break-inside-avoid border-b py-1">
          <strong>
            {p.ordem}. {p.cliente.nome}
          </strong>{" "}
          <span className="text-xs">(#{p.pedidoNumero})</span>
          <div>{p.cliente.endereco}</div>
        </div>
      ))}
    </div>
  );
}
