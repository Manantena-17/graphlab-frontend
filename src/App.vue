<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { structureOf } from './algorithms/traversal/traversalAlgorithm'
import EditorToolbar from './components/EditorToolbar.vue'
import GraphCanvas from './components/GraphCanvas.vue'
import PseudoCode from './components/PseudoCode.vue'
import QueuePanel from './components/QueuePanel.vue'
import SavedGraphs from './components/SavedGraphs.vue'
import TraversalControls from './components/TraversalControls.vue'
import { useGraph } from './composables/useGraph'
import { useTraversal } from './composables/useTraversal'
import type { EditorMode } from './types/editor'
import type { GraphDto, Id } from './types/graph'

/* ------------------------------ État de l'application ------------------------------ */

const graph = useGraph()
const traversal = useTraversal(graph)

const g = graph.state
const {
  algorithm, mode: computeMode, speed, steps, index, playing, loading, error,
  started, current, finished, canStart,
} = traversal

const editorMode = ref<EditorMode>('vertex')
const savedOpen = ref(false)
const notice = ref('')
const payload = computed(() => graph.toDto())

let noticeTimer: ReturnType<typeof setTimeout> | undefined
function flash(message: string): void {
  notice.value = message
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => (notice.value = ''), 3500)
}

// Pendant un parcours, le graphe est verrouillé : on repasse en mode « Déplacer ».
watch(started, (isStarted) => {
  if (isStarted) editorMode.value = 'move'
})

/* ------------------- Actions de l'utilisateur sur le graphe ------------------- */

/** Une modification n'est autorisée que hors parcours (le bouton « Réinitialiser » la rétablit). */
const whenEditable =
  <A extends unknown[]>(action: (...args: A) => void) =>
  (...args: A): void => {
    if (!started.value) action(...args)
  }

const onAddNode = whenEditable((x: number, y: number) => graph.addNode(x, y))
const onRemoveNode = whenEditable((id: Id) => graph.removeNode(id))
const onRemoveEdge = whenEditable((id: Id) => graph.removeEdge(id))
const onSetStart = whenEditable((id: Id) => {
  g.startId = id
})
const onAddEdge = whenEditable((source: Id, target: Id) => {
  const result = graph.addEdge(source, target)
  if (!result.ok) flash(result.reason)
})
const onSample = whenEditable(() => {
  graph.loadSample()
  editorMode.value = 'move'
})
const onClear = whenEditable(() => {
  graph.clear()
  editorMode.value = 'vertex'
})
const onSetDirected = whenEditable((value: boolean) => graph.setDirected(value))

/* --------------------------- Sauvegarde et chargement --------------------------- */

function onSaved(dto: GraphDto): void {
  g.id = dto.id ?? null
  g.name = dto.name
  flash('Graphe enregistré.')
}

function onLoaded(dto: GraphDto): void {
  traversal.reset()
  graph.load(dto)
  flash(`Graphe « ${dto.name} » chargé.`)
}

function onDeleted(id: Id): void {
  if (g.id === id) g.id = null
}

const hint = 'Construisez votre graphe, choisissez le sommet de départ, puis cliquez sur « Démarrer ».'
</script>

