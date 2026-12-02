import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PrintSheet } from "@/modules/impressao/PrintSheet";
import { PedidoPrint, type PedidoParaImpressao } from "@/modules/impressao/PedidoPrint";
import { EtiquetaEntrega } from "@/modules/impressao/EtiquetaEntrega";
import { numeroPedido } from "@/modules/impressao/format";
import { formatDeliveryDateTime } from "@/lib/delivery-date";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) return null;

  const { role, id: userId } = session.user;

  const pedido = await prisma.order.findFirst({
    where: {
      id,
      // VENDEDOR só os próprios; ENTREGADOR só pedidos das suas entregas; ADMIN todos
      ...(role === "VENDEDOR" ? { sellerId: userId } : {}),
      ...(role === "ENTREGADOR" ? { deliveries: { some: { courierId: userId } } } : {}),
    },
    include: {
      customer: { include: { location: true } },
      seller: true,
      items: { include: { product: true } },
    },
  });

  if (!pedido) notFound();

  // Valores vêm do banco (preço final já calculado no backend); a tela não recalcula.
  const dados: PedidoParaImpressao = {
    numero: numeroPedido(pedido.id),
    data: pedido.createdAt,
    dataEntrega: pedido.deliveryDate,
    tipo: pedido.status === "DRAFT" ? "ORCAMENTO" : "PEDIDO",
    cliente: {
      nome: pedido.customer.name,
      endereco: pedido.customer.address,
      cidade: pedido.customer.location.city,
      telefone: pedido.customer.phone,
    },
    vendedor: pedido.seller.name,
    itens: pedido.items.map((i) => ({
      nome: i.product.name,
      unidade: i.product.unit,
      quantidade: i.quantity,
      digitado:
        i.enteredUnit && i.enteredQuantity != null && i.enteredUnit !== i.product.unit
          ? `${i.enteredQuantity} ${i.enteredUnit}`
          : null,
      precoUnitario: i.unitPrice,
      total: i.total,
    })),
    subtotal: pedido.subtotal,
    desconto: pedido.discount,
    total: pedido.total,
    observacao: pedido.notes,
  };

  return (
    <PrintSheet
      pdf={{
        tipo: "pedido",
        filename: `pedido-${dados.numero}.pdf`,
        dados,
      }}
      documento={<PedidoPrint pedido={dados} />}
      etiquetas={
        <EtiquetaEntrega
          pedidoNumero={dados.numero}
          cliente={dados.cliente.nome}
          endereco={dados.cliente.endereco}
          dataEntrega={formatDeliveryDateTime(pedido.deliveryDate)}
          itens={dados.itens.map((i) => ({
            nome: i.nome,
            quantidade: i.quantidade,
            unidade: i.unidade,
          }))}
        />
      }
    />
  );
}
