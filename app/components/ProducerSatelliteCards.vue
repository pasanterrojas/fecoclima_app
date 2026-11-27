<script setup lang="ts">
import { Leaf, Sprout, ImageOff } from 'lucide-vue-next'
import type { ParcelAnalysis } from '~/types/plots'
const props = defineProps<{ scene: ParcelAnalysis['context']['satellite'] }>()
const { apiUrl } = usePublicParcelApi()
const { dateOnly } = useViewerTime()
const failed = ref<Record<string, boolean>>({})
watch(() => props.scene?.id, () => { failed.value = {} })
const cards = [
  { key: 'ndre', title: 'Clorofila', help: 'Ayuda a ver diferencias en el verdor de las hojas.', icon: Leaf },
  { key: 'ndvi', title: 'NDVI', help: 'Ayuda a ver dónde el cultivo crece con menos fuerza.', icon: Sprout },
  { key: 'savi', title: 'Vegetación', help: 'Ayuda a distinguir el cultivo del suelo descubierto.', icon: Sprout },
]
</script>
<template>
  <section class="producer-images" aria-label="Imágenes de su cultivo">
    <header><h3>Así se ve su cultivo</h3><p v-if="scene">Imagen del {{ dateOnly(scene.captured_at) }}</p></header>
    <div class="image-grid">
      <article v-for="card in cards" :key="card.key">
        <h4><component :is="card.icon" aria-hidden="true" />{{ card.title }}</h4>
        <img v-if="scene?.index_images?.[card.key] && !failed[card.key]" :src="apiUrl(scene.index_images[card.key]!)" :alt="`${card.title}: colores del cultivo dentro de su parcela`" loading="lazy" @error="failed[card.key] = true" />
        <div v-else class="missing-image"><ImageOff aria-hidden="true" /><span>Imagen aún no disponible</span></div>
        <p>{{ card.help }}</p>
        <ol v-if="scene?.index_legends?.[card.key]" class="color-key" :aria-label="`Colores de ${card.title}`"><li v-for="item in scene.index_legends[card.key]!.classes" :key="item.label"><i :style="{backgroundColor: item.color}" /></li></ol><div v-if="scene?.index_legends?.[card.key]" class="signal-range"><span>Menor señal</span><span>Mayor señal</span></div>
      </article>
    </div>
    <p class="image-help">Compare los colores dentro de su parcela. Las partes transparentes no tienen datos para evaluar.</p>
    <p v-if="Number(scene?.quality?.valid_coverage_percentage) < 100" class="cloud-note">Las nubes impiden ver una parte del terreno. Revise también esa zona en campo.</p>
  </section>
</template>
<style scoped>
.producer-images{display:grid;gap:14px;color:#244737}.producer-images h3,.producer-images h4,.producer-images p{margin:0}.producer-images header{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}.producer-images header p{font-size:.85rem;color:#596d60}.image-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.image-grid article{background:white;border:1px solid #dce7dd;border-radius:18px;padding:16px;display:grid;gap:12px;align-content:start}.image-grid h4{display:flex;align-items:center;gap:8px;font-size:1.05rem}.image-grid h4 svg{width:22px;height:22px}.image-grid img,.missing-image{width:100%;height:190px;object-fit:contain;background:#f2f5ef;border-radius:12px}.missing-image{display:flex;align-items:center;justify-content:center;gap:10px;color:#647267;font-size:.88rem}.image-grid p,.image-help,.cloud-note{font-size:.92rem;line-height:1.5}.color-key{padding:0;margin:0;list-style:none;display:flex;gap:5px}.color-key li{flex:1;min-width:0;text-align:center;font-size:.7rem;overflow-wrap:anywhere}.signal-range{display:flex;justify-content:space-between;font-size:.75rem;color:#596d60}.color-key i{display:block;height:9px;border-radius:4px;margin-bottom:5px}.cloud-note{padding:12px;background:#fff3d9;border-radius:10px}@media(max-width:650px){.image-grid{grid-template-columns:1fr}.image-grid img{height:220px}}
</style>
