<script setup lang="ts">
interface CopernicusStatus {
  integration_id: string | null
  client_id: string
  has_secret: boolean
  credential_source: 'database' | 'environment' | 'missing'
  processing_backend: 'OPEN_DATA' | 'SENTINEL_HUB'
  radar_enabled: boolean
  last_result: string | null
}
const { request } = useApi()
const status = ref<CopernicusStatus | null>(null)
const clientId = ref('')
const clientSecret = ref('')
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const notice = ref('')
function messageOf(e: any) { return typeof e?.data?.detail === 'string' ? e.data.detail : 'No se pudo actualizar la configuración de Copernicus.' }
async function load() {
  loading.value = true
  error.value = ''
  try {
    status.value = await request<CopernicusStatus>('/integrations/copernicus/settings')
    clientId.value = status.value.client_id
  } catch (e) { error.value = messageOf(e) }
  finally { loading.value = false }
}
async function save() {
  if (saving.value) return
  saving.value = true
  error.value = ''; notice.value = ''
  try {
    status.value = await request<CopernicusStatus>('/integrations/copernicus/settings', {
      method: 'PUT', body: { client_id: clientId.value.trim(), client_secret: clientSecret.value.trim() || null },
    })
    clientId.value = status.value.client_id
    notice.value = 'Credenciales guardadas y activadas. Se usarán en las próximas solicitudes a Copernicus. No se ha realizado una prueba de conexión ni cambiado el proveedor de imágenes.'
  } catch (e) { error.value = messageOf(e) }
  finally { clientSecret.value = ''; saving.value = false }
}
onMounted(load)
onBeforeUnmount(() => { clientSecret.value = '' })
</script>
<template>
  <section class="panel copernicus-settings" aria-labelledby="copernicus-settings-title">
    <header><h2 id="copernicus-settings-title">Configuración de Copernicus</h2><p>Agregue o renueve el Client ID y el Client Secret de su aplicación de Copernicus Data Space.</p></header>
    <p v-if="loading" role="status">Consultando configuración…</p>
    <p v-if="error" class="notice notice-warning" role="alert">{{ error }}</p>
    <button v-if="!status && !loading" type="button" class="btn btn-light" @click="load">Volver a consultar</button>
    <template v-if="status && !loading">
      <p class="notice">{{ status.processing_backend === 'OPEN_DATA' ? 'Imágenes ópticas: datos abiertos de Earth Search/AWS. Este modo no usa el cupo de procesamiento de Sentinel Hub.' : 'Imágenes ópticas: Sentinel Hub de Copernicus. Este modo depende del cupo disponible en la cuenta.' }}<span v-if="status.radar_enabled"> El radar está habilitado y puede utilizar servicios de Copernicus con cupo.</span></p>
      <p>{{ status.has_secret ? (status.credential_source === 'database' ? 'Secreto guardado de forma cifrada.' : 'Secreto configurado en el servidor; puede administrarlo aquí al guardar.') : 'Todavía no hay un Client Secret configurado.' }}</p>
      <form @submit.prevent="save">
        <div class="credential-grid">
          <label><span class="label">Client ID</span><input v-model="clientId" class="input" required maxlength="512" autocomplete="off" :disabled="saving" /></label>
          <label><span class="label">Client Secret</span><input v-model="clientSecret" class="input" type="password" maxlength="8192" autocomplete="new-password" :required="!status.has_secret" :disabled="saving" :placeholder="status.has_secret ? 'Dejar vacío para conservar el secreto actual' : 'Pegue el Client Secret'" /></label>
        </div>
        <small>El secreto no se muestra ni se guarda en el almacenamiento del navegador. Actualizar la llave no repone el cupo agotado de esa cuenta.</small>
        <footer><button type="submit" class="btn btn-primary" :disabled="saving || !clientId.trim()">{{ saving ? 'Guardando…' : 'Guardar credenciales de Copernicus' }}</button><NuxtLink v-if="status.integration_id" class="btn btn-light" :to="`/fecoclima-ia/admin/integraciones/${status.integration_id}`">Ver integración y diagnóstico</NuxtLink></footer>
      </form>
      <p v-if="notice" role="status">{{ notice }}</p>
    </template>
  </section>
</template>
<style scoped>
.copernicus-settings{padding:22px;margin-bottom:24px;display:grid;gap:12px}.copernicus-settings h2,.copernicus-settings p{margin:0}.copernicus-settings header,.copernicus-settings form{display:grid;gap:14px}.credential-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.credential-grid label{display:grid;gap:6px}.copernicus-settings small{color:var(--fc-text-muted)}.copernicus-settings footer{display:flex;flex-wrap:wrap;gap:10px}@media(max-width:650px){.credential-grid{grid-template-columns:1fr}}
</style>
