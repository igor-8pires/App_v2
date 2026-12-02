import { montarRomaneio, type EntregaComItens } from "@/modules/impressao/romaneio";
import { numeroPedido } from "@/modules/impressao/format";
import { formatGroupedQuantity } from "@/lib/stock-unit";

const entregas: EntregaComItens[] = [
  {
    id: "e2",
    ordem: 2,
    pedidoNumero: "000102",
    cliente: { nome: "Bruna", endereco: "Rua B, 20" },
    itens: [
      { produtoId: "p1", produtoNome: "Arroz 5kg", unidade: "UN", quantidade: 3 },
      { produtoId: "p2", produtoNome: "Feijão 1kg", unidade: "UN", quantidade: 4 },
    ],
  },
  {
    id: "e1",
    ordem: 1,
    pedidoNumero: "000101",
    cliente: { nome: "Ana", endereco: "Rua A, 10" },
    itens: [{ produtoId: "p1", produtoNome: "Arroz 5kg", unidade: "UN", quantidade: 2 }],
  },
];

describe("montarRomaneio", () => {
  it("soma as quantidades por produto", () => {
    const { carga } = montarRomaneio(entregas);
    expect(carga).toEqual([
      { nome: "Arroz 5kg", unidade: "UN", quantidade: 5 },
      { nome: "Feijão 1kg", unidade: "UN", quantidade: 4 },
    ]);
  });

  it("ordena as paradas pela ordem de entrega", () => {
    const { paradas } = montarRomaneio(entregas);
    expect(paradas.map((p) => p.id)).toEqual(["e1", "e2"]);
  });

  it("não altera o array original", () => {
    const copia = [...entregas];
    montarRomaneio(entregas);
    expect(entregas).toEqual(copia);
  });

  it("lida com lista vazia", () => {
    expect(montarRomaneio([])).toEqual({ carga: [], paradas: [] });
  });

  it("preserva unidade de compra e fator de conversão na carga", () => {
    const { carga } = montarRomaneio([
      {
        id: "e1",
        ordem: 1,
        pedidoNumero: "000101",
        cliente: { nome: "Teste", endereco: "Rua A, 10" },
        itens: [
          {
            produtoId: "p1",
            produtoNome: "teste",
            unidade: "UN",
            unidadeCompra: "CX c/12",
            unidadesPorUnidadeCompra: 12,
            quantidade: 141,
          },
        ],
      },
    ]);

    expect(carga).toEqual([
      {
        nome: "teste",
        unidade: "UN",
        unidadeCompra: "CX c/12",
        unidadesPorUnidadeCompra: 12,
        quantidade: 141,
      },
    ]);
    expect(
      formatGroupedQuantity({
        quantity: carga[0].quantidade,
        unit: carga[0].unidade,
        purchaseUnit: carga[0].unidadeCompra,
        unitsPerPurchaseUnit: carga[0].unidadesPorUnidadeCompra,
      }),
    ).toBe("11 CX c/12 + 9 UN");
  });
});

describe("numeroPedido", () => {
  it("usa os 6 últimos caracteres do id em maiúsculas", () => {
    expect(numeroPedido("clx1234567890abcdef")).toBe("ABCDEF");
  });
});
