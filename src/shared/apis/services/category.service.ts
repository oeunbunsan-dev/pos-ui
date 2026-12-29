import { apiInstance } from "../core"

export interface CategoryApiRecord {
  id: string
  name: string
  description: string | null
  isActive: boolean
  itemCount: number
  createdAt: string
  updatedAt: string
}

export interface CreateCategoryInput {
  name: string
  description?: string
  isActive?: boolean
}

export interface UpdateCategoryInput {
  name?: string
  description?: string
  isActive?: boolean
}

class CategoryService {
  listCategories = async (): Promise<CategoryApiRecord[]> => {
    const res = await apiInstance.get<{ data: CategoryApiRecord[] }>(
      "/categories",
    )
    return Array.isArray(res.data?.data) ? res.data.data : []
  }

  getCategoryById = async (id: string): Promise<CategoryApiRecord> => {
    const res = await apiInstance.get<{ data: CategoryApiRecord }>(
      `/categories/${id}`,
    )
    return res.data.data
  }

  createCategory = async (
    payload: CreateCategoryInput,
  ): Promise<CategoryApiRecord> => {
    const res = await apiInstance.post<{
      message?: string
      data: CategoryApiRecord
    }>("/categories", payload)
    return res.data.data
  }

  updateCategory = async (
    id: string,
    payload: UpdateCategoryInput,
  ): Promise<CategoryApiRecord> => {
    const res = await apiInstance.patch<{
      message?: string
      data: CategoryApiRecord
    }>(`/categories/${id}`, payload)
    return res.data.data
  }

  deleteCategory = async (id: string): Promise<void> => {
    await apiInstance.delete(`/categories/${id}`)
  }
}

export const categoryService = new CategoryService()
