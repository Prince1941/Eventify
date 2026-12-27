export const INDIAN_STATES_AND_UTS = [
  { name: 'Andaman and Nicobar Islands', type: 'Union Territory' },
  { name: 'Andhra Pradesh', type: 'State' },
  { name: 'Arunachal Pradesh', type: 'State' },
  { name: 'Assam', type: 'State' },
  { name: 'Bihar', type: 'State' },
  { name: 'Chandigarh', type: 'Union Territory' },
  { name: 'Chhattisgarh', type: 'State' },
  { name: 'Dadra and Nagar Haveli and Daman and Diu', type: 'Union Territory' },
  { name: 'Delhi', type: 'Union Territory' },
  { name: 'Goa', type: 'State' },
  { name: 'Gujarat', type: 'State' },
  { name: 'Haryana', type: 'State' },
  { name: 'Himachal Pradesh', type: 'State' },
  { name: 'Jammu and Kashmir', type: 'Union Territory' },
  { name: 'Jharkhand', type: 'State' },
  { name: 'Karnataka', type: 'State' },
  { name: 'Kerala', type: 'State' },
  { name: 'Ladakh', type: 'Union Territory' },
  { name: 'Lakshadweep', type: 'Union Territory' },
  { name: 'Madhya Pradesh', type: 'State' },
  { name: 'Maharashtra', type: 'State' },
  { name: 'Manipur', type: 'State' },
  { name: 'Meghalaya', type: 'State' },
  { name: 'Mizoram', type: 'State' },
  { name: 'Nagaland', type: 'State' },
  { name: 'Odisha', type: 'State' },
  { name: 'Puducherry', type: 'Union Territory' },
  { name: 'Punjab', type: 'State' },
  { name: 'Rajasthan', type: 'State' },
  { name: 'Sikkim', type: 'State' },
  { name: 'Tamil Nadu', type: 'State' },
  { name: 'Telangana', type: 'State' },
  { name: 'Tripura', type: 'State' },
  { name: 'Uttar Pradesh', type: 'State' },
  { name: 'Uttarakhand', type: 'State' },
  { name: 'West Bengal', type: 'State' },
];

export const STATE_NAMES = INDIAN_STATES_AND_UTS.map((s) => s.name);

const STATE_ALIAS_MAP = new Map([
  ['the dadra and nagar haveli and daman and diu', 'Dadra and Nagar Haveli and Daman and Diu'],
  ['dadra and nagar haveli and daman and diu', 'Dadra and Nagar Haveli and Daman and Diu'],
  ['dadra & nagar haveli and daman & diu', 'Dadra and Nagar Haveli and Daman and Diu'],
  ['pondicherry', 'Puducherry'],
  ['puducherry', 'Puducherry'],
  ['nct of delhi', 'Delhi'],
  ['new delhi', 'Delhi'],
  ['delhi', 'Delhi'],
  ['jammu & kashmir', 'Jammu and Kashmir'],
  ['andaman & nicobar islands', 'Andaman and Nicobar Islands'],
  ['orissa', 'Odisha'],
  ['uttaranchal', 'Uttarakhand'],
  ...INDIAN_STATES_AND_UTS.map((s) => [s.name.toLowerCase(), s.name]),
]);

export function resolveCanonicalIndianState(rawState = '') {
  const cleaned = String(rawState || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return STATE_ALIAS_MAP.get(cleaned.toLowerCase()) || '';
}