<template>
  <div class="app">
    <header class="top">
      <div>
        <h1>GraphLab <span>· Parcours en largeur et en profondeur</span></h1>
        <p class="muted">INAL 421 — Modélisation, Optimisation et Complexité Algorithmique</p>
      </div>
      <div class="top-actions">
        <input v-model="g.name" class="name" type="text" aria-label="Nom du graphe" />
        <button class="btn" @click="savedOpen = true">Sauvegarder / Charger</button>
      </div>
    </header>

    <main class="layout">
      <section class="stage">
        <EditorToolbar
          v-model:mode="editorMode"
          :directed="g.directed"
          :locked="started"
          @update:directed="onSetDirected"
          @sample="onSample"
          @clear="onClear"
        />

        <GraphCanvas
          :nodes="g.nodes"
          :edges="g.edges"
          :directed="g.directed"
          :mode="editorMode"
          :start-id="g.startId"
          :editable="!started"
          :step="current"
          @add-node="onAddNode"
          @add-edge="onAddEdge"
          @remove-node="onRemoveNode"
          @remove-edge="onRemoveEdge"
          @move-node="graph.moveNode"
          @set-start="onSetStart"
        />

        <div v-if="error" class="banner card error" role="alert">{{ error }}</div>
        <div v-else class="banner card" :class="{ done: finished }" aria-live="polite">
          <span v-if="started" class="counter">Étape {{ index + 1 }} / {{ steps.length }}</span>
          <span>{{ current?.message ?? hint }}</span>
        </div>

        <ul class="legend">
          <li><i class="dot white" /> Blanc : non visité</li>
          <li><i class="dot gray" /> Gris : découvert (dans la file ou la pile)</li>
          <li><i class="dot black" /> Noir : entièrement exploré</li>
          <li><i class="bar tree" /> Arête de l’arbre de parcours</li>
          <li><i class="bar active" /> Arête examinée</li>
        </ul>
      </section>

      <aside class="side">
        <TraversalControls
          v-model:start-id="g.startId"
          v-model:algorithm="algorithm"
          v-model:mode="computeMode"
          v-model:speed="speed"
          :nodes="g.nodes"
          :started="started"
          :finished="finished"
          :playing="playing"
          :loading="loading"
          :can-start="canStart"
          :index="index"
          :total="steps.length"
          @start="traversal.start"
          @next="traversal.next"
          @prev="traversal.prev"
          @play="traversal.play"
          @pause="traversal.pause"
          @reset="traversal.reset"
        />
        <QueuePanel
          :nodes="g.nodes"
          :edge-count="g.edges.length"
          :structure="structureOf(algorithm)"
          :step="current"
        />
        <PseudoCode :algorithm="algorithm" :step="current" />
      </aside>
    </main>

    <SavedGraphs
      :open="savedOpen"
      :current="payload"
      @close="savedOpen = false"
      @saved="onSaved"
      @loaded="onLoaded"
      @deleted="onDeleted"
    />

    <div v-if="notice" class="toast" role="status">{{ notice }}</div>
  </div>
</template>

<style scoped>
.app {
  max-width: 1320px;
  margin: 0 auto;
  padding: 1.25rem;
}
.top {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.1rem;
}
h1 {
  font-size: 1.5rem;
}
h1 span {
  font-weight: 400;
  color: var(--muted);
}
.top-actions {
  display: flex;
  gap: 0.5rem;
}
.name {
  width: 13rem;
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 1.1rem;
  align-items: start;
}
.stage,
.side {
  display: grid;
  gap: 0.9rem;
  min-width: 0;
}
.side {
  align-content: start;
}

.banner {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  min-height: 3.2rem;
  font-size: 0.95rem;
}
.banner.done {
  border-color: var(--success);
}
.banner.error {
  border-color: var(--danger);
  color: var(--danger);
}
.counter {
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--primary);
  font-size: 0.8rem;
  font-weight: 700;
  white-space: nowrap;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.2rem;
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: 0.82rem;
  color: var(--muted);
}
.legend li {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid;
  display: inline-block;
}
.dot.white {
  background: #ffffff;
  border-color: #8b95a8;
}
.dot.gray {
  background: var(--gray-fill);
  border-color: var(--gray-stroke);
}
.dot.black {
  background: #1f2937;
  border-color: #0b1220;
}
.bar {
  width: 20px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.bar.tree {
  background: #2f9e44;
}
.bar.active {
  background: #e8590c;
}

.toast {
  position: fixed;
  bottom: 1.25rem;
  left: 50%;
  transform: translateX(-50%);
  background: var(--text);
  color: var(--bg);
  padding: 0.6rem 1rem;
  border-radius: 8px;
  font-size: 0.9rem;
  box-shadow: var(--shadow);
  z-index: 20;
}

@media (max-width: 1000px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>