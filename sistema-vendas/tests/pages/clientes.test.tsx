import { render, screen } from "@testing-library/react";
import ClientesPage from "@/app/clientes/page";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { usersByRole } from "../fixtures/users";

jest.mock("@/lib/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: { customer: { findMany: jest.fn() } },
}));
jest.mock("next/navigation", () => ({ redirect: jest.fn() }));

const mockedAuth = jest.mocked(auth);
const mockedPrisma = jest.mocked(prisma);

describe("pagina de clientes", () => {
  it("renderiza cliente, localidade e link de edicao", async () => {
    mockedAuth.mockResolvedValue({ user: { role: usersByRole.VENDEDOR.role } } as never);
    mockedPrisma.customer.findMany.mockResolvedValue([
      {
        id: "customer-1",
        name: "Maria Silva",
        document: "123.456.789-00",
        phone: "11999999999",
        location: { city: "Sao Paulo", state: "SP" },
      },
    ] as never);

    const page = await ClientesPage({ searchParams: Promise.resolve({ q: "Maria" }) });
    render(page);

    expect(screen.getByRole("heading", { name: "Clientes" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Maria Silva" })).toHaveAttribute(
      "href",
      "/clientes/customer-1",
    );
    expect(screen.getByText("Sao Paulo - SP")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Editar" })).toHaveAttribute(
      "href",
      "/clientes/customer-1/editar",
    );
    expect(mockedPrisma.customer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { name: "asc" } }),
    );
  });

  it("exibe estado vazio quando nao ha clientes", async () => {
    mockedAuth.mockResolvedValue({ user: { role: usersByRole.ADMIN.role } } as never);
    mockedPrisma.customer.findMany.mockResolvedValue([]);

    const page = await ClientesPage({ searchParams: Promise.resolve({}) });
    render(page);

    expect(screen.getByText("Nenhum cliente encontrado.")).toBeInTheDocument();
  });
});