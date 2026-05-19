export type { DateRangeFilter } from "@/server/profit/shared";
export {
  getBodegaProfitReport,
  type BodegaProfitDay,
  type BodegaProfitReport,
} from "@/server/profit/bodega";
export {
  getProductsProfitReport,
  type ProductProfitRow,
  type ProductsProfitReport,
} from "@/server/profit/products";
export {
  getIncomeStatement,
  type IncomeStatementReport,
} from "@/server/profit/income-statement";
export {
  getComprehensiveIncomeStatement,
  type ComprehensiveIncomeCategoryRow,
  type ComprehensiveIncomeExpenseRow,
  type ComprehensiveIncomeReport,
  type ComprehensiveIncomeWeekRow,
} from "@/server/profit/comprehensive";
export {
  getPriceAnalystReport,
  type PriceAnalystRow,
  type PriceAnalystReport,
} from "@/server/profit/price-analyst";
