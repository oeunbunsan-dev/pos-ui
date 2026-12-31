export interface Customer {
  id: string
  personId: number
  name: string
  phoneNumber: string
  address1: string
  location: string
  avatarUrl?: string | null
  debtBalance?: number
}

export const CUSTOMER_LOCATIONS = [
  "Phnom Penh",
  "Siem Reap",
  "Battambang",
  "Sihanoukville",
] as const

export const INITIAL_CUSTOMERS: Customer[] = []
