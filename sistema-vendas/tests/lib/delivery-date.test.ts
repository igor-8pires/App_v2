import {
  formatDeliveryDate,
  formatDeliveryDateTime,
  formatDeliveryTime,
  parseDeliveryDate,
} from "@/lib/delivery-date";

describe("delivery-date helper", () => {
  it("retorna null para valores vazios ou nulos", () => {
    expect(parseDeliveryDate(undefined)).toEqual({ ok: true, date: null });
    expect(parseDeliveryDate(null)).toEqual({ ok: true, date: null });
    expect(parseDeliveryDate("   ")).toEqual({ ok: true, date: null });
    expect(formatDeliveryDate(null)).toBeNull();
    expect(formatDeliveryTime(null)).toBeNull();
    expect(formatDeliveryDateTime(null)).toBeNull();
    expect(formatDeliveryDateTime(undefined)).toBeNull();
  });

  it("interpreta datetime-local no fuso de Sao Paulo (-03:00)", () => {
    const result = parseDeliveryDate("2026-12-10T14:30");
    expect(result.ok).toBe(true);
    if (!result.ok || !result.date) throw new Error("Data esperada");

    expect(result.date.toISOString()).toBe("2026-12-10T17:30:00.000Z");
    expect(formatDeliveryDate(result.date)).toBe("10/12/2026");
    expect(formatDeliveryTime(result.date)).toBe("14:30");
    expect(formatDeliveryDateTime(result.date)).toMatch(/10\/12\/2026.*14:30/);
  });

  it("aceita string ISO com offset ou Z", () => {
    const result = parseDeliveryDate("2026-12-10T17:30:00.000Z");
    expect(result.ok).toBe(true);
    if (!result.ok || !result.date) throw new Error("Data esperada");

    expect(formatDeliveryDateTime("2026-12-10T17:30:00.000Z")).toMatch(
      /10\/12\/2026.*14:30/,
    );
  });

  it("rejeita datas ou horarios invalidos", () => {
    expect(parseDeliveryDate("2026-02-30T10:00")).toEqual({
      ok: false,
      error: "Data e horário de entrega inválidos.",
    });
    expect(parseDeliveryDate("2026-12-10T25:00")).toEqual({
      ok: false,
      error: "Data e horário de entrega inválidos.",
    });
    expect(parseDeliveryDate("data-invalida")).toEqual({
      ok: false,
      error: "Data e horário de entrega inválidos.",
    });
  });
});
