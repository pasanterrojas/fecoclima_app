<script setup lang="ts">
import { RadioTower } from 'lucide-vue-next'
import type { StationCapabilities } from '~/types/stationCapabilities'
const props=defineProps<{profile:StationCapabilities;station?:string}>()
const reporting=computed(()=>Object.values(props.profile.fields || {}).filter(field=>field.state==='AVAILABLE'))
const scope=computed(()=>Object.values(props.profile.fields || {}).filter(field=>['NOT_REPORTED','NOT_INSTALLED','NOT_INTEGRATED','UNCONFIGURED','UNMAPPED','MAPPING_PENDING'].includes(field.state)))
const incidents=computed(()=>Object.values(props.profile.fields || {}).filter(field=>['STALE','NO_RECENT_DATA','INVALID_DATA'].includes(field.state)))
</script>
<template>
 <aside class="station-capability-summary"><header><RadioTower aria-hidden="true" /><strong>{{station?`Capacidades de ${station}`:'Capacidades de la estación'}}</strong></header><p v-if="reporting.length"><b>Entrega datos:</b> {{reporting.map(field=>field.label).join(', ')}}.</p><details v-if="scope.length"><summary>Qué no puede evaluarse con la integración actual</summary><ul><li v-for="field in scope" :key="field.label"><b>{{field.label}}:</b> {{field.state_label}}.</li></ul><p>Un campo vacío no confirma ausencia física del sensor. La marca, el modelo y el inventario se revisan en Administración > Estaciones.</p></details><p v-if="incidents.length" class="capability-incident"><b>Revisar lecturas:</b> {{incidents.map(field=>field.label).join(', ')}}. Hay antecedentes o sensores confirmados, pero faltan datos recientes válidos.</p><small>La evaluación agronómica conserva todas sus condiciones y puede seguir siendo parcial.</small></aside>
</template>
<style scoped>.station-capability-summary{padding:17px;border:1px solid #cddfe9;border-radius:14px;background:#f1f7fb;margin-top:14px;display:grid;gap:9px}.station-capability-summary header{display:flex;align-items:center;gap:9px;color:#164f74}.station-capability-summary svg{width:22px;height:22px;flex-shrink:0}.station-capability-summary p,.station-capability-summary small{margin:0;line-height:1.6;font-size:.85rem;color:#4b6676}.station-capability-summary summary{cursor:pointer;font-weight:650;font-size:.85rem}.station-capability-summary li{margin:5px 0;font-size:.82rem}.capability-incident{padding:10px;border-radius:9px;background:#fff4df}</style>
