<script setup lang="ts">
/** Trois cartes : la file ou la pile, l'ordre de visite, et les statistiques / résultat final. */
import { computed } from 'vue'
import { NodeColor } from '../algorithms/traversal/nodeColor'
import { StepType } from '../algorithms/traversal/stepType'
import type { Structure } from '../algorithms/traversal/traversalAlgorithm'
import type { Id, NodeDto } from '../types/graph'
import type { TraversalStepDto } from '../types/traversal'

const props = defineProps<{
  nodes: NodeDto[]
  edgeCount: number
  /** FILE (BFS) ou PILE (DFS) : change le titre et le sens de lecture. */
  structure: Structure
  step: TraversalStepDto | null
}>()

const labels = computed(() => new Map(props.nodes.map((node) => [node.id, node.label] as [Id, string])))
const labelOf = (id: Id): string => labels.value.get(id) ?? String(id)

const frontier = computed(() => props.step?.frontier ?? [])
const order = computed(() => props.step?.visitOrder ?? [])
const isQueue = computed(() => props.structure === 'FILE')
const done = computed(() => props.step?.type === StepType.END)

/** Sommets restés blancs à la fin : inaccessibles depuis le départ. */
const unreached = computed<string[]>(() => {
  const step = props.step
  if (!done.value || step === null) return []
  return props.nodes.filter((node) => step.colors[node.id] === NodeColor.WHITE).map((node) => node.label)
})
</script>

<template>
  <div class="stack">
    <section class="card">
      <h2>{{ isQueue ? 'File (FIFO)' : 'Pile (LIFO)' }}</h2>
      <div class="structure">
        <span class="end">{{ isQueue ? 'défiler ←' : 'fond' }}</span>
        <TransitionGroup name="cell" tag="div" class="cells">
          <span v-for="id in frontier" :key="id" class="cell">{{ labelOf(id) }}</span>
        </TransitionGroup>
        <span class="end">{{ isQueue ? '← enfiler' : '← sommet' }}</span>
      </div>
      <p v-if="!frontier.length" class="muted empty">{{ isQueue ? 'File vide' : 'Pile vide' }}</p>
    </section>

    <section class="card">
      <h2>Ordre de visite</h2>
      <div v-if="order.length" class="chips">
        <span v-for="(id, i) in order" :key="id" class="chip"><b>{{ i + 1 }}</b> {{ labelOf(id) }}</span>
      </div>
      <p v-else class="muted">Aucun sommet visité pour l’instant.</p>
    </section>

    <section class="card stats" :class="{ done }">
      <h2>{{ done ? 'Résultat final ✓' : 'Statistiques' }}</h2>
      <dl>
        <div>
          <dt>Sommets visités</dt>
          <dd>{{ order.length }} / {{ nodes.length }}</dd>
        </div>
        <div>
          <dt>Arêtes examinées</dt>
          <dd>{{ step?.examinedEdgeCount ?? 0 }} / {{ edgeCount }}</dd>
        </div>
        <div>
          <dt>Voisins examinés</dt>
          <dd>{{ step?.checkCount ?? 0 }}</dd>
        </div>
      </dl>
      <p v-if="done" class="summary">
        Ordre : <b>{{ order.map(labelOf).join(' → ') }}</b>
      </p>
      <p v-if="unreached.length" class="muted">Non atteints depuis le départ : {{ unreached.join(', ') }}</p>
      <p class="muted note">
        « Arêtes examinées » compte chaque arête une fois ; « voisins examinés » compte chaque lecture de la
        liste d’adjacence (une arête non orientée est lue depuis ses deux extrémités).
      </p>
    </section>
  </div>
</template>

<style scoped>
.stack {
  display: grid;
  gap: 0.9rem;
}
.structure {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 2.6rem;
  overflow-x: auto;
}
.end {
  font-size: 0.72rem;
  color: var(--muted);
  white-space: nowrap;
}
.cells {
  display: flex;
  gap: 0.35rem;
  flex: 1;
  min-height: 2.4rem;
  align-items: center;
  padding: 0.2rem 0.4rem;
  border-block: 2px solid var(--border);
}
.cell {
  min-width: 2.2rem;
  height: 2.2rem;
  display: grid;
  place-items: center;
  border-radius: 6px;
  font-weight: 700;
  background: var(--gray-fill);
  color: var(--gray-text);
  border: 2px solid var(--gray-stroke);
}
.cell-enter-active,
.cell-leave-active {
  transition: all 0.3s ease;
}
.cell-enter-from {
  opacity: 0;
  transform: translateX(18px);
}
.cell-leave-to {
  opacity: 0;
  transform: translateX(-18px);
}
.empty {
  margin-top: 0.4rem;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.chip {
  display: inline-flex;
  gap: 0.35rem;
  align-items: center;
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  background: var(--accent-soft);
  font-size: 0.9rem;
}
.chip b {
  color: var(--primary);
}

dl {
  margin: 0;
  display: grid;
  gap: 0.35rem;
}
dl div {
  display: flex;
  justify-content: space-between;
  font-size: 0.92rem;
}
dt {
  color: var(--muted);
}
dd {
  margin: 0;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.stats.done {
  border-color: var(--success);
}
.stats.done h2 {
  color: var(--success);
}
.summary {
  margin-top: 0.7rem;
  font-size: 0.95rem;
}
.note {
  margin-top: 0.7rem;
  font-size: 0.75rem;
}
</style>