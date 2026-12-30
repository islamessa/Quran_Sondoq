/** يحوّل الأرقام العربية والفارسية إلى لاتينية، والفاصلة العشرية العربية إلى نقطة */
export const latinDigits = (text: string) =>
  text
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, '.')
    .replace(/٬/g, '')

/** يقرأ مبلغًا كتبه المستخدم، أو يعيد null إذا لم يكن رقمًا صالحًا */
export function parseAmount(text: string): number | null {
  const clean = latinDigits(text).replace(/[\s,]/g, '')
  if (!/^\d+(\.\d{1,3})?$/.test(clean)) return null
  return Number(clean)
}

/** يجمع المبالغ دون أخطاء الكسور العشرية */
export const sum = (values: number[]) =>
  Math.round(values.reduce((total, v) => total + v, 0) * 1000) / 1000

const plain = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 })

export const formatNumber = (n: number) => plain.format(n)

export const formatMoney = (n: number, currency: string) => `${plain.format(n)} ${currency}`

/** صيغة المعدود: مفرد، مثنى، جمع (3-10)، تمييز (11+) */
export function countText(n: number, one: string, two: string, few: string, many: string): string {
  if (n === 1) return one
  if (n === 2) return two
  const r = n % 100
  return r >= 3 && r <= 10 ? `${formatNumber(n)} ${few}` : `${formatNumber(n)} ${many}`
}

export const boxesText = (n: number) =>
  n === 0 ? 'لا سقاطات' : countText(n, 'سقاطة واحدة', 'سقاطتان', 'سقاطات', 'سقاطة')

export const collectionsText = (n: number) =>
  n === 0 ? 'لا عمليات' : countText(n, 'عملية واحدة', 'عمليتان', 'عمليات', 'عملية')
