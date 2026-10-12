export const brl = (valor: number) =>
  valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const dataBr = (d: Date | string) =>
  new Date(d).toLocaleDateString("pt-BR");

/** O Order só tem id (cuid); usamos os 6 últimos caracteres como número curto. */
export const numeroPedido = (id: string) => id.slice(-6).toUpperCase();
