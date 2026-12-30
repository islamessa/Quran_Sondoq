export interface Country {
  code: string
  name: string
  currency: string
  zones: string[]
  center: { lat: number; lng: number }
}

export const COUNTRIES: Country[] = [
  { code: '970', name: 'فلسطين', currency: '₪', zones: ['Asia/Hebron', 'Asia/Gaza'], center: { lat: 31.904, lng: 35.204 } },
  { code: '972', name: 'رمز 972', currency: '₪', zones: ['Asia/Jerusalem', 'Asia/Tel_Aviv'], center: { lat: 32.702, lng: 35.297 } },
  { code: '962', name: 'الأردن', currency: 'د.أ', zones: ['Asia/Amman'], center: { lat: 31.954, lng: 35.911 } },
  { code: '20', name: 'مصر', currency: 'ج.م', zones: ['Africa/Cairo'], center: { lat: 30.044, lng: 31.236 } },
  { code: '966', name: 'السعودية', currency: 'ر.س', zones: ['Asia/Riyadh'], center: { lat: 24.713, lng: 46.675 } },
  { code: '971', name: 'الإمارات', currency: 'د.إ', zones: ['Asia/Dubai'], center: { lat: 25.205, lng: 55.271 } },
  { code: '965', name: 'الكويت', currency: 'د.ك', zones: ['Asia/Kuwait'], center: { lat: 29.376, lng: 47.977 } },
  { code: '974', name: 'قطر', currency: 'ر.ق', zones: ['Asia/Qatar'], center: { lat: 25.286, lng: 51.531 } },
  { code: '961', name: 'لبنان', currency: 'ل.ل', zones: ['Asia/Beirut'], center: { lat: 33.888, lng: 35.496 } },
  { code: '963', name: 'سوريا', currency: 'ل.س', zones: ['Asia/Damascus'], center: { lat: 33.513, lng: 36.292 } },
  { code: '964', name: 'العراق', currency: 'د.ع', zones: ['Asia/Baghdad'], center: { lat: 33.315, lng: 44.366 } },
  { code: '212', name: 'المغرب', currency: 'د.م', zones: ['Africa/Casablanca'], center: { lat: 33.573, lng: -7.59 } },
  { code: '213', name: 'الجزائر', currency: 'د.ج', zones: ['Africa/Algiers'], center: { lat: 36.754, lng: 3.059 } },
  { code: '216', name: 'تونس', currency: 'د.ت', zones: ['Africa/Tunis'], center: { lat: 36.806, lng: 10.182 } },
  { code: '218', name: 'ليبيا', currency: 'د.ل', zones: ['Africa/Tripoli'], center: { lat: 32.887, lng: 13.191 } },
]

export const countryByCode = (code: string) => COUNTRIES.find((c) => c.code === code)

/** يخمّن الدولة من توقيت الجهاز لتكون قيمة أولية يمكن تغييرها من الإعدادات */
export const guessCountry = (zone = Intl.DateTimeFormat().resolvedOptions().timeZone): Country =>
  COUNTRIES.find((c) => c.zones.includes(zone)) ?? COUNTRIES[0]!
