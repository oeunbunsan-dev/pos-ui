import { apiInstance } from "../core"

export interface BackupSummaryResponse {
  generatedAt: string
  tableCount: number
  totalRecords: number
  counts: Record<string, number>
}

export interface BackupSnapshotPayload {
  app: "ekran-pos"
  version: number
  exportedAt: string
  exportedBy?: {
    id: string
    username: string
  }
  totalRecords?: number
  counts?: Record<string, number>
  tables: Record<string, Record<string, unknown>[]>
}

export interface BackupRestoreResponse {
  restoredAt: string
  totalRecords: number
  counts: Record<string, number>
}

class BackupService {
  async getSummary(): Promise<BackupSummaryResponse> {
    const response = await apiInstance.get<{ data: BackupSummaryResponse }>(
      "/backup/summary",
    )
    return response.data.data
  }

  async exportBackup(): Promise<BackupSnapshotPayload> {
    const response = await apiInstance.get<{ data: BackupSnapshotPayload }>(
      "/backup/export",
    )
    return response.data.data
  }

  async restoreBackup(
    payload: BackupSnapshotPayload,
  ): Promise<BackupRestoreResponse> {
    const response = await apiInstance.post<{
      message: string
      data: BackupRestoreResponse
    }>("/backup/restore", payload)
    return response.data.data
  }
}

export const backupService = new BackupService()
