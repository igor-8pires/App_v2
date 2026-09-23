import HomePage from "@/app/page";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { usersByRole } from "../fixtures/users";

jest.mock("@/lib/auth", () => ({ auth: jest.fn() }));
jest.mock("next/navigation", () => ({ redirect: jest.fn() }));

const mockedAuth = jest.mocked(auth);
const mockedRedirect = jest.mocked(redirect);

describe("pagina inicial", () => {
  beforeEach(() => {
    mockedRedirect.mockImplementation((path) => {
      throw new Error(`REDIRECT:${path}`);
    });
  });

  it.each([
    [usersByRole.ADMIN.role, "/dashboard"],
    [usersByRole.VENDEDOR.role, "/dashboard"],
    [usersByRole.ENTREGADOR.role, "/dashboard"],
  ])("redireciona %s para %s", async (role, path) => {
    mockedAuth.mockResolvedValue({ user: { role } } as never);

    await expect(HomePage()).rejects.toThrow(`REDIRECT:${path}`);
  });

  it("manda usuario sem sessao para login", async () => {
    mockedAuth.mockResolvedValue(null as never);

    await expect(HomePage()).rejects.toThrow("REDIRECT:/login");
  });
});