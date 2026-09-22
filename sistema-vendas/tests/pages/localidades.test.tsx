import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import LocalidadesPage from "@/app/localidades/page";
import { createLocation, getLocationsPageData } from "@/modules/locations/actions";
import { setBasePrice } from "@/modules/pricing/actions";

jest.mock("@/modules/locations/actions", () => ({
  createLocation: jest.fn(),
  getLocationsPageData: jest.fn(),
}));
jest.mock("@/modules/pricing/actions", () => ({ setBasePrice: jest.fn() }));

const mockedCreateLocation = jest.mocked(createLocation);
const mockedGetLocationsPageData = jest.mocked(getLocationsPageData);
const mockedSetBasePrice = jest.mocked(setBasePrice);

describe("pagina de localidades", () => {
  const location = {
    id: "location-1",
    name: "Centro",
    city: "Sao Paulo",
    state: "SP",
    zipCode: "01000-000",
    active: true,
  };
  const product = { id: "product-1", name: "Arroz", costPrice: 12.5 };

  beforeEach(() => {
    mockedGetLocationsPageData.mockResolvedValue({
      locations: [location],
      products: [product],
      basePrices: [],
    });
    mockedSetBasePrice.mockResolvedValue({
      success: true,
      data: { id: "base-price-1" },
    } as never);
  });

  it("exibe localidades e permite alternar para precos base", async () => {
    render(
      <LocalidadesPage
        initialLocations={[location]}
        productsList={[product]}
      />,
    );

    expect(screen.getByText("Centro")).toBeInTheDocument();
    expect(screen.getByText("Sao Paulo - SP")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Preço Base \/ Custos/ }));

    await waitFor(() => {
      expect(screen.getByText("Definir Preço Base")).toBeInTheDocument();
    });
    expect(screen.getByText("Nenhum preço base cadastrado ainda.")).toBeInTheDocument();
  });

  it("salva preco base com produto e localidade selecionados", async () => {
    render(<LocalidadesPage initialLocations={[location]} productsList={[product]} />);
    fireEvent.click(screen.getByRole("button", { name: /Preço Base \/ Custos/ }));

    const selects = screen.getAllByRole("combobox");
    fireEvent.change(selects[0], { target: { value: "product-1" } });
    fireEvent.change(selects[1], { target: { value: "location-1" } });
    fireEvent.change(screen.getByPlaceholderText("0.00"), {
      target: { value: "15.75" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar Preço Base" }));

    await waitFor(() => {
      expect(mockedSetBasePrice).toHaveBeenCalledWith({
        productId: "product-1",
        locationId: "location-1",
        price: 15.75,
      });
    });
    expect(await screen.findByText("Preço base salvo com sucesso!")).toBeInTheDocument();
    expect(mockedCreateLocation).not.toHaveBeenCalled();
  });
});