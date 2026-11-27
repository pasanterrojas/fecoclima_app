<script setup lang="ts">
import { MapPin, Footprints, Sprout, CircleHelp, ShieldCheck, AlertTriangle, CloudRain, Sun } from 'lucide-vue-next'
import type { StationScope } from '~/types/stationCapabilities'
import type { Interpretation, ParcelAnalysis } from '~/types/plots'
import { widgetSummary } from '~/utils/widgetText'
const props = defineProps<{
  context: ParcelAnalysis['context']; level?: string; results: Interpretation[]; busy?: boolean; current?: boolean; missingMeasurements?: string[]; stationLimitations?: StationScope[]
}>()
const emit = defineEmits<{ recommend: [] }>()
const support = computed(() => props.context.decision_support)
const contingency = computed(() => support.value?.mode === 'CONTINGENCY')
const verifiedAlert = computed(() => props.current === false || props.context.producer_alert?.level !== props.level ? null : props.context.producer_alert)
const displayLevel = computed(() => ['NINGUNA','MODERADA','GRAVE'].includes(props.level || '') ? verifiedAlert.value?.level || 'DATOS_INSUFICIENTES' : props.level)
const reference = computed(() => props.context.satellite_reference)
const imageDate = computed(() => props.context.satellite?.captured_at ? new Date(props.context.satellite.captured_at).toLocaleDateString('es-PY', { dateStyle: 'medium' }) : '')
const imageTooOld = computed(() => reference.value ? !reference.value.eligible : !!props.context.satellite?.captured_at && Date.now() - Date.parse(props.context.satellite.captured_at) > 45 * 86400000)
const status = computed(() => ({
  NINGUNA: { title: 'Siga cuidando su cultivo', text: 'Los datos revisados no señalan una alerta. Mantenga sus recorridas.', icon: ShieldCheck, tone: 'calm' },
  MODERADA: { title: 'Conviene revisar su parcela', text: 'Hay señales que merecen una recorrida para ver cómo está el cultivo.', icon: AlertTriangle, tone: 'attention' },
  EVALUACION_PARCIAL: { title: props.stationLimitations?.length && !props.missingMeasurements?.length ? 'Revisión con los datos disponibles' : 'Hay datos por completar', text: props.stationLimitations?.length && !props.missingMeasurements?.length ? 'Usamos lo que esta estación puede medir. Algunas condiciones solo pueden revisarse en campo; la evaluación de riesgo es parcial.' : 'Tenemos datos de su parcela, pero faltan algunas mediciones para completar la evaluación.', icon: CircleHelp, tone: 'partial' },
  DATOS_INSUFICIENTES: { title: 'Faltan mediciones para evaluar', text: 'Las mediciones disponibles no alcanzan para evaluar el riesgo en toda su parcela.', icon: CircleHelp, tone: 'unknown' },
  GRAVE: { title: 'Priorice una visita a su parcela', text: 'Hay señales de riesgo alto. Revise el cultivo y consulte con su técnico.', icon: AlertTriangle, tone: 'danger' },
}[displayLevel.value || ''] || { title: 'Evaluación pendiente', text: 'Actualice el análisis para revisar los datos de su parcela.', icon: CircleHelp, tone: 'unknown' }))
const missing = computed(() => [...new Set((props.missingMeasurements || []).map(label => {
  const lower = label.toLowerCase()
  if (lower.includes('mojado foliar')) return 'Tiempo con hojas mojadas'
  if (lower.includes('tensión')) return 'Agua disponible en el suelo'
  if (lower.includes('temperatura del suelo')) return 'Temperatura del suelo'
  return label.replace(/\s+(mayor|menor|igual|entre)\b.*$/i, '')
}))])
const hasSatelliteValues = computed(() => Boolean(props.context.satellite && [props.context.satellite.ndvi, ...Object.values(props.context.satellite.indices || {})].some(value => typeof value === 'number' && Number.isFinite(value))))
const noVisitMessage = computed(() => props.current === false
  ? 'Actualice el análisis para ubicar los lugares a revisar.'
  : !props.context.satellite ? 'Necesitamos una imagen útil para ubicar un lugar a revisar.'
  : imageTooOld.value ? `La imagen del ${imageDate.value} queda como antecedente. Para la recorrida de hoy, compare hojas, tallos y humedad en distintas zonas; esa imagen ya no permite ubicar una afectación actual.`
  : !props.results.length ? 'Genere las recomendaciones para revisar si hay un lugar que convenga visitar.'
  : 'El análisis no identificó un lugar concreto para señalarle. Esto no descarta problemas en el cultivo; mantenga su recorrida habitual.')
const advice = computed(() => props.results.find(result => result.purpose === 'ORCHESTRATOR'))
const visits = computed(() => {
  if (props.current === false || !props.context.satellite || imageTooOld.value) return []
  const seen = new Set<string>()
  return props.results.flatMap(result => {
    const point = result.field_review
    if (!point || !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)
      || Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180
      || Date.parse(point.captured_at) !== Date.parse(props.context.satellite!.captured_at)) return []
    const key = `${point.latitude.toFixed(6)},${point.longitude.toFixed(6)}`
    if (seen.has(key)) return []
    seen.add(key)
    return [{ ...point, url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${point.latitude},${point.longitude}`)}` }]
  })
})
const days = computed(() => props.context.forecast.days.slice(0, 3).map(day => {
  const rain = day.variables?.precipitation_mm?.value ?? day.precipitation_mm
  return { date: day.date, rain: rain == null ? null : rain,
    label: rain == null ? 'Sin dato de lluvia' : rain > 0 ? 'Se espera lluvia' : 'Sin lluvia prevista' }
}))
const dayLabel = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('es-PY', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
</script>
<template>
  <div class="producer-summary" aria-label="Resumen sencillo para productor">
    <section class="producer-card state-card" :class="status.tone">
      <component :is="status.icon" class="card-icon" aria-hidden="true" /><div><span class="step">CÓMO ESTÁ MI PARCELA</span><span v-if="verifiedAlert" class="producer-alert" :class="verifiedAlert.color" role="status"><i aria-hidden="true"/>{{ verifiedAlert.label }}</span><h2>{{ contingency ? support?.title : status.title }}</h2><p>{{ contingency ? support?.summary : status.text }}</p>
      <template v-if="contingency"><ul class="contingency-actions"><li v-for="action in support?.actions" :key="action">{{ action }}</li></ul><small>Orientación preventiva. La evaluación de enfermedades sigue siendo parcial.</small><details v-if="support?.sources.length"><summary>En qué nos basamos</summary><ul><li v-for="source in support.sources" :key="source">{{ source }}</li></ul><p v-for="signal in support.signals.slice(0, 3)" :key="`${signal.station_id}-${signal.text}`">Se observó: {{ signal.text }}</p></details></template>
      <details v-if="missing.length && ['EVALUACION_PARCIAL', 'DATOS_INSUFICIENTES'].includes(level || '')" class="missing-measurements"><summary>Qué falta para completar la evaluación</summary><ul><li v-for="measurement in missing" :key="measurement">{{ measurement }}</li></ul></details>
      <p v-if="stationLimitations?.length" class="station-scope-note">Esta estación no permite evaluar todos los aspectos del suelo y las hojas. Eso forma parte del alcance de su equipo o de su integración.</p>
      <p v-if="hasSatelliteValues && ['EVALUACION_PARCIAL', 'DATOS_INSUFICIENTES'].includes(level || '')" class="satellite-available">{{ Number(context.satellite?.quality?.valid_coverage_percentage) === 100 ? stationLimitations?.length && !missingMeasurements?.length ? 'La imagen sí cubre toda su parcela. Los sensores de la estación y el satélite aportan información diferente.' : 'La imagen sí cubre toda su parcela. Lo que falta son mediciones de la estación.' : 'Sí hay datos de la imagen. No reemplazan las mediciones de la estación.' }}</p></div>
    </section>
    <section class="producer-card visit-card">
      <header><Footprints aria-hidden="true" /><div><span class="step">DÓNDE REVISAR</span><h2>Su próxima recorrida</h2></div></header>
      <template v-if="visits.length">
        <article v-for="(visit, index) in visits" :key="visit.url" class="visit-point"><h3><MapPin aria-hidden="true" /> Lugar {{ index + 1 }} para revisar</h3><p>{{ widgetSummary(visit.reason, 210) }}</p><p><strong>Al llegar:</strong> {{ widgetSummary(visit.check, 240) }}</p><a :href="visit.url" class="visit-button" target="_blank" rel="noopener noreferrer"><MapPin aria-hidden="true" /> Ir a este lugar con Maps</a></article>
        <small>Referencia: imagen del {{ imageDate }}. El cultivo puede haber cambiado; compruebe cómo está hoy antes de aplicar un tratamiento.</small>
      </template>
      <p v-else>{{ noVisitMessage }}</p>
    </section>
    <section class="producer-card advice-card"><header><Sprout aria-hidden="true" /><div><span class="step">QUÉ HACER</span><h2>Consejo para su cultivo</h2></div></header>
      <template v-if="advice"><p class="main-advice">{{ widgetSummary(advice.markdown, 320) }}</p><details><summary>Leer el consejo completo</summary><MarkdownContent :content="advice.markdown" /></details></template>
      <p v-else>Consulte qué revisar según el cultivo y su momento de crecimiento.</p>
      <button type="button" class="btn btn-primary" :disabled="busy" @click="emit('recommend')">{{ busy ? 'Preparando consejo…' : advice ? 'Actualizar consejo' : 'Ver qué me recomiendan' }}</button>
    </section>
    <section class="producer-card crop-card"><header><Sprout aria-hidden="true" /><h2>Su cultivo está en esta etapa</h2></header><strong>{{ context.phenology.stage_name }}</strong><p>{{ context.phenology.days_after_planting }} días desde que sembró.</p><progress v-if="context.phenology.stage_progress_pct != null" :value="context.phenology.stage_progress_pct" max="100" aria-label="Avance estimado de esta etapa del cultivo" /><small>Etapa estimada según la fecha de siembra.</small></section>
    <section class="producer-card weather-card"><header><CloudRain aria-hidden="true" /><h2>Los próximos días</h2></header><div class="weather-days"><article v-for="day in days" :key="day.date"><CloudRain v-if="day.rain != null && day.rain > 0" aria-hidden="true" /><CircleHelp v-else-if="day.rain == null" aria-hidden="true" /><Sun v-else aria-hidden="true" /><strong>{{ dayLabel(day.date) }}</strong><p>{{ day.label }}</p></article></div><p v-if="!days.length">El pronóstico aún no está disponible.</p><small>El pronóstico puede cambiar. Revíselo antes de salir.</small></section>
  </div>
</template>
<style scoped>
.producer-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;padding:20px 0;color:#244737}.producer-card{padding:24px;border:1px solid #dce7dd;border-radius:20px;background:white;display:grid;gap:14px;align-content:start}.producer-card h2{font-size:1.3rem;line-height:1.3;margin:0}.producer-card h3{font-size:1.05rem;margin:0;display:flex;gap:8px;align-items:center}.producer-card p{margin:0;font-size:1rem;line-height:1.65}.producer-card small{font-size:.86rem;line-height:1.5;color:#5c6e61}.producer-card header{display:flex;gap:12px;align-items:center}.producer-card svg{width:26px;height:26px;flex-shrink:0}.step{display:block;font-size:.74rem;letter-spacing:.06em;font-weight:750;margin-bottom:6px}.state-card{grid-column:1/-1;display:flex;align-items:center;background:#eff7ef}.state-card .card-icon{width:40px;height:40px}.state-card.attention{background:#fff4dd;border-color:#e8cf93}.state-card.unknown{background:#f1f4f5}.state-card.partial{background:#f0f5fa;border-color:#bdd3e4}.missing-measurements{margin-top:12px;font-size:.95rem;line-height:1.55}.missing-measurements ul{margin:6px 0;padding-left:22px}.station-scope-note{margin-top:10px!important;font-size:.92rem!important}.state-card .satellite-available{margin-top:12px;padding-top:12px;border-top:1px solid #d5e1e6;font-size:.93rem}.visit-card{background:#f7faf4;border:2px solid #b9d2a8}.visit-point{display:grid;gap:12px;border-top:1px solid #dce7dd;padding-top:16px}.visit-button{display:flex;justify-content:center;align-items:center;gap:10px;text-decoration:none;background:#27613c;color:white;border-radius:13px;padding:15px;font-size:1rem;font-weight:700;min-height:48px}.visit-button:focus-visible{outline:3px solid #d68c21;outline-offset:4px}.producer-card .btn{min-height:48px;white-space:normal}.producer-card details{font-size:.93rem;line-height:1.6}.producer-card summary{cursor:pointer;padding:8px 0;font-weight:650}.crop-card progress{width:100%;height:14px;accent-color:#427b43}.weather-days{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.weather-days article{display:grid;justify-items:center;align-content:start;text-align:center;gap:8px;padding:12px 6px;border-radius:12px;background:#f2f6fa}.weather-days p{font-size:.87rem;line-height:1.4}.weather-days strong{text-transform:capitalize;font-size:.85rem}@media(max-width:700px){.producer-summary{grid-template-columns:1fr;gap:14px}.producer-card{padding:20px}.producer-card h2{font-size:1.2rem}.state-card{grid-column:auto}}
</style>

<style scoped>.producer-alert{display:inline-flex;align-items:center;gap:7px;padding:7px 12px;margin:0 0 12px;border-radius:20px;font-size:.88rem;font-weight:750}.producer-alert i{width:9px;height:9px;border-radius:50%;background:currentColor}.producer-alert.green{background:#dff1e4;color:#23623a}.producer-alert.yellow{background:#fff0bf;color:#765300}.producer-alert.red{background:#ffe2df;color:#a22b22}.state-card.danger{background:#fff0ed;border-color:#e8b5af}</style>
