import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PrintSheet } from "@/modules/impressao/PrintSheet";
import { RomaneioPrint } from "@/modules/impressao/RomaneioPrint";
import { EtiquetaEntrega } from "@/modules/impressao/EtiquetaEntrega";
import { numeroPedido } from "@/modules/impressao/format";
import { formatDeliveryDateTime } from "@/lib/delivery-date";
import type { EntregaComItens } from "@/modules/impressao/romaneio";

export default async function Page() {
  const session = await auth();
  if (!session?.user) return null;

  const { role, id: userId } = session.user;

  // VENDEDOR vê os próprios pedidos; ENTREGADOR a própria rota; ADMIN as rotas atribuídas.
  const entregas = await prisma.delivery.findMany({
    where: {
      status: { in: ["ASSIGNED", "OUT_FOR_DELIVERY"] },
      ...(role === "ENTREGADOR"
        ? { courierId: userId }
        : role === "ADMIN"
          ? { courierId: { not: null } }
          : { order: { sellerId: userId } }),
    },
    include: {
      order: {
        include: {
          customer: { include: { location: true } },
          items: { include: { product: true } },
        },
      },
    },
    orderBy: [{ assignedAt: "asc" }, { createdAt: "asc" }],
  });

  // O schema não tem campo de ordem de rota: a ordem é a de atribuição.
  const dados: EntregaComItens[] = entregas.map((e, idx) => ({
    id: e.id,
    ordem: idx + 1,
    pedidoNumero: numeroPedido(e.orderId),
    dataEntrega: formatDeliveryDateTime(e.order.deliveryDate),
    cliente: {
      nome: e.order.customer.name,
      endereco: [e.order.customer.address, e.order.customer.location.city]
        .filter(Boolean)
        .join(" · "),
    },
    itens: e.order.items.map((i) => ({
      produtoId: i.productId,
      produtoNome: i.product.name,
      unidade: i.product.unit,
      unidadeCompra: i.product.purchaseUnit,
      unidadesPorUnidadeCompra: i.product.unitsPerPurchaseUnit,
      quantidade: i.quantity,
    })),
  }));

  const entregadorLabel =
    role === "ENTREGADOR"
      ? (session.user.name ?? "")
      : role === "VENDEDOR"
        ? `Vendedor: ${session.user.name ?? ""}`
        : "Todos os entregadores";
  const dataHoje = new Date().toLocaleDateString("pt-BR");

  return (
    <PrintSheet
      pdf={{
        tipo: "romaneio",
        filename: `romaneio-${dataHoje.replaceAll("/", "-")}.pdf`,
        dados: {
          entregas: dados,
          entregador: entregadorLabel,
          data: dataHoje,
        },
      }}
      documento={
        <RomaneioPrint
          entregas={dados}
          entregador={entregadorLabel}
          data={dataHoje}
        />
      }
      etiquetas={dados.map((e) => (
        <EtiquetaEntrega
          key={e.id}
          ordem={e.ordem}
          pedidoNumero={e.pedidoNumero}
          cliente={e.cliente.nome}
          endereco={e.cliente.endereco}
          dataEntrega={e.dataEntrega}
          itens={e.itens.map((i) => ({
            nome: i.produtoNome,
            quantidade: i.quantidade,
            unidade: i.unidade,
            unidadeCompra: i.unidadeCompra,
            unidadesPorUnidadeCompra: i.unidadesPorUnidadeCompra,
          }))}
        />
      ))}
    />
  );
}
