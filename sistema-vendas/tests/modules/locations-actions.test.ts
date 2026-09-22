import { createLocation } from "@/modules/locations/actions";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { usersByRole } from "../fixtures/users";

jest.mock("@/lib/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: { location: { create: jest.fn() } },
}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

const mockedAuth = jest.mocked(auth);
const mockedPrisma = jest.mocked(prisma);

describe("actions de localidades", () => {
  it("bloqueia usuario sem permissao de administrador", async () => {
    mockedAuth.mockResolvedValue({ user: { role: usersByRole.VENDEDOR.role } } as never);

    await expect(
      createLocation({ name: "Centro", city: "Sao Paulo", state: "SP" }),
    ).resolves.toEqual({
      success: false,
      error: "Acesso negado. Apenas ADMINs podem cadastrar localidades.",
    });
    expect(mockedPrisma.location.create).not.toHaveBeenCalled();
  });

  it("valida dados e normaliza a UF antes de salvar", async () => {
    mockedAuth.mockResolvedValue({ user: { role: usersByRole.ADMIN.role } } as never);
    mockedPrisma.location.create.mockResolvedValue({ id: "loc-1" } as never);

    await expect(
      createLocation({
        name: "Centro",
        city: "Sao Paulo",
        state: "sp",
        zipCode: "01000-000",
      }),
    ).resolves.toMatchObject({ success: true, data: { id: "loc-1" } });

    expect(mockedPrisma.location.create).toHaveBeenCalledWith({
      data: {
        name: "Centro",
        city: "Sao Paulo",
        state: "SP",
        zipCode: "01000-000",
        active: true,
      },
    });
  });
});