<script setup lang="ts">
/** Commandes d'exécution : départ, algorithme, mode de calcul, et boutons du parcours. */
import { TraversalAlgorithm } from '../algorithms/traversal/traversalAlgorithm'
import type { ComputeMode } from '../composables/useTraversal'
import type { Id, NodeDto } from '../types/graph'

defineProps<{
  nodes: NodeDto[]
  started: boolean
  finished: boolean
  playing: boolean
  loading: boolean
  canStart: boolean
  /** Position de l'étape affichée (à partir de 0) et nombre total d'étapes. */
  index: number
  total: number
}>()

defineEmits<{ start: []; next: []; prev: []; play: []; pause: []; reset: [] }>()

const startId = defineModel<Id | null>('startId', { required: true })
const algorithm = defineModel<TraversalAlgorithm>('algorithm', { required: true })
const mode = defineModel<ComputeMode>('mode', { required: true })
const speed = defineModel<number>('speed', { required: true })

const algorithms = Object.values(TraversalAlgorithm)
</script>

<template>
  <section class="card">
    <h2>Exécution</h2>

    <label class="field">
      <span>Sommet de départ</span>
      <select v-model="startId" :disabled="started || !nodes.length">
        <option v-for="n in nodes" :key="n.id" :value="n.id">{{ n.label }}</option>
      </select>
    </label>

    <div class="field">
      <span>Algorithme</span>
      <div class="segmented" role="group" aria-label="Algorithme de parcours">
        <button
          v-for="a in algorithms"
          :key="a"
          class="btn algo"
          :class="{ active: algorithm === a }"
          @click="algorithm = a"
        >
          {{ a }}
        </button>
      </div>
    </div>

    <label class="field">
      <span>Calcul</span>
      <select v-model="mode" :disabled="loading">
        <option value="local">Navigateur (TypeScript)</option>
        <option value="backend">Serveur (Java)</option>
      </select>
    </label>

    <div class="row">
      <button class="btn primary" :disabled="!canStart || started || loading" @click="$emit('start')">
        {{ loading ? 'Calcul…' : '▶ Démarrer' }}
      </button>
      <button class="btn" :disabled="!started || finished" @click="$emit('next')">Étape suivante →</button>
    </div>

    <div class="row">
      <button class="btn" :disabled="!started || index <= 0" @click="$emit('prev')">← Précédente</button>
      <button
        class="btn"
        :disabled="!canStart || finished || loading"
        @click="playing ? $emit('pause') : $emit('play')"
      >
        {{ playing ? '⏸ Pause' : '⏵ Lecture auto' }}
      </button>
      <button class="btn" :disabled="!started" @click="$emit('reset')">↺ Réinitialiser</button>
    </div>

    <label class="field speed">
      <span>Vitesse</span>
      <input v-model.number="speed" type="range" min="1" max="10" step="1" />
    </label>

    <p v-if="started" class="muted">Étape {{ index + 1 }} / {{ total }}</p>
  </section>
</template>

<style scoped>
.field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 0.9rem;
  margin-bottom: 0.75rem;
}
.field select {
  min-width: 9rem;
}
.segmented {
  display: flex;
  gap: 0.4rem;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.6rem;
}
.speed input {
  flex: 1;
  max-width: 12rem;
}
</style>