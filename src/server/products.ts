export type {
  ProductDeleteResult,
  ProductFormInput,
  ProductListResult,
  ProductMutationResult,
  ProductStockMutationResult,
} from "@/server/products-shared";
export {
  getProduct,
  listAvailableProducts,
  listProductCategoryNames,
  listProductsPaged,
} from "@/server/products-query";
export {
  createProduct,
  deleteProduct,
  updateProduct,
} from "@/server/products-mutations";
export {
  addBodegaStock,
  adjustStock,
  stockInProduct,
} from "@/server/products-stock";
