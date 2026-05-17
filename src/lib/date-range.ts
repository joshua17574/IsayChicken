/**
 * Shared date-range utilities for server aggregations.
 *
 * The system stores most "date-only" fields (saleDate, deliveryDate,
 * expenseDate) as UTC midnight on the chosen date, so filters compare against
 * the same UTC representation. The user-facing "today" anchor uses the
 * Asia/Manila timezone — the operating timezone of the business.
 */

export const BUSINESS_TIMEZONE = "Asia/Manila";

export function todayInTimezone(timezone: string = BUSINESS_TIMEZONE): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(
    new Date(),
  );
}

export function toUtcDateRange(
  startDate: string,
  endDate: string,
): { $gte: Date; $lte: Date } {
  return {
    $gte: new Date(`${startDate}T00:00:00.000Z`),
    $lte: new Date(`${endDate}T23:59:59.999Z`),
  };
}
