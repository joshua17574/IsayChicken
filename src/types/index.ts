import type {
  ExpenseCategory,
  InventoryAction,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
  ProductType,
  ProductUnit,
  PurchaseStatus,
  Role,
} from "@/lib/constants";

export type SerializedUser = {
  id: string;
  name: string;
  username: string;
  role: Role;
  active: boolean;
  branchId: string;
  allowedBranchIds: string[];
  createdAt: string;
};

export type BusinessOverviewData = {
  totalCustomers: number;
  totalSuppliers: number;
  totalSales: number;
  totalDeliveries: number;
  totalPayments: number;
  receivables: number;
  today: {
    sales: number;
    deliveries: number;
    payments: number;
  };
  thisMonth: {
    sales: number;
    deliveries: number;
    payments: number;
  };
};

export type BusinessOverviewSectionKey =
  | "customers"
  | "suppliers"
  | "sales"
  | "deliveries"
  | "payments"
  | "receivables";

export type SerializedCategory = {
  id: string;
  name: string;
  description?: string;
  active: boolean;
};

export type SerializedProduct = {
  id: string;
  name: string;
  productCode: string;
  category: string;
  categoryId?: string | null;
  productType: ProductType;
  unit: ProductUnit;
  isRawMaterial: boolean;
  isFinishedGood: boolean;
  price: number;
  cost: number;
  stock: number;
  lowStockAlert: number;
  imageUrl?: string;
  available: boolean;
  description?: string;
  branchId: string;
};

export type SerializedSupplier = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  createdAt: string;
};

export type CustomerType = "Outlet" | "Sale" | "Credit";

export type SerializedCustomer = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  type: CustomerType;
  notes?: string;
  totalOrders: number;
  totalBodegaSales: number;
  totalSpent: number;
  createdAt: string;
};

export type SerializedOrderItem = {
  productId: string;
  name: string;
  category?: string;
  price: number;
  cost: number;
  quantity: number;
  note?: string;
  discount: number;
  subtotal: number;
};

export type SerializedSplitPayment = {
  method: PaymentMethod;
  amount: number;
};

export type SerializedOrder = {
  id: string;
  orderNumber: string;
  clientOrderId?: string;
  items: SerializedOrderItem[];
  customerName?: string;
  customerId?: string | null;
  tableNumber?: string;
  orderType: OrderType;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  splitPayments?: SerializedSplitPayment[];
  amountReceived?: number;
  change?: number;
  subtotal: number;
  discount: number;
  tax: number;
  taxPercent: number;
  total: number;
  cashierId?: string | null;
  cashierName?: string;
  notes?: string;
  branchId: string;
  createdAt: string;
  updatedAt: string;
};

export type SerializedInventoryLog = {
  id: string;
  productId: string;
  productName: string;
  action: InventoryAction;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason?: string;
  userId?: string | null;
  userName?: string;
  branchId: string;
  createdAt: string;
};

export type SerializedPurchaseItem = {
  productId: string | null;
  productCode: string;
  name: string;
  unit: ProductUnit;
  orderedQuantity: number;
  receivedQuantity: number;
  varianceQuantity: number;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  subtotal: number;
};

