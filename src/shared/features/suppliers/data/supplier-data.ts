export interface Supplier {
  id: string
  personId: number
  companyName: string
  contactName: string
  email: string
  phoneNumber: string
  accountNumber: string
  location: string
  address: string
  balance: number
}

export const SUPPLIER_LOCATIONS = [
  "Phnom Penh",
  "Siem Reap",
  "Battambang",
  "Sihanoukville",
  "Thailand",
  "Vietnam",
] as const

export const INITIAL_SUPPLIERS: Supplier[] = [];