import { formatDay } from './dates'
import { formatMoney } from './numbers'
import type { BoxInfo } from './stats'
import type { Settings } from './types'

export const DEFAULT_REMINDER = `السلام عليكم ورحمة الله وبركاته
حياك الله {صاحب المحل}

معك {الدار} بخصوص سقاطة التبرعات رقم {رقم السقاطة} الموجودة في {المحل}.
نودّ المرور عليكم لتفريغها، فمتى يناسبكم؟

جزاكم الله خيرًا`

export const DEFAULT_THANKS = `السلام عليكم ورحمة الله وبركاته
{صاحب المحل} الكريم

تم بحمد الله تفريغ سقاطة التبرعات في {المحل} بتاريخ {التاريخ}، وبلغ المجموع {المبلغ}.
نشكركم على احتضان السقاطة في محلكم، ونسأل الله أن يجعلها في ميزان حسناتكم.

{الدار}`

export const PLACEHOLDERS = ['صاحب المحل', 'المحل', 'رقم السقاطة', 'المبلغ', 'التاريخ', 'الدار'] as const

export function fillTemplate(template: string, info: BoxInfo, settings: Settings): string {
  const values: Record<(typeof PLACEHOLDERS)[number], string> = {
    'صاحب المحل': info.box.ownerName || info.box.shopName,
    المحل: info.box.shopName,
    'رقم السقاطة': String(info.box.number),
    المبلغ: info.last ? formatMoney(info.last.amount, settings.currency) : '',
    التاريخ: info.last ? formatDay(info.last.date) : '',
    الدار: settings.orgName,
  }
  return template.replace(/\{([^{}]+)\}/g, (whole, key: string) => {
    const value = values[key.trim() as keyof typeof values]
    return value === undefined ? whole : value
  })
}