export type SerializedPurchaseBatch = {
  id: string;
  date: string;
  supplierId: string | null;
  supplierName: string;
  drNumber: string;
  status: PurchaseStatus;
  receivedDate: string | null;
  receivedById: string | null;
  receivedByName: string;
  items: SerializedPurchaseItem[];
  totalItems: number;
  totalAmount: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type SerializedDeliveryItem = {
  productId: string | null;
  productCode: string;
  name: string;
  unit: ProductUnit;
  orderedQuantity: number;
  receivedQuantity: number;
  varianceQuantity: number;
  unitCost: number;
  subtotal: number;
};

export type SerializedDelivery = {
  id: string;
  supplierId: string | null;
  supplierName: string;
  deliveryCode: string;
  receiptNumber: string;
  drNumber: string;
  status: PurchaseStatus;
  receivedDate: string | null;
  receivedById: string | null;
  receivedByName: string;
  items: SerializedDeliveryItem[];
  totalBags: number;
  totalKilos: number;
  totalPieces: number;
  totalAmount: number;
  deliveryDate: string;
  remarks: string;
  createdAt: string;
  updatedAt: string;
};

export type SerializedSliceRecordOutput = {
  productId: string | null;
  productName: string;
  quantityProduced: number;
  unit: ProductUnit;
  costPerUnit: number;
};

export type SerializedSliceRecord = {
  id: string;
  productionNumber: string;
  mainProductId: string | null;
  mainProductName: string;
  slicedProductId: string | null;
  slicedProductName: string;
  quantityToSlice: number;
  actualSlicedPcs: number;
  standardPacking: number;
  actualPacks: number;
  variance: number;
  kilos: number;
  bags: number;
  butal: number;
  rawUnitCost: number;
  rawTotalCost: number;
  marinadeCost: number;
  packagingCost: number;
  laborCost: number;
  otherCost: number;
  totalProductionCost: number;
  costPerUnit: number;
  outputs: SerializedSliceRecordOutput[];
  slicingDate: string;
  createdAt: string;
  updatedAt: string;
};

export type SerializedSliceDailySummary = {
  date: string;
  slicedProductId: string | null;
  slicedProductName: string;
  totalQuantityToSlice: number;
  totalActualSlicedPcs: number;
  totalActualPacks: number;
  totalVariance: number;
  totalKilos: number;
  totalBags: number;
};

export type SerializedStandardPack = {
  id: string;
  wholeChickenId: string | null;
  wholeChickenName: string;
  productId: string | null;
  productName: string;
  standardPacking: number;
  standardSlice: number;
  chickenSizeType: string;
  createdAt: string;
  updatedAt: string;
};

export type SaleSource = "whole" | "bodega" | "grocery";

export type SerializedSaleItem = {
  productId: string | null;
  productName: string;
  category: string;
  quantity: number;
  price: number;
  cost: number;
  lineTotal: number;
  lineCost: number;
  remarks?: string;
};

export type SerializedSale = {
  id: string;
  receiptNumber: string;
  saleDate: string;
  customerId: string | null;
  customerName: string;
  source: SaleSource;
  items: SerializedSaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  cashierId: string | null;
  cashierName: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type SerializedSaleLine = {
  saleId: string;
  receiptNumber: string;
  saleDate: string;
  customerName: string;
  source: SaleSource;
  category: string;
  productName: string;
  quantity: number;
  price: number;
  lineTotal: number;
  remarks: string;
};

export type SerializedCustomerPayment = {
  id: string;
  customerId: string | null;
  customerName: string;
  paymentDate: string;
  amount: number;
  referenceNo: string;
  receiptImageUrl: string;
  remarks: string;
  cashierId: string | null;
  cashierName: string;
  createdAt: string;
  updatedAt: string;
};

export type CustomerPaymentSummaryType = "All" | "Outlet" | "Sale" | "Credit";

export type SerializedCustomerPaymentSummary = {
  customerId: string;
  customerName: string;
  customerType: CustomerType;
  totalSales: number;
  totalPaid: number;
  balance: number;
  totalPacks: number;
};

export type SerializedStockMovementRow = {
  productId: string;
  productName: string;
  category: string;
  inPcs: number;
  inBags: number;
  inKilos: number;
  outQty: number;
  currentStock: number;
  price: number;
  lastUpdated: string;
  createdAt: string;
};

export type StockMovementFilter = {
  search?: string;
  startDate?: string;
  endDate?: string;
};

export type SerializedExpenseBodega = {
  id: string;
  name: string;
  category: ExpenseCategory;
  expenseDate: string;
  amount: number;
  remarks: string;
  cashierId: string | null;
  cashierName: string;
  createdAt: string;
  updatedAt: string;
};

export type ExpenseBodegaFilter = {
  search?: string;
  category?: ExpenseCategory | "";
  startDate?: string;
  endDate?: string;
};

export type SerializedRecipeIngredient = {
  productId: string | null;
  productName: string;
  quantity: number;
  unit: ProductUnit;
  unitCost: number;
};

export type SerializedRecipe = {
  id: string;
  name: string;
  description: string;
  outputProductId: string | null;
  outputProductName: string;
  outputUnit: ProductUnit;
  batchYield: number;
  ingredients: SerializedRecipeIngredient[];
  active: boolean;
  branchId: string;
  // Live (computed) cost numbers based on the current cost of each ingredient.
  totalBatchCost: number;
  costPerOutputUnit: number;
  createdAt: string;
  updatedAt: string;
};

export type SerializedProductionRunIngredient = {
  productId: string | null;
  productName: string;
  quantity: number;
  unit: ProductUnit;
  unitCost: number;
  totalCost: number;
};

export type SerializedProductionRun = {
  id: string;
  runNumber: string;
  recipeId: string | null;
  recipeName: string;
  outputProductId: string | null;
  outputProductName: string;
  outputUnit: ProductUnit;
  batches: number;
  yieldQuantity: number;
  ingredients: SerializedProductionRunIngredient[];
  totalCost: number;
  costPerOutputUnit: number;
  runDate: string;
  cashierId: string | null;
  cashierName: string;
  branchId: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type SerializedSettings = {
  businessName: string;
  address: string;
  phone: string;
  currencySymbol: string;
  taxPercent: number;
  lowStockDefault: number;
  receiptFooter: string;
  paymentMethods: {
    cash: boolean;
    gcash: boolean;
    card: boolean;
    split: boolean;
  };
};
