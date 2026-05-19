export type DateRangeFilter = {
  startDate: string;
  endDate: string;
};

export function isValidDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}
