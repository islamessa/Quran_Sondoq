import { latinDigits } from './numbers'

/** رقم دولي بلا علامات كما يطلبه رابط واتساب، أو null إذا كان الرقم غير صالح */
export function toInternational(phone: string, countryCode: string): string | null {
  const raw = latinDigits(phone).trim()
  const digits = raw.replace(/\D/g, '')
  let full: string
  if (raw.startsWith('+')) full = digits
  else if (digits.startsWith('00')) full = digits.slice(2)
  else if (digits.startsWith('0')) full = countryCode + digits.slice(1)
  else if (digits.startsWith(countryCode) && digits.length >= countryCode.length + 8) full = digits
  else full = countryCode + digits
  return full.length >= 10 && full.length <= 15 ? full : null
}

export const whatsappLink = (international: string, text: string) =>
  `https://wa.me/${international}?text=${encodeURIComponent(text)}`
