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

export const INITIAL_CUSTOMERS: Customer[] = [
  {
    id: "c-37",
    personId: 37,
    name: "Thyda",
    phoneNumber: "",
    address1: "",
    location: "Phnom Penh",
  },
  {
    id: "c-150",
    personId: 150,
    name: "Theary",
    phoneNumber: "",
    address1: "",
    location: "Phnom Penh",
  },
  {
    id: "c-151",
    personId: 151,
    name: "sokha",
    phoneNumber: "",
    address1: "",
    location: "Siem Reap",
  },
  {
    id: "c-152",
    personId: 152,
    name: "លីណា",
    phoneNumber: "",
    address1: "",
    location: "Phnom Penh",
  },
  {
    id: "c-153",
    personId: 153,
    name: "មាន មាន",
    phoneNumber: "012888999",
    address1: "",
    location: "Phnom Penh",
  },
  {
    id: "c-154",
    personId: 154,
    name: "HHH",
    phoneNumber: "",
    address1: "",
    location: "Battambang",
  },
  {
    id: "c-158",
    personId: 158,
    name: "098765432",
    phoneNumber: "",
    address1: "",
    location: "Phnom Penh",
  },
  {
    id: "c-159",
    personId: 159,
    name: "U",
    phoneNumber: "",
    address1: "",
    location: "Sihanoukville",
  },
  {
    id: "c-160",
    personId: 160,
    name: "Gigi",
    phoneNumber: "",
    address1: "",
    location: "Siem Reap",
  },
  {
    id: "c-161",
    personId: 161,
    name: "សុខ ដារ៉ា",
    phoneNumber: "012456789",
    address1: "ផ្លូវ 271, ភ្នំពេញ",
    location: "Phnom Penh",
  },
  {
    id: "c-162",
    personId: 162,
    name: "Chantha",
    phoneNumber: "015223344",
    address1: "St 63, BKK1",
    location: "Phnom Penh",
  },
  {
    id: "c-163",
    personId: 163,
    name: "វិចិត្រ",
    phoneNumber: "092334455",
    address1: "សង្កាត់ស្លក្រាម, សៀមរាប",
    location: "Siem Reap",
  },
  {
    id: "c-164",
    personId: 164,
    name: "Rathana",
    phoneNumber: "077889900",
    address1: "St 1986, Sen Sok",
    location: "Phnom Penh",
  },
  {
    id: "c-165",
    personId: 165,
    name: "បុប្ផា",
    phoneNumber: "089112233",
    address1: "បាត់ដំបង",
    location: "Battambang",
  },
  {
    id: "c-166",
    personId: 166,
    name: "Dara Vong",
    phoneNumber: "016778899",
    address1: "Toul Kork",
    location: "Phnom Penh",
  },
  {
    id: "c-167",
    personId: 167,
    name: "សំណាង",
    phoneNumber: "011998877",
    address1: "ព្រះសីហនុ",
    location: "Sihanoukville",
  },
  {
    id: "c-168",
    personId: 168,
    name: "Malis",
    phoneNumber: "096554433",
    address1: "Chroy Changvar",
    location: "Phnom Penh",
  },
  {
    id: "c-169",
    personId: 169,
    name: "ពិសិដ្ឋ",
    phoneNumber: "017445566",
    address1: "ផ្លូវជាតិលេខ ៦",
    location: "Siem Reap",
  },
  {
    id: "c-170",
    personId: 170,
    name: "Sreypov",
    phoneNumber: "010223311",
    address1: "Chbar Ampov",
    location: "Phnom Penh",
  },
  {
    id: "c-171",
    personId: 171,
    name: "កញ្ញា",
    phoneNumber: "098112244",
    address1: "បាត់ដំបង",
    location: "Battambang",
  },
  {
    id: "c-172",
    personId: 172,
    name: "Vanna",
    phoneNumber: "085667788",
    address1: "Meanchey",
    location: "Phnom Penh",
  },
]
