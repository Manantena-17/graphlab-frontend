<script setup lang="ts">
/** Pseudo-code de l'algorithme choisi, avec la ligne de l'étape en cours surlignée. */
import { computed } from 'vue'
import { PSEUDO_CODE } from '../algorithms/traversal/pseudoCode'
import type { TraversalAlgorithm } from '../algorithms/traversal/traversalAlgorithm'
import type { TraversalStepDto } from '../types/traversal'

const props = defineProps<{
  algorithm: TraversalAlgorithm
  step: TraversalStepDto | null
}>()

const code = computed(() => PSEUDO_CODE[props.algorithm])
const active = computed(() => (props.step === null ? -1 : code.value.lineOf[props.step.type]))
</script>

<template>
  <section class="card">
    <h2>Pseudo-code {{ algorithm }}</h2>
    <div class="code">
      <div v-for="(line, i) in code.lines" :key="i" class="line" :class="{ on: i === active }">{{ line }}</div>
    </div>
  </section>
</template>

<style scoped>
.code {
  font-family: ui-monospace, 'Cascadia Code', Menlo, Consolas, monospace;
  font-size: 0.82rem;
  overflow-x: auto;
}
.line {
  white-space: pre;
  padding: 0.1rem 0.5rem;
  border-left: 3px solid transparent;
  border-radius: 3px;
  transition: background 0.2s;
}
.line.on {
  background: var(--accent-soft);
  border-left-color: var(--primary);
  font-weight: 600;
}
</style>