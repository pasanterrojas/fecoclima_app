<script setup lang="ts">
import { Download, FileImage, RadioTower } from 'lucide-vue-next'
import { bulletinMap, normalizeBulletinDays, renderStationBulletin, type BulletinStation, type StationBulletinInput } from '~/utils/stationBulletin'
import { stationRadiusPreview } from '~/utils/stations'
export interface WeatherBulletinArea {
  station: BulletinStation & { influence_radius_m?: number | null }
  days: Record<string, any>[]
  source: string
  issuedAt?: string
}
const props = defineProps<{ areas: WeatherBulletinArea[]; disabled?: boolean }>()
const selected = ref('')
const title = ref('Perspectiva meteorológica')
const note = ref('')
const card = ref<StationBulletinInput | null>(null)
const exporting = ref(false), error = ref('')
watch(() => props.areas.map(area => area.station.id).join('|'), () => {
  if (!props.areas.some(area => area.station.id === selected.value)) selected.value = props.areas[0]?.station.id || ''
}, { immediate: true })
const area = computed(() => props.areas.find(area => area.station.id === selected.value))
const station = computed(() => {
  if (!area.value) return null
  const value = area.value.station
  if (!value.influence_geojson && value.latitude != null && value.longitude != null && value.influence_radius_m && value.influence_radius_m > 0) {
    return { ...value, influence_geojson: stationRadiusPreview(value.latitude, value.longitude, value.influence_radius_m) }
  }
  return value
})
function today() {
  try { return new Intl.DateTimeFormat('en-CA', {year:'numeric', month:'2-digit', day:'2-digit', timeZone: station.value?.timezone || 'America/Asuncion'}).format(new Date()) }
  catch { return new Date().toISOString().slice(0, 10) }
}
// Computed on each input change, and checked again at export to prevent overnight reuse.
const days = computed(() => normalizeBulletinDays(area.value?.days || [], today()))
const hasValues = computed(() => days.value.some(day => [day.precipitation_mm, day.temperature_min_c, day.temperature_max_c, day.wind_speed_ms].some(value => value != null)))
const canGenerate = computed(() => !props.disabled && station.value && bulletinMap(station.value) && hasValues.value)
watch([() => props.areas, () => props.disabled, selected, title, note], () => { card.value = null; error.value = '' }, { deep: true })
const svg = computed(() => card.value ? renderStationBulletin(card.value) : '')
function generate() {
  if (!canGenerate.value || !station.value || !area.value) return
  card.value = { station: JSON.parse(JSON.stringify(station.value)), days: JSON.parse(JSON.stringify(days.value)),
    title: title.value, note: note.value, createdAt: new Date().toISOString(), source: area.value.source, issuedAt: area.value.issuedAt }
}
async function download() {
  if (!card.value || exporting.value || props.disabled) return
  const snapshot = card.value
  if (normalizeBulletinDays(snapshot.days, today()).length !== snapshot.days.length) {
    card.value = null; error.value = 'Cambió el período. Actualice el análisis y genere una tarjeta nueva.'; return
  }
  exporting.value = true; error.value = ''
  let url = ''
  try {
    const image = new Image()
    url = URL.createObjectURL(new Blob([renderStationBulletin(snapshot)], { type: 'image/svg+xml;charset=utf-8' }))
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 1080; canvas.height = 1350
    const drawing = canvas.getContext('2d')
    if (!drawing) throw new Error('canvas')
    drawing.drawImage(image, 0, 0)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('png')
    if (props.disabled || card.value !== snapshot) return
    const output = URL.createObjectURL(blob), link = document.createElement('a')
    link.href = output
    link.download = `fecoclima-boletin-${snapshot.station.id.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 48)}-${snapshot.days[0]?.date}.png`
    document.body.append(link); link.click(); link.remove()
    globalThis.setTimeout(() => URL.revokeObjectURL(output), 1000)
  } catch { error.value = 'No se pudo descargar la imagen. Vuelva a intentarlo desde este navegador.' }
  finally { if (url) URL.revokeObjectURL(url); exporting.value = false }
}
</script>
<template>
  <section class="station-bulletins" aria-label="Tarjetas meteorológicas por área de influencia">
    <header><RadioTower aria-hidden="true" /><div><h2>Tarjeta meteorológica por estación</h2><p>Mapa de influencia y pronóstico diario, listos para descargar y compartir.</p></div></header>
    <p v-if="disabled" class="notice" role="status">Actualice el análisis para generar una tarjeta con la selección actual.</p>
    <div class="bulletin-form">
      <label><span class="label">Área de influencia</span><select v-model="selected" class="select" :disabled="disabled || exporting"><option v-for="item in areas" :key="item.station.id" :value="item.station.id">{{ item.station.name }}</option><option v-if="!areas.length" value="">Sin estación disponible</option></select></label>
      <label><span class="label">Título de la tarjeta</span><input v-model="title" class="input" maxlength="80" :disabled="disabled || exporting" /></label>
      <label class="bulletin-note"><span class="label">Observación del técnico (opcional)</span><textarea v-model="note" class="textarea" rows="2" maxlength="240" placeholder="Agregue una orientación breve para su zona." :disabled="disabled || exporting" /></label>
    </div>
    <p v-if="station && !bulletinMap(station)" class="notice">Esta estación necesita un área de influencia válida en su configuración.</p>
    <p v-else-if="!hasValues" class="notice">No hay un pronóstico vigente para esta estación. Actualice el análisis antes de generar la tarjeta.</p>
    <div class="bulletin-actions"><button type="button" class="btn btn-primary generate-weather-bulletin" :disabled="!canGenerate || exporting" @click="generate"><FileImage aria-hidden="true" /> Generar tarjeta</button><button v-if="card" type="button" class="btn btn-light download-weather-bulletin" :disabled="disabled || exporting" @click="download"><Download aria-hidden="true" />{{ exporting ? 'Preparando PNG…' : 'Descargar imagen PNG' }}</button></div>
    <p v-if="error" class="notice notice-warning" role="alert">{{ error }}</p>
    <div v-if="svg && !disabled" class="bulletin-preview" v-html="svg" />
    <small>Usa el pronóstico guardado por estación. Generar o descargar esta tarjeta no consulta Copernicus ni ejecuta IA. Revise los avisos oficiales antes de difundir una alerta.</small>
  </section>
</template>
<style scoped>
.station-bulletins{margin-top:24px;padding:24px;border:1px solid #d5e2e9;border-radius:20px;background:#f7fafc;display:grid;gap:16px}.station-bulletins>header{display:flex;gap:12px;align-items:center}.station-bulletins>header>svg{width:32px;height:32px;color:#004481;flex-shrink:0}.station-bulletins h2{font-size:1.3rem;margin:0 0 6px}.station-bulletins p{margin:0;line-height:1.6}.bulletin-form{display:grid;grid-template-columns:1fr 1fr;gap:14px}.bulletin-form label{display:grid;gap:6px;min-width:0}.bulletin-note{grid-column:1/-1}.bulletin-actions{display:flex;gap:12px;flex-wrap:wrap}.bulletin-actions .btn{min-height:48px;white-space:normal}.bulletin-preview{width:100%;max-width:650px;margin:auto;border:1px solid #d5e2e9;border-radius:16px;overflow:hidden;background:white}.bulletin-preview :deep(svg){display:block;width:100%;height:auto}.station-bulletins small{line-height:1.6;color:#586e7b}@media(max-width:650px){.station-bulletins{padding:17px}.bulletin-form{grid-template-columns:1fr}.bulletin-actions .btn{width:100%}}
</style>
