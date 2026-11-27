<script setup lang="ts">
import type { StationCapabilities } from '~/types/stationCapabilities'
const props=defineProps<{stationId:string}>()
const emit=defineEmits<{saved:[]}>()
const {request}=useApi()
const auth=useAuthStore()
const canEdit=computed(()=>['superadmin','administrador'].includes(auth.user?.role || ''))
const profile=ref<StationCapabilities>(),variables=ref<{field:string;source_field:string;label:string;unit:string}[]>([])
const manufacturer=ref(''),model=ref(''),sensors=ref<Record<string,string>>({}),mapping=ref<Record<string,{source_field:string;source_unit?:string}>>({})
const busy=ref(false),error=ref(''),notice=ref(''),loading=ref(true)
const {dateTime}=useViewerTime()
const states=[{value:'auto',label:'Detectar por la fuente'},{value:'installed',label:'Instalado (confirmado)'},{value:'not_installed',label:'No instalado (confirmado)'},{value:'not_integrated',label:'Pendiente de integrar (confirmado)'}]
async function load(){
 loading.value=true
 try {
  const result=await request<{profile:StationCapabilities;inventory:{manufacturer?:string;model?:string;sensors?:Record<string,string>};field_mapping:typeof mapping.value;variables:typeof variables.value}>(`/stations/${props.stationId}/capabilities`)
  profile.value=result.profile;variables.value=result.variables
  manufacturer.value=result.inventory.manufacturer || '';model.value=result.inventory.model || ''
  sensors.value=result.inventory.sensors || {};mapping.value=result.field_mapping || {}
 }catch{error.value='No se pudo consultar el perfil de esta estación.'}finally{loading.value=false}
}
function setMapping(field:string,source_field:string){
 if(!source_field.trim()){delete mapping.value[field];return}
 mapping.value[field]={...mapping.value[field],source_field:source_field.trim()}
}
function units(field:string,unit:string){
 const result=[unit];if(unit==='°C')result.push('°F');if(unit==='m/s')result.push('km/h');if(unit==='mm')result.push('in');if(field==='pressure_hpa')result.push('Pa');if(field==='soil_moisture_pct')result.push('cb');return result
}
async function save(){
 busy.value=true;error.value='';notice.value=''
 try{
  const result=await request<{requires_sync:boolean}>(`/stations/${props.stationId}/capabilities`,{method:'PUT',body:{manufacturer:manufacturer.value,model:model.value,sensors:sensors.value,field_mapping:mapping.value}})
  await load();emit('saved')
  notice.value=result.requires_sync?'Inventario guardado. Cambió la correspondencia: sincronice lecturas y genere un análisis nuevo.':'Inventario guardado. Los próximos análisis usarán las capacidades de esta estación.'
 }catch(e:any){error.value=e?.data?.detail || 'No se pudo guardar la configuración de sensores.'}finally{busy.value=false}
}
watch(()=>props.stationId,()=>{void load()},{immediate:true})
</script>
<template>
 <section class="sensor-capabilities card card-body" aria-label="Sensores y capacidades de esta estación">
  <h2>Sensores y capacidades</h2><p>Revise lo que la fuente realmente entrega. Confirme el inventario físico cuando conozca el equipo; no deduzca ausencia de sensores por valores vacíos.</p>
  <p v-if="error" role="alert" class="notice notice-warning">{{error}}</p><p v-if="notice" role="status" class="notice">{{notice}}</p>
  <p v-if="loading">Consultando capacidades…</p>
  <template v-else>
   <div class="hardware-fields"><label><span class="label">Marca / fabricante</span><input v-model.trim="manufacturer" class="input" maxlength="100" placeholder="Sin confirmar" :disabled="!canEdit || busy" /></label><label><span class="label">Modelo</span><input v-model.trim="model" class="input" maxlength="120" placeholder="Sin confirmar" :disabled="!canEdit || busy" /></label></div>
   <p v-if="profile?.checked_at">Evidencia del {{dateTime(profile.checked_at)}} · {{profile.sample_count}} muestras.</p>
   <p v-if="profile?.last_check_status==='FAILED'" class="notice notice-warning">La última consulta a la fuente falló. Se mantiene la última evidencia disponible.</p>
   <div class="table-wrap"><table><thead><tr><th>Variable</th><th>Estado detectado</th><th>Unidad</th><th>Valores válidos</th><th>Inventario confirmado</th></tr></thead><tbody><tr v-for="variable in variables" :key="variable.field"><td>{{variable.label}}<small>Campo fuente: {{profile?.fields?.[variable.field]?.source_field || variable.source_field}}</small></td><td>{{profile?.fields?.[variable.field]?.state_label || 'Pendiente'}}<small v-if="profile?.fields?.[variable.field]?.inventory_conflict">La fuente entrega valores para un sensor marcado como no instalado. Revise su correspondencia.</small></td><td>{{profile?.fields?.[variable.field]?.unit || variable.unit}}</td><td>{{profile?.fields?.[variable.field]?.valid_count ?? 0}} / {{profile?.fields?.[variable.field]?.sample_count ?? 0}}<small v-if="profile?.fields?.[variable.field]?.invalid_count">{{profile?.fields?.[variable.field]?.invalid_count}} fuera de rango</small></td><td><select :value="sensors[variable.field] || 'auto'" class="select" :disabled="!canEdit || busy" @change="sensors[variable.field]=($event.target as HTMLSelectElement).value"><option v-for="state in states" :key="state.value" :value="state.value">{{state.label}}</option></select></td></tr></tbody></table></div>
   <details class="mapping-settings"><summary>Correspondencia de campos para otro modelo de estación</summary><p>Use el nombre exacto que entrega la API. Las unidades solo se convierten cuando se declaran aquí. Para suelo, la unidad debe coincidir con la configuración del sensor.</p><div v-for="variable in variables" :key="variable.field" class="mapping-row"><label><span class="label">{{variable.label}}</span><input class="input" :value="mapping[variable.field]?.source_field || ''" :placeholder="variable.source_field" maxlength="100" :disabled="!canEdit || busy" @input="setMapping(variable.field,($event.target as HTMLInputElement).value)" /></label><label><span class="label">Unidad de origen</span><select class="select" :value="mapping[variable.field]?.source_unit || ''" :disabled="!canEdit || busy || !mapping[variable.field]" @change="mapping[variable.field]!.source_unit=($event.target as HTMLSelectElement).value || undefined"><option value="">Unidad del contrato de integración</option><option v-for="unit in units(variable.field,variable.unit)" :key="unit" :value="unit">{{unit}}</option></select></label></div></details>
   <p v-if="profile?.unmapped_source_fields?.length" class="notice">Campos numéricos aún sin integrar: {{profile.unmapped_source_fields.join(', ')}}</p>
   <button v-if="canEdit" type="button" class="btn btn-primary" :disabled="busy" @click="save">{{busy?'Guardando…':'Guardar inventario y correspondencias'}}</button>
  </template>
 </section>
</template>
<style scoped>.sensor-capabilities{margin-top:22px}.sensor-capabilities h2{margin:0 0 12px}.sensor-capabilities p{line-height:1.6;color:var(--fc-text-muted)}.hardware-fields,.mapping-row{display:grid;grid-template-columns:1fr 1fr;gap:15px;margin:15px 0}.hardware-fields label,.mapping-row label{display:grid;gap:6px}.sensor-capabilities small{display:block;margin-top:5px;color:var(--fc-text-muted);font-size:.75rem}.sensor-capabilities td .select{min-width:200px}.mapping-settings{padding:16px;margin:20px 0;border:1px solid var(--fc-border);border-radius:12px}.mapping-settings summary{cursor:pointer;font-weight:700}.sensor-capabilities>.btn{margin-top:15px;align-self:start}@media(max-width:650px){.hardware-fields,.mapping-row{grid-template-columns:1fr}}</style>
