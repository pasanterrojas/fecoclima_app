<script setup lang="ts">
import { RadioTower, RefreshCw } from 'lucide-vue-next'
import type { StationCapabilities } from '~/types/stationCapabilities'
const { request } = useApi()
const auth = useAuthStore()
const canAudit = computed(() => ['superadmin','administrador'].includes(auth.user?.role || ''))
const rows = ref<{station_id:string;name:string;active:boolean;profile:StationCapabilities}[]>([])
const busy = ref(false), error = ref(''), notice = ref('')
const { dateTime } = useViewerTime()
let generation = 0
onBeforeUnmount(() => { generation++ })
async function load() { rows.value = (await request<{items:typeof rows.value}>('/stations/capabilities')).items }
async function audit() {
  const current = ++generation
  busy.value = true; error.value = ''; notice.value = ''
  try {
    const result = await request<{items:{station_id:string;status:string}[]}>('/stations/capabilities/audit', {method:'POST'})
    const ids = new Set(result.items.filter(row => ['PENDING','ALREADY_PENDING'].includes(row.status)).map(row => row.station_id))
    notice.value = ids.size ? 'Consultando las fuentes por estación. Puede seguir trabajando; no se consulta Copernicus.' : 'Se reutilizó la verificación reciente para evitar consultas repetidas.'
    await load()
    for (let attempt=0;ids.size && attempt<36;attempt++) {
      await new Promise(resolve => globalThis.setTimeout(resolve,5000))
      if (generation !== current) return
      const jobs=await request<{items:{status:string;payload:{station_id?:string}}[]}>('/jobs',{query:{job_type:'STATION_CAPABILITIES_AUDIT',limit:250}})
      await load()
      const pending=jobs.items.some(job => ids.has(job.payload.station_id || '') && ['PENDING','RUNNING'].includes(job.status))
      if (!pending) { notice.value='Verificación terminada. Revise el estado de cada estación.'; break }
      if (attempt===35)notice.value='La verificación continúa en segundo plano. Puede volver a esta pantalla más tarde.'
    }
  } catch { error.value='No se pudo completar la consulta. Se conservan los perfiles disponibles.' }
  finally { if(generation===current)busy.value=false }
}
const count = (profile:StationCapabilities,states:string[]) => Object.values(profile.fields || {}).filter(field => states.includes(field.state)).length
onMounted(() => { void load().catch(() => {error.value='No se pudo cargar el inventario de variables.'}) })
</script>
<template>
  <section class="capabilities-audit card card-body" aria-label="Auditoría de sensores por estación">
    <header><div><h2><RadioTower aria-hidden="true" /> Qué entrega cada estación</h2><p>Capacidades detectadas por fuente. Los campos vacíos no confirman que un sensor no esté instalado.</p></div><button v-if="canAudit" class="btn btn-primary" :disabled="busy" @click="audit"><RefreshCw :class="{spin:busy}" />{{busy?'Verificando estaciones…':'Verificar todas las estaciones'}}</button></header>
    <p v-if="notice" role="status" class="notice">{{notice}}</p><p v-if="error" role="alert" class="notice notice-warning">{{error}}</p>
    <div class="table-wrap"><table><thead><tr><th>Estación</th><th>Entrega datos</th><th>No reportados</th><th>Requieren configuración</th><th>Lecturas atrasadas / inválidas</th><th>Última verificación</th></tr></thead><tbody><tr v-for="row in rows" :key="row.station_id"><td><NuxtLink :to="`/fecoclima-ia/admin/estaciones/${row.station_id}`">{{row.name}}</NuxtLink><small>{{row.profile.manufacturer || 'Marca sin confirmar'}} · {{row.profile.model || 'Modelo sin confirmar'}}</small></td><td>{{count(row.profile,['AVAILABLE'])}}</td><td>{{count(row.profile,['NOT_REPORTED','NOT_INSTALLED','NOT_INTEGRATED'])}}</td><td>{{count(row.profile,['UNCONFIGURED','UNMAPPED','MAPPING_PENDING'])}}</td><td>{{count(row.profile,['STALE','NO_RECENT_DATA','INVALID_DATA'])}}</td><td>{{row.profile.checked_at?dateTime(row.profile.checked_at):'Pendiente'}}<small v-if="row.profile.last_check_status==='FAILED'">La última consulta falló; se conserva la evidencia anterior.</small></td></tr><tr v-if="!rows.length"><td colspan="6">Sin perfiles disponibles todavía.</td></tr></tbody></table></div>
  </section>
</template>
<style scoped>.capabilities-audit{margin-top:24px}.capabilities-audit header{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}.capabilities-audit h2{display:flex;align-items:center;gap:9px;font-size:1.2rem;margin:0 0 8px}.capabilities-audit h2 svg{width:24px}.capabilities-audit p{line-height:1.6;color:var(--fc-text-muted)}.capabilities-audit small{display:block;margin-top:5px;font-size:.75rem;color:var(--fc-text-muted)}.table-wrap{margin-top:15px}</style>
