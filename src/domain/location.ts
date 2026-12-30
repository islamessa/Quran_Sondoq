import { latinDigits } from './numbers'

export interface Point {
  lat: number
  lng: number
}

const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)'
const PATTERNS = [
  new RegExp(`!3d${NUM}!4d${NUM}`),
  new RegExp(`@${NUM},${NUM}`),
  new RegExp(`[?&](?:q|query|ll|destination)=${NUM},${NUM}`),
  new RegExp(`^\\s*${NUM}\\s*[,،\\s]\\s*${NUM}\\s*$`),
]

/** يستخرج الموقع من إحداثيات أو من رابط خرائط طويل */
export function parseLocation(text: string): Point | null {
  let clean = latinDigits(text)
  try {
    clean = decodeURIComponent(clean)
  } catch {
    // النص ليس رابطًا مرمّزًا، نستعمله كما هو
  }
  for (const pattern of PATTERNS) {
    const m = pattern.exec(clean)
    if (!m) continue
    const lat = Number(m[1])
    const lng = Number(m[2])
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng }
  }
  return null
}

export const directionsLink = ({ lat, lng }: Point) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`

export const wazeLink = ({ lat, lng }: Point) => `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`
