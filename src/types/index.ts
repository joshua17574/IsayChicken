import type {
  InventoryAction,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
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
  category: string;
  categoryId?: string | null;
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
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

export type SerializedPurchaseBatch = {
  id: string;
  date: string;
  items: SerializedPurchaseItem[];
  totalItems: number;
  totalAmount: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type SerializedDelivery = {
  id: string;
  supplierId: string | null;
  supplierName: string;
  deliveryCode: string;
  receiptNumber: string;
  totalBags: number;
  totalKilos: number;
  totalPieces: number;
  totalAmount: number;
  deliveryDate: string;
  remarks: string;
  createdAt: string;
  updatedAt: string;
};

export type SerializedSliceRecord = {
  id: string;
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
  lineTotal: number;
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
  startDate?: string;
  endDate?: string;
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
