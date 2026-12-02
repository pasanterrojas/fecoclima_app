<script setup lang="ts">
import { RefreshCw } from 'lucide-vue-next'
defineProps<{ technical: boolean; current: number; total: number; label: string }>()
const elapsed = ref(0)
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  const started = Date.now()
  timer = setInterval(() => { elapsed.value = Math.floor((Date.now() - started) / 1000) }, 1000)
})
onBeforeUnmount(() => { if (timer) clearInterval(timer) })
</script>

<template>
  <aside class="view-progress" aria-label="Adaptación de la vista" aria-busy="true">
    <RefreshCw class="view-spinner" aria-hidden="true" />
    <div>
      <div role="status" aria-live="polite" aria-atomic="true">
        <strong>Adaptando explicaciones para {{ technical ? 'técnico' : 'productor' }}</strong>
        <p>{{ current }} de {{ total }} · {{ label }}</p>
      </div>
      <progress :value="current - 1" :max="total" aria-label="Módulos adaptados" />
      <small>La IA está preparando el lenguaje de esta vista. Al terminar podrá iniciar un nuevo análisis. Sus datos y la parcela se conservan.</small>
      <small v-if="elapsed >= 30">La consulta sigue en curso y puede tardar unos minutos.</small>
    </div>
    <span class="elapsed" aria-hidden="true">{{ elapsed }} s</span>
  </aside>
</template>

<style scoped>
.view-progress{position:sticky;top:12px;z-index:30;display:flex;align-items:flex-start;gap:14px;margin:16px 0;padding:18px;border:1px solid #a6cfe6;border-radius:16px;background:#eff8ff;color:#144e73;box-shadow:0 8px 24px #00448118}.view-progress>div{flex:1;min-width:0}.view-progress strong{font-size:.95rem}.view-progress p{margin:6px 0;font-size:.85rem}.view-progress small{display:block;line-height:1.5;font-size:.78rem}.view-progress progress{display:block;width:100%;height:7px;margin:10px 0;accent-color:#0072b5}.view-spinner{flex-shrink:0;animation:view-spin 1.5s linear infinite}.elapsed{font-size:.8rem;white-space:nowrap}@keyframes view-spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.view-spinner{animation:none}}@media(max-width:600px){.view-progress{gap:10px;padding:14px;top:6px}}
</style>
