import { render, screen } from "@testing-library/react";
import { PaymentPanel } from "@/modules/payments/payment-panel";

jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: jest.fn() }) }));
jest.mock("@/modules/payments/actions", () => ({
  approvePaymentTermsAction: jest.fn(),
  recordPaymentAction: jest.fn(),
}));

describe("histórico de pagamentos", () => {
  it("mostra cliente, data e responsável pelo recebimento", () => {
    render(
      <PaymentPanel
        orderId="order-1"
        customerName="Mercado Central"
        total={100}
        payments={[
          {
            id: "payment-1",
            method: "PIX",
            amount: 40,
            paidAt: new Date("2026-10-05T15:30:00.000Z"),
            createdAt: new Date("2026-10-05T15:30:00.000Z"),
            recordedBy: { name: "Ana Entregadora" },
          },
        ]}
        isAdmin={false}
        canRecord={false}
        showHistory
        termsApprovedAt={null}
        dueAt={null}
      />,
    );

    expect(screen.getByText("Cliente: Mercado Central")).toBeInTheDocument();
    expect(screen.getByText(/Recebido em/)).toBeInTheDocument();
    expect(screen.getByText(/Registrado por: Ana Entregadora/)).toBeInTheDocument();
    expect(screen.getByText("R$ 40,00")).toBeInTheDocument();
  });
});