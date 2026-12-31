import { apiInstance } from "../core"

export type TableDomain =
  | "sales"
  | "catalog"
  | "procurement"
  | "system"
  | "legacy"

export interface DbColumnSchema {
  name: string
  dataType: string
  udtName: string
  nullable: boolean
  defaultValue: string | null
  isPrimaryKey: boolean
  isUnique: boolean
  isForeignKey: boolean
  references?: {
    table: string
    column: string
    onDelete: string
    onUpdate: string
    constraintName: string
  }
}

export interface DbIndexSchema {
  name: string
  definition: string
  isUnique: boolean
  isPrimary: boolean
}

export interface DbTableSchema {
  name: string
  domain: TableDomain
  rowCount: number
  columns: DbColumnSchema[]
  indexes: DbIndexSchema[]
}

export interface DbRelationshipSchema {
  id: string
  constraintName: string
  sourceTable: string
  sourceColumn: string
  targetTable: string
  targetColumn: string
  onDelete: string
  onUpdate: string
  nullable: boolean
}

export interface DbEnumSchema {
  name: string
  values: string[]
}

export interface DatabaseSchemaResponse {
  generatedAt: string
  source: "live" | "snapshot"
  databaseName: string
  tableCount: number
  relationshipCount: number
  columnCount: number
  enumCount: number
  totalRows: number
  tables: DbTableSchema[]
  relationships: DbRelationshipSchema[]
  enums: DbEnumSchema[]
}

export interface TruncateChallengeResponse {
  challengeId: string
  confirmationCode: string
  expiresAt: string
  truncatedTables: string[]
  preservedTables: string[]
}

export interface TruncateDatabaseResponse {
  truncatedAt: string
  truncatedTables: string[]
  preservedTables: string[]
  deletedEmployeesCount: number
  preservedAdminsCount: number
}

class DatabaseService {
  async getSchema(): Promise<DatabaseSchemaResponse> {
    const response = await apiInstance.get<{ data: DatabaseSchemaResponse }>(
      "/database/schema",
    )
    return response.data.data
  }

  async requestTruncateChallenge(): Promise<TruncateChallengeResponse> {
    const response = await apiInstance.post<{ data: TruncateChallengeResponse }>(
      "/database/truncate/challenge",
    )
    return response.data.data
  }

  async truncateAllData(payload: {
    challengeId: string
    confirmationCode: string
  }): Promise<TruncateDatabaseResponse> {
    const response = await apiInstance.post<{
      message: string
      data: TruncateDatabaseResponse
    }>("/database/truncate", payload)
    return response.data.data
  }
}

export const databaseService = new DatabaseService()
