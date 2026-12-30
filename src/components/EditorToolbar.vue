<script setup lang="ts">
/** Barre d'outils de l'éditeur : choix de l'outil, graphe orienté ou non, exemple, vider. */
import { computed } from 'vue'
import type { EditorMode } from '../types/editor'

const props = defineProps<{
  /** Vrai pendant un parcours : seuls les outils qui ne modifient pas le graphe restent actifs. */
  locked: boolean
}>()

defineEmits<{ sample: []; clear: [] }>()

// `defineModel` crée une propriété ET l'événement `update:...` correspondant : c'est un v-model.
const mode = defineModel<EditorMode>('mode', { required: true })
const directed = defineModel<boolean>('directed', { required: true })

interface Tool {
  id: EditorMode
  label: string
  /** Cet outil modifie-t-il le graphe ? Si oui, il est désactivé pendant un parcours. */
  edits: boolean
  hint: string
}

const tools: Tool[] = [
  { id: 'move', label: 'Déplacer', edits: false, hint: 'Glissez un sommet pour le repositionner.' },
  { id: 'vertex', label: 'Sommet', edits: true, hint: 'Cliquez dans la zone de dessin pour ajouter un sommet.' },
  { id: 'edge', label: 'Arête', edits: true, hint: 'Cliquez sur un premier sommet, puis sur un second pour les relier.' },
  { id: 'start', label: 'Départ', edits: true, hint: 'Cliquez sur un sommet pour en faire le sommet de départ.' },
  { id: 'delete', label: 'Supprimer', edits: true, hint: 'Cliquez sur un sommet ou une arête pour la supprimer.' },
]

const hint = computed(() =>
  props.locked
    ? 'Parcours en cours : cliquez sur « Réinitialiser » pour modifier le graphe.'
    : (tools.find((tool) => tool.id === mode.value)?.hint ?? ''),
)
</script>

<template>
  <div class="toolbar card">
    <div class="row">
      <div class="tools" role="group" aria-label="Outils d’édition">
        <button
          v-for="tool in tools"
          :key="tool.id"
          class="btn tool"
          :class="{ active: mode === tool.id }"
          :disabled="locked && tool.edits"
          @click="mode = tool.id"
        >
          {{ tool.label }}
        </button>
      </div>

      <label class="check">
        <input v-model="directed" type="checkbox" :disabled="locked" />
        Graphe orienté
      </label>

      <div class="actions">
        <button class="btn" :disabled="locked" @click="$emit('sample')">Exemple</button>
        <button class="btn danger" :disabled="locked" @click="$emit('clear')">Vider</button>
      </div>
    </div>
    <p class="muted hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.toolbar {
  padding: 0.75rem 1rem;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.25rem;
  align-items: center;
}
.tools {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.check {
  display: flex;
  gap: 0.4rem;
  align-items: center;
  font-size: 0.9rem;
}
.actions {
  display: flex;
  gap: 0.4rem;
  margin-left: auto;
}
.hint {
  margin-top: 0.55rem;
}
</style>