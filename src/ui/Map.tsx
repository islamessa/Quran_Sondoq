import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Point } from '../domain/location'
import { agoText } from '../domain/dates'
import type { BoxInfo } from '../domain/stats'

function createMap(element: HTMLElement) {
  const map = L.map(element)
  map.attributionControl.setPrefix(false)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map)
  return map
}

function pin(className: string, label: string) {
  const el = document.createElement('span')
  el.textContent = label
  return L.divIcon({ className: `pin ${className}`, html: el, iconSize: [38, 38], iconAnchor: [19, 19] })
}

/** خريطة كل السقاطات */
export function BoxesMap({ boxes }: { boxes: BoxInfo[] }) {
  const holder = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    const map = createMap(holder.current!)
    const points: L.LatLngTuple[] = []
    for (const info of boxes) {
      const { box } = info
      if (box.lat === null || box.lng === null) continue
      const at: L.LatLngTuple = [box.lat, box.lng]
      points.push(at)
      const card = document.createElement('div')
      card.className = 'map-card'
      const name = document.createElement('strong')
      name.textContent = box.shopName
      const when = document.createElement('span')
      when.textContent = info.last ? `آخر تفريغ ${agoText(info.days)}` : `وُضعت ${agoText(info.days)}`
      const open = document.createElement('button')
      open.type = 'button'
      open.className = 'btn small'
      open.textContent = 'فتح البطاقة'
      open.onclick = () => navigate(`/boxes/${box.id}`)
      card.append(name, when, open)
      L.marker(at, { icon: pin(`level-${info.level}`, String(box.number)), title: box.shopName, alt: box.shopName })
        .bindPopup(card)
        .addTo(map)
    }
    map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 16 })
    return () => void map.remove()
  }, [boxes, navigate])

  return <div ref={holder} className="map tall" aria-label="خريطة السقاطات" />
}

/** اختيار موقع بالنقر على الخريطة أو سحب العلامة */
export function LocationMap(props: { value: Point | null; center: Point; onPick?: (point: Point) => void }) {
  const holder = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.Marker | null>(null)
  const onPick = useRef(props.onPick)
  const start = useRef(props.value ?? props.center)
  const editable = props.onPick !== undefined

  useEffect(() => {
    onPick.current = props.onPick
  })

  useEffect(() => {
    const created = createMap(holder.current!)
    created.setView([start.current.lat, start.current.lng], 15)
    if (editable)
      created.on('click', (e) => {
        const { lat, lng } = e.latlng.wrap()
        onPick.current?.({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) })
      })
    map.current = created
    return () => {
      created.remove()
      map.current = null
      marker.current = null
    }
  }, [editable])

  const lat = props.value?.lat
  const lng = props.value?.lng
  useEffect(() => {
    if (!map.current) return
    if (lat === undefined || lng === undefined) {
      marker.current?.remove()
      marker.current = null
      return
    }
    if (!marker.current) {
      marker.current = L.marker([lat, lng], { icon: pin('level-fresh', ''), draggable: editable, title: 'موقع المحل' }).addTo(map.current)
      marker.current.on('dragend', () => {
        const at = marker.current!.getLatLng().wrap()
        onPick.current?.({ lat: Number(at.lat.toFixed(6)), lng: Number(at.lng.toFixed(6)) })
      })
    } else marker.current.setLatLng([lat, lng])
    if (!map.current.getBounds().contains([lat, lng])) map.current.setView([lat, lng], 16)
  }, [lat, lng, editable])

  return <div ref={holder} className="map" aria-label="موقع المحل على الخريطة" />
}
