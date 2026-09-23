import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import LoginPage from "@/app/login/page";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

jest.mock("next-auth/react", () => ({ signIn: jest.fn() }));
jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));

const mockedSignIn = jest.mocked(signIn);
const mockedUseRouter = jest.mocked(useRouter);

describe("pagina de login", () => {
  const push = jest.fn();
  const refresh = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseRouter.mockReturnValue({ push, refresh } as never);
    window.history.replaceState({}, "", "/login");
  });

  it("exibe erro quando as credenciais sao invalidas", async () => {
    mockedSignIn.mockResolvedValue({ error: "CredentialsSignin" } as never);
    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "errada" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => expect(screen.getByText("Email ou senha inválidos.")).toBeInTheDocument());
    expect(push).not.toHaveBeenCalled();
  });

  it("exibe erro quando o servidor rejeita o login", async () => {
    mockedSignIn.mockRejectedValue(new Error("unexpected response"));
    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "correta" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() =>
      expect(
        screen.getByText("Não foi possível concluir o login. Tente novamente."),
      ).toBeInTheDocument(),
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("redireciona para a pagina solicitada apos login bem-sucedido", async () => {
    mockedSignIn.mockResolvedValue({ error: null } as never);
    window.history.replaceState(
      {},
      "",
      "/login?callbackUrl=%2Fpedidos%2Fnovo",
    );
    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "correta" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/pedidos/novo"));
    expect(refresh).toHaveBeenCalled();
  });
});