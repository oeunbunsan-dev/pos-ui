import { apiInstance } from "../core"

export type ItemSearchField = "all" | "name" | "upc" | "category"

export interface ItemListParams {
  search?: string
  field?: ItemSearchField
  category?: string
  page?: number
  limit?: number
}

export interface ItemApiRecord {
  id: string
  name: string
  upc?: string | null
  categoryFullPath: string
  costPrice: number | string
  sellingPrice: number | string
  quantity: number | null
  imageUrl?: string | null
  isKit?: boolean
}

export interface ItemInput {
  name: string
  upc?: string
  categoryFullPath: string
  costPrice: number
  sellingPrice: number
  quantity: number | null
}

export interface ItemListResponse {
  data: ItemApiRecord[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export type ItemCategoryInput = Record<string, unknown>

class ItemService {
  listItems = async (
    params: ItemListParams = {},
  ): Promise<ItemListResponse> => {
    const response = await apiInstance.get<ItemListResponse>("/items", {
      params,
    })
    return response.data
  }

  createItem = async (itemData: ItemInput): Promise<ItemApiRecord> => {
    const response = await apiInstance.post<ItemApiRecord>("/items", itemData)
    return response.data
  }

  getItemById = async (itemId: string): Promise<ItemApiRecord> => {
    const response = await apiInstance.get<ItemApiRecord>(`/items/${itemId}`)
    return response.data
  }

  updateItem = async (
    itemId: string,
    itemData: Partial<ItemInput>,
  ): Promise<ItemApiRecord> => {
    const response = await apiInstance.patch<ItemApiRecord>(
      `/items/${itemId}`,
      itemData,
    )
    return response.data
  }

  deleteItem = async (itemId: string): Promise<void> => {
    await apiInstance.delete(`/items/${itemId}`)
  }

  bulkDeleteItems = async (itemIds: string[]): Promise<void> => {
    await apiInstance.post("/items/bulk-delete", { ids: itemIds })
  }

  duplicateItem = async (itemId: string): Promise<ItemApiRecord> => {
    const response = await apiInstance.post<ItemApiRecord>(
      `/items/${itemId}/duplicate`,
    )
    return response.data
  }

  listItemCategories = async (): Promise<unknown> => {
    const response = await apiInstance.get<unknown>("/categories")
    return response.data
  }

  createItemCategory = async (
    categoryData: ItemCategoryInput,
  ): Promise<unknown> => {
    const response = await apiInstance.post<unknown>(
      "/categories",
      categoryData,
    )
    return response.data
  }

  getItemCategoryById = async (categoryId: string): Promise<unknown> => {
    const response = await apiInstance.get<unknown>(
      `/categories/${categoryId}`,
    )
    return response.data
  }

  updateItemCategory = async (
    categoryId: string,
    categoryData: ItemCategoryInput,
  ): Promise<unknown> => {
    const response = await apiInstance.patch<unknown>(
      `/categories/${categoryId}`,
      categoryData,
    )
    return response.data
  }

  deleteItemCategory = async (categoryId: string): Promise<void> => {
    await apiInstance.delete(`/categories/${categoryId}`)
  }
}

export const itemService = new ItemService()
