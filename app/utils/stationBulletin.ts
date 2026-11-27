/** Local bulletin rendering: no remote tiles, image service, or model calls. */
export interface BulletinDay {
  date: string
  precipitation_mm: number | null
  temperature_min_c: number | null
  temperature_max_c: number | null
  wind_speed_ms: number | null
}
export interface BulletinStation {
  id: string; name: string; latitude?: number | null; longitude?: number | null
  influence_geojson?: { type?: string; coordinates?: unknown } | null
  timezone?: string | null
}
export interface StationBulletinInput {
  station: BulletinStation; days: BulletinDay[]; title: string; note: string
  createdAt: string; source: string; issuedAt?: string
}
export function bulletinNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}
export function normalizeBulletinDays(rows: Record<string, any>[], today: string): BulletinDay[] {
  const seen = new Set<string>()
  const variable = (row: Record<string, any>, key: string) => bulletinNumber(row.variables?.[key]?.value ?? row[key])
  return rows.filter(row => {
    const date = String(row.date || '')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00Z`)) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date || date < today || seen.has(date)) return false
    seen.add(date)
    return true
  }).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 7).map(row => ({
    date: row.date,
    precipitation_mm: nonnegative(variable(row, 'precipitation_mm')),
    temperature_min_c: variable(row, 'temperature_min_c'),
    temperature_max_c: variable(row, 'temperature_max_c'),
    wind_speed_ms: nonnegative(variable(row, 'wind_speed_ms')),
  }))
}
const nonnegative = (value: number | null) => value != null && value >= 0 ? value : null
const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]!))
const number = (value: number | null, suffix = '') => value == null ? 'Sin dato' : `${value.toLocaleString('es-PY', {maximumFractionDigits: 1})}${suffix}`
function lines(value: string, width: number): string[] {
  const result: string[] = []; let line = ''
  for (const word of value.replace(/\s+/g, ' ').trim().split(' ')) {
    // Hard-wrap long unbroken words too, keeping all text in the exported image.
    const chunks = word.match(new RegExp(`.{1,${width}}`, 'gu')) || []
    for (const chunk of chunks) {
      if (line && line.length + chunk.length + 1 > width) { result.push(line); line = '' }
      line = line ? `${line} ${chunk}` : chunk
    }
  }
  if (line) result.push(line)
  return result
}
function text(value: string, x: number, y: number, width = 80, size = 22, fill = '#244737', weight = 400) {
  return lines(value, width).map((line, i) => `<text x="${x}" y="${y + i * (size + 7)}" font-size="${size}" font-weight="${weight}" fill="${fill}">${escape(line)}</text>`).join('')
}
export function bulletinMap(station: BulletinStation): { path: string; marker: {x: number; y: number} | null; bounds: string } | null {
  const geometry = station.influence_geojson
  if (!geometry || !['Polygon', 'MultiPolygon'].includes(geometry.type || '')) return null
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  if (!Array.isArray(polygons) || !polygons.length) return null
  const rings: number[][][] = []
  for (const polygon of polygons) {
    if (!Array.isArray(polygon) || !polygon.length) return null
    for (const ring of polygon) {
      if (!Array.isArray(ring) || ring.length < 4 || ring.some(p => !Array.isArray(p) || bulletinNumber(p[0]) == null || bulletinNumber(p[1]) == null || Math.abs(p[0]) > 180 || Math.abs(p[1]) > 90)) return null
      rings.push(ring)
    }
  }
  const points = rings.flat(), xs = points.map(p => p[0]!), ys = points.map(p => p[1]!)
  const loX = Math.min(...xs), hiX = Math.max(...xs), loY = Math.min(...ys), hiY = Math.max(...ys)
  if (hiX <= loX || hiY <= loY || hiX - loX > 180) return null
  const cosine = Math.cos((loY + hiY) / 2 * Math.PI / 180)
  const scale = Math.min(360 / ((hiX - loX) * cosine), 260 / (hiY - loY))
  const project = (lon: number, lat: number) => ({ x: 280 + (lon - (loX + hiX) / 2) * cosine * scale, y: 505 - (lat - (loY + hiY) / 2) * scale })
  const path = rings.map(ring => ring.map((p, i) => { const q = project(p[0]!, p[1]!); return `${i ? 'L' : 'M'}${q.x.toFixed(2)},${q.y.toFixed(2)}` }).join(' ') + 'Z').join(' ')
  const latitude = bulletinNumber(station.latitude), longitude = bulletinNumber(station.longitude)
  const marker = latitude != null && longitude != null && latitude >= loY && latitude <= hiY && longitude >= loX && longitude <= hiX ? project(longitude, latitude) : null
  return { path, marker, bounds: `${loY.toFixed(3)} a ${hiY.toFixed(3)} lat. / ${loX.toFixed(3)} a ${hiX.toFixed(3)} lon.` }
}
export function renderStationBulletin(input: StationBulletinInput): string {
  const map = bulletinMap(input.station)
  const date = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString('es-PY', {day:'2-digit', month:'short', timeZone:'UTC'})
  const time = (value: string) => {
    const instant = new Date(value)
    return Number.isNaN(instant.getTime()) ? 'Sin fecha disponible' : instant.toLocaleString('es-PY', {dateStyle:'short', timeStyle:'short', timeZone:'UTC'}) + ' UTC'
  }
  const days = input.days.slice(0, 7)
  const rains = days.map(d => d.precipitation_mm)
  const completeRain = days.length && rains.every(v => v != null)
  const rain = completeRain ? rains.reduce<number>((sum, value) => sum + value!, 0) : null
  const winds = days.map(d => d.wind_speed_ms).filter((v): v is number => v != null)
  const maxRain = Math.max(1, ...rains.filter((v): v is number => v != null))
  const temperatures = days.flatMap(d => [d.temperature_min_c, d.temperature_max_c]).filter((v): v is number => v != null)
  const period = days.length ? `${days[0]!.date} al ${days.at(-1)!.date}` : 'Sin pronóstico disponible'
  const title = input.title.trim().slice(0, 80) || 'Perspectiva meteorológica'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350" role="img" aria-labelledby="bulletin-title bulletin-description">
<title id="bulletin-title">${escape(title)} · ${escape(input.station.name)}</title><desc id="bulletin-description">Mapa del área de influencia y pronóstico diario. Producto informativo FECOCLIMA IA.</desc>
<rect width="1080" height="1350" fill="#eef4f7"/><rect x="24" y="24" width="1032" height="1302" rx="30" fill="white"/>
<g font-family="Arial, sans-serif"><path d="M54 80Q54 54 80 54H1000Q1026 54 1026 80V136H54Z" fill="#004481"/>
${text('FECOCLIMA IA', 78, 92, 60, 28, '#ffffff', 700)}${text('TARJETA TÉCNICA POR ESTACIÓN', 78, 120, 70, 16, '#d6e8f4')}
${text(title, 60, 185, 65, 28, '#004481', 700)}
${text(input.station.name.slice(0, 70), 60, 257, 75, 24, '#244737', 700)}
${text(`Período: ${period} · Días completos de la zona horaria de la estación`, 60, 292, 95, 18)}
<rect x="60" y="320" width="440" height="415" rx="18" fill="#f3f7f5" stroke="#d4e3d9"/>
${text('Área de influencia configurada', 80, 351, 40, 20, '#244737', 700)}
<path d="M90 400H470M90 475H470M90 550H470M180 370V640M280 370V640M380 370V640" stroke="#dbe6e0" stroke-dasharray="4 5"/>
${map ? `<path d="${map.path}" fill="#f3cb6b" stroke="#a17420" stroke-width="3" fill-rule="evenodd"/>${map.marker ? `<circle cx="${map.marker.x}" cy="${map.marker.y}" r="8" fill="#004481" stroke="white" stroke-width="3"/>` : ''}` : text('Sin geometría de cobertura válida', 90, 475, 30, 20)}
<path d="M460 395V370L453 382M460 370L467 382" fill="none" stroke="#244737" stroke-width="2"/>${text('N', 453, 361, 5, 15)}
${text('Amarillo: cobertura · Azul: estación', 80, 675, 42, 17)}
${map ? text(map.bounds, 80, 706, 52, 13, '#596d60') : ''}
${text('Pronóstico por día', 540, 350, 40, 23, '#004481', 700)}
<rect x="540" y="370" width="480" height="44" rx="8" fill="#e5edf5"/>
${text('Fecha', 551, 397, 10, 17)}${text('Lluvia', 657, 397, 12, 17)}${text('Temp. °C', 772, 397, 12, 17)}${text('Viento¹', 902, 397, 12, 17)}
${days.map((day, index) => {
    const y = 421 + index * 43
    return `<rect x="540" y="${y}" width="480" height="40" rx="5" fill="${index % 2 ? '#f5f8fa' : '#edf3f7'}"/>${text(date(day.date), 551, y + 26, 12, 17)}${text(number(day.precipitation_mm, ' mm'), 657, y + 26, 12, 17)}${text(`${day.temperature_min_c == null ? '—' : number(day.temperature_min_c)} / ${day.temperature_max_c == null ? '—' : number(day.temperature_max_c)}`, 772, y + 26, 18, 16)}${text(day.wind_speed_ms == null ? 'Sin dato' : number(day.wind_speed_ms * 3.6, ' km/h'), 902, y + 26, 16, 16)}`
  }).join('')}
${text('¹ Viento medio previsto; no corresponde a ráfagas.', 540, 756, 55, 16, '#596d60')}
${text('Lluvia prevista dentro del período', 60, 801, 55, 23, '#004481', 700)}
${days.map((day, index) => {const x = 65 + index * 136, width = day.precipitation_mm == null ? 0 : day.precipitation_mm / maxRain * 105; return `<rect x="${x}" y="825" width="110" height="12" rx="5" fill="#e8eff5"/><rect x="${x}" y="825" width="${width}" height="12" rx="5" fill="#247bb2"/>${text(date(day.date), x, 860, 13, 17)}${text(number(day.precipitation_mm, ' mm'), x, 887, 14, 18, '#004481', 700)}`}).join('')}
<rect x="60" y="920" width="960" height="98" rx="15" fill="#eaf2f8"/>
${text('Lluvia acumulada', 80, 949, 23, 18)}${text(number(rain, ' mm'), 80, 987, 23, 27, '#004481', 700)}
${text('Temperatura disponible', 380, 949, 27, 18)}${text(temperatures.length ? `${number(Math.min(...temperatures))} a ${number(Math.max(...temperatures))} °C` : 'Sin dato', 380, 987, 25, 27, '#004481', 700)}
${text('Mayor viento medio', 710, 949, 24, 18)}${text(winds.length ? number(Math.max(...winds) * 3.6, ' km/h') : 'Sin dato', 710, 987, 23, 27, '#004481', 700)}
${text(input.note.trim().slice(0, 240), 60, 1055, 96, 19)}
${text('Estimación en la ubicación de la estación; puede variar dentro del área.', 60, 1160, 100, 18, '#596d60')}
${text('El polígono no delimita la extensión exacta de un fenómeno meteorológico.', 60, 1187, 100, 18, '#596d60')}
${text('Sin detalle por turno, ráfagas, granizo ni descargas eléctricas en esta fuente.', 60, 1214, 100, 18, '#596d60')}
${text(`Fuente: ${input.source.slice(0, 95)}`, 60, 1246, 110, 15, '#596d60')}
${text(input.issuedAt ? `Pronóstico emitido: ${time(input.issuedAt)}` : 'Fecha de emisión del pronóstico no disponible en esta consulta.', 60, 1268, 115, 15, '#596d60')}
${text(`Tarjeta creada: ${time(input.createdAt)} · Producto informativo; no es un aviso oficial.`, 60, 1291, 120, 14, '#596d60')}
</g></svg>`
}
