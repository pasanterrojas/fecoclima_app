#!/usr/bin/env node
/** Verify provenance, geometry, missing values, conversion and SVG injection guards. */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import ts from 'typescript'
const source = await readFile(new URL('../app/utils/stationBulletin.ts', import.meta.url), 'utf8')
const module = { exports: {} }
vm.runInNewContext(ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText, { exports:module.exports, Intl, Date })
const { normalizeBulletinDays, bulletinMap, renderStationBulletin } = module.exports
const rows = [
 {date:'2026-11-25', precipitation_mm:123},
 {date:'2026-11-26', variables:{precipitation_mm:{value:0},wind_speed_ms:{value:10}},temperature_min_c:18,temperature_max_c:30},
 {date:'2026-11-27', precipitation_mm:null, wind_speed_ms:-5},
 {date:'2026-11-26',precipitation_mm:999},
 {date:'2026-02-30',precipitation_mm:999},
 {date:'2026-11-28',precipitation_mm:'12'},
]
const days = normalizeBulletinDays(rows, '2026-11-26')
assert.equal(days.length,3)
assert.equal(days[0].precipitation_mm,0)
assert.equal(days[0].wind_speed_ms,10)
assert.equal(days[1].wind_speed_ms,null)
assert.equal(days[1].precipitation_mm,null)
assert.equal(days[2].precipitation_mm,null)
const station = {id:'test',name:'Estación <segura>',latitude:-25.3,longitude:-57.63,influence_geojson:{type:'Polygon',coordinates:[[[-57.65,-25.32],[-57.61,-25.32],[-57.61,-25.28],[-57.65,-25.28],[-57.65,-25.32]]]}}
const map = bulletinMap(station)
assert(map.path.startsWith('M'))
assert(map.marker.x>60 && map.marker.x<500)
assert.equal(bulletinMap({...station,influence_geojson:null}),null)
assert.equal(bulletinMap({...station,influence_geojson:{type:'Polygon',coordinates:[[ [NaN,10],[0,0],[0,1],[NaN,10] ]]}}),null)
assert.equal(bulletinMap({...station,influence_geojson:{type:'Point',coordinates:[-57,-25]}}),null)
const svg = renderStationBulletin({station,days,title:'<script>alert(1)</script>',note:'<image href="https://invalid" onload="alert(1)"/>',source:'Fuente & técnica',createdAt:'2026-11-26T20:00:00Z'})
assert(!svg.includes('<script>'))
assert(!svg.includes('<image href='))
assert(svg.includes('&lt;script&gt;'))
assert(svg.includes('36 km/h'),'10 m/s converted to 36 km/h, without calling it a gust')
assert(svg.includes('0 mm'),'real zero rain is not missing')
assert(svg.includes('Sin dato'),'partial data does not become zero')
assert(svg.includes('no es un aviso oficial'))
assert(svg.includes('Fecha de emisión del pronóstico no disponible'))
assert(svg.includes('2026-11-26 al 2026-11-28'))
assert(!svg.includes('123 mm'))
assert(!svg.includes('999 mm'))
console.log('Station bulletin geometry, forecast dates, missing data, wind units, provenance and SVG safety verified.')
