// Indian states and union territories for the State drop-down — must match INDIAN_STATES in the server's
// Merchant model (the server rejects any other value)
export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
]

export const INDIAN_UNION_TERRITORIES = [
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
]

// "Shop 12, MG Road, Bengaluru, Karnataka - 560001" — same format as the server's formatMerchantAddress
export function formatAddress({ address, city, state, pincode } = {}) {
  const line = [address, city, state].map((v) => String(v || '').trim()).filter(Boolean).join(', ')
  const pin = String(pincode || '').trim()
  return pin ? (line ? `${line} - ${pin}` : pin) : line
}
