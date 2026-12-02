export const DELIVERY_TIME_ZONE = "America/Sao_Paulo";

export type ParsedDeliveryDate =
  | { ok: true; date: Date | null }
  | { ok: false; error: string };

const LOCAL_DATE_TIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * Converte uma string de data/horário (ex.: `YYYY-MM-DDTHH:mm` de `<input type="datetime-local">`
 * no fuso `America/Sao_Paulo`, ou ISO com offset/Z) em `Date | null`.
 */
export function parseDeliveryDate(value?: string | null): ParsedDeliveryDate {
  if (!value || !value.trim()) {
    return { ok: true, date: null };
  }

  const trimmed = value.trim();
  const localMatch = LOCAL_DATE_TIME_REGEX.exec(trimmed);

  if (localMatch) {
    const [, yearStr, monthStr, dayStr, hourStr, minuteStr, secondStr = "00"] =
      localMatch;
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);
    const hour = Number(hourStr);
    const minute = Number(minuteStr);
    const second = Number(secondStr);

    const utcCheck = new Date(Date.UTC(year, month - 1, day));
    const isValidCalendarDate =
      utcCheck.getUTCFullYear() === year &&
      utcCheck.getUTCMonth() === month - 1 &&
      utcCheck.getUTCDate() === day;

    if (
      !isValidCalendarDate ||
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59 ||
      second < 0 ||
      second > 59
    ) {
      return { ok: false, error: "Data e horário de entrega inválidos." };
    }

    const parsed = new Date(
      `${yearStr}-${monthStr}-${dayStr}T${hourStr}:${minuteStr}:${secondStr}-03:00`,
    );
    if (Number.isNaN(parsed.getTime())) {
      return { ok: false, error: "Data e horário de entrega inválidos." };
    }

    return { ok: true, date: parsed };
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false, error: "Data e horário de entrega inválidos." };
  }

  return { ok: true, date: parsed };
}

function toValidDate(value?: Date | string | null): Date | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string") {
    const parsed = parseDeliveryDate(value);
    if (!parsed.ok || !parsed.date) return null;
    return parsed.date;
  }

  return Number.isNaN(value.getTime()) ? null : value;
}

/**
 * Formata apenas a data de entrega no padrão pt-BR (DD/MM/AAAA)
 * no fuso `America/Sao_Paulo`.
 */
export function formatDeliveryDate(
  value?: Date | string | null,
): string | null {
  const date = toValidDate(value);
  if (!date) return null;

  return date.toLocaleDateString("pt-BR", {
    timeZone: DELIVERY_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/**
 * Formata apenas o horário de entrega no padrão pt-BR (HH:mm)
 * no fuso `America/Sao_Paulo`.
 */
export function formatDeliveryTime(
  value?: Date | string | null,
): string | null {
  const date = toValidDate(value);
  if (!date) return null;

  return date.toLocaleTimeString("pt-BR", {
    timeZone: DELIVERY_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Formata uma data/horário de entrega no padrão pt-BR (DD/MM/AAAA, HH:mm)
 * no fuso `America/Sao_Paulo`.
 */
export function formatDeliveryDateTime(
  value?: Date | string | null,
): string | null {
  const date = toValidDate(value);
  if (!date) return null;

  return date.toLocaleString("pt-BR", {
    timeZone: DELIVERY_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
