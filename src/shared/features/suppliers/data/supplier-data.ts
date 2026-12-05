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

export const INITIAL_SUPPLIERS: Supplier[] = [
  {
    id: "sup-1",
    personId: 201,
    companyName: "Origin Beauty Distribution",
    contactName: "Sovann Dara",
    email: "orders@originbeauty.com.kh",
    phoneNumber: "012889900",
    accountNumber: "SUP-1001",
    location: "Phnom Penh",
    address: "Monivong Blvd, Daun Penh",
    balance: 450.0,
  },
  {
    id: "sup-2",
    personId: 202,
    companyName: "ក្រុមហ៊ុន អង្គរ ផ្គត់ផ្គង់",
    contactName: "សុខ វិបុល",
    email: "sales@angkorsupply.kh",
    phoneNumber: "015443322",
    accountNumber: "SUP-1002",
    location: "Siem Reap",
    address: "ផ្លូវជាតិលេខ ៦, សៀមរាប",
    balance: 0.0,
  },
  {
    id: "sup-3",
    personId: 203,
    companyName: "Mekong Beverage Co., Ltd",
    contactName: "Chanthy Meas",
    email: "supply@mekongbev.com",
    phoneNumber: "077665544",
    accountNumber: "SUP-1003",
    location: "Phnom Penh",
    address: "St 271, Meanchey",
    balance: 1280.5,
  },
  {
    id: "sup-4",
    personId: 204,
    companyName: "Siam Skincare Imports",
    contactName: "Nattapong K.",
    email: "export@siamskincare.th",
    phoneNumber: "+66 2 845 1290",
    accountNumber: "SUP-1004",
    location: "Thailand",
    address: "Bangkok Distribution Hub",
    balance: 320.0,
  },
  {
    id: "sup-5",
    personId: 205,
    companyName: "ហាងលក់ដុំ បាត់ដំបង",
    contactName: "កែវ រស្មី",
    email: "",
    phoneNumber: "089221133",
    accountNumber: "SUP-1005",
    location: "Battambang",
    address: "ផ្សារណាត់, បាត់ដំបង",
    balance: 0.0,
  },
  {
    id: "sup-6",
    personId: 206,
    companyName: "Kampuchea Packaging Pro",
    contactName: "Vireak Lim",
    email: "info@kppackaging.kh",
    phoneNumber: "016998811",
    accountNumber: "SUP-1006",
    location: "Phnom Penh",
    address: "Veng Sreng Blvd, Por Sen Chey",
    balance: 95.0,
  },
  {
    id: "sup-7",
    personId: 207,
    companyName: "Saigon Retail Goods",
    contactName: "Minh Tran",
    email: "b2b@saigonretail.vn",
    phoneNumber: "+84 28 3920 1122",
    accountNumber: "SUP-1007",
    location: "Vietnam",
    address: "District 7, Ho Chi Minh City",
    balance: 0.0,
  },
  {
    id: "sup-8",
    personId: 208,
    companyName: "Coastal Logistics & Trade",
    contactName: "Borey Heng",
    email: "ops@coastallogistics.kh",
    phoneNumber: "010776655",
    accountNumber: "SUP-1008",
    location: "Sihanoukville",
    address: "Port Road, Preah Sihanouk",
    balance: 610.0,
  },
  {
    id: "sup-9",
    personId: 209,
    companyName: "គ្រឿងសំអាង ភ្នំពេញ",
    contactName: "លី សុខា",
    email: "sokha@ppcosmetics.kh",
    phoneNumber: "092887766",
    accountNumber: "SUP-1009",
    location: "Phnom Penh",
    address: "ផ្សារអូរឫស្សី, ភ្នំពេញ",
    balance: 0.0,
  },
  {
    id: "sup-10",
    personId: 210,
    companyName: "Golden Star Electronics",
    contactName: "Rithy Nhem",
    email: "wholesale@goldenstar.kh",
    phoneNumber: "096334455",
    accountNumber: "SUP-1010",
    location: "Phnom Penh",
    address: "Kampuchea Krom Blvd",
    balance: 215.75,
  },
]
