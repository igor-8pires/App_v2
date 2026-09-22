import { render, screen } from "@testing-library/react";
import ProdutosPage from "@/app/produtos/page";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { usersByRole } from "../fixtures/users";

jest.mock("@/lib/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: { product: { findMany: jest.fn() } },
}));
jest.mock("next/navigation", () => ({ redirect: jest.fn() }));
jest.mock("@/app/produtos/actions", () => ({
  toggleProductActiveAction: jest.fn(),
}));

const mockedAuth = jest.mocked(auth);
const mockedPrisma = jest.mocked(prisma);
const mockedRedirect = jest.mocked(redirect);

describe("pagina de produtos", () => {
  beforeEach(() => {
    mockedRedirect.mockImplementation((path) => {
      throw new Error(`REDIRECT:${path}`);
    });
  });

  it("redireciona entregador para entregas", async () => {
    mockedAuth.mockResolvedValue({ user: { role: usersByRole.ENTREGADOR.role } } as never);

    await expect(ProdutosPage({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      "REDIRECT:/entregas",
    );
    expect(mockedPrisma.product.findMany).not.toHaveBeenCalled();
  });

  it("renderiza produtos e mostra acao de novo produto para admin", async () => {
    mockedAuth.mockResolvedValue({ user: { role: usersByRole.ADMIN.role } } as never);
    mockedPrisma.product.findMany.mockResolvedValue([
      {
        id: "product-1",
        name: "Arroz",
        sku: "AR-001",
        costPrice: 12.5,
        active: true,
        category: { name: "Alimentos" },
      },
    ] as never);

    const page = await ProdutosPage({ searchParams: Promise.resolve({ q: "arroz" }) });
    render(page);

    expect(screen.getByRole("heading", { name: "Produtos" })).toBeInTheDocument();
    expect(screen.getByText("Arroz")).toBeInTheDocument();
    expect(screen.getByText("AR-001")).toBeInTheDocument();
    expect(screen.getByText("Alimentos")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Novo produto" })).toHaveAttribute(
      "href",
      "/produtos/novo",
    );
    expect(mockedPrisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { name: "asc" } }),
    );
  });
});