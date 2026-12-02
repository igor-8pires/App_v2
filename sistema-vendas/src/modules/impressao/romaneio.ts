export type ItemEntrega = {
  produtoId: string;
  produtoNome: string;
  unidade: string;
  unidadeCompra?: string | null;
  unidadesPorUnidadeCompra?: number | null;
  quantidade: number;
};

export type EntregaComItens = {
  id: string;
  /** posição na rota (1, 2, 3...) */
  ordem: number;
  pedidoNumero: string;
  dataEntrega?: string | null;
  cliente: { nome: string; endereco: string };
  itens: ItemEntrega[];
};

export type LinhaCarga = {
  nome: string;
  unidade: string;
  unidadeCompra?: string | null;
  unidadesPorUnidadeCompra?: number | null;
  quantidade: number;
};

/**
 * Soma os itens de todas as entregas (o que carregar) e
 * ordena as paradas pela ordem de entrega.
 */
export function montarRomaneio(entregas: EntregaComItens[]) {
  const totais = new Map<string, LinhaCarga>();

  for (const e of entregas) {
    for (const i of e.itens) {
      const atual = totais.get(i.produtoId);
      if (atual) {
        atual.quantidade += i.quantidade;
      } else {
        const linha: LinhaCarga = {
          nome: i.produtoNome,
          unidade: i.unidade,
          quantidade: i.quantidade,
        };
        if (i.unidadeCompra !== undefined) {
          linha.unidadeCompra = i.unidadeCompra;
        }
        if (i.unidadesPorUnidadeCompra !== undefined) {
          linha.unidadesPorUnidadeCompra = i.unidadesPorUnidadeCompra;
        }
        totais.set(i.produtoId, linha);
      }
    }
  }

  return {
    carga: [...totais.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    paradas: [...entregas].sort((a, b) => a.ordem - b.ordem),
  };
}
