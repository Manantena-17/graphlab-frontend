<script setup lang="ts">
/** Fenêtre de sauvegarde et de chargement des graphes, via le backend Spring Boot. */
import { ref, watch } from 'vue'
import { ApiError } from '../errors/apiErrors'
import { graphApi, type GraphApi } from '../services/graphApi'
import type { GraphSummaryDto } from '../types/api'
import type { GraphDto, Id } from '../types/graph'

const props = withDefaults(
  defineProps<{
    open: boolean
    /** Le graphe actuellement édité, au format du backend. */
    current: GraphDto
    /** Client du backend (remplaçable ; par défaut le vrai). */
    api?: GraphApi
  }>(),
  { api: () => graphApi },
)

const emit = defineEmits<{
  close: []
  saved: [graph: GraphDto]
  loaded: [graph: GraphDto]
  deleted: [id: Id]
}>()

const items = ref<GraphSummaryDto[]>([])
const loading = ref(false)
const error = ref('')
const name = ref('')

// À chaque ouverture : on propose le nom actuel et on charge la liste des graphes sauvegardés.
watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    name.value = props.current.name
    void run(async () => {
      items.value = await props.api.listGraphs()
    })
  },
)

/** Exécute une opération réseau en gérant l'attente et l'affichage de l'erreur. */
async function run(task: () => Promise<void>): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    await task()
  } catch (e) {
    if (e instanceof ApiError) error.value = e.message
    else throw e
  } finally {
    loading.value = false
  }
}

/** `asNew` : créer un nouveau graphe même si celui-ci existe déjà en base. */
const save = (asNew: boolean) =>
  run(async () => {
    const payload: GraphDto = { ...props.current, name: name.value.trim() || 'Sans titre' }
    const id = props.current.id
    const saved =
      !asNew && id !== null && id !== undefined
        ? await props.api.updateGraph(id, payload)
        : await props.api.createGraph(payload)
    emit('saved', saved)
    items.value = await props.api.listGraphs()
  })

const load = (id: Id) =>
  run(async () => {
    emit('loaded', await props.api.getGraph(id))
    emit('close')
  })

const remove = (id: Id) =>
  run(async () => {
    await props.api.deleteGraph(id)
    emit('deleted', id)
    items.value = await props.api.listGraphs()
  })
</script>

<template>
  <div v-if="open" class="overlay" @click.self="emit('close')">
    <div class="modal card" role="dialog" aria-modal="true" aria-label="Graphes sauvegardés">
      <header>
        <h2>Graphes sauvegardés</h2>
        <button class="btn close" @click="emit('close')">Fermer</button>
      </header>

      <div class="save">
        <input v-model="name" type="text" placeholder="Nom du graphe" />
        <button class="btn primary save-button" :disabled="loading" @click="save(false)">
          {{ current.id ? 'Mettre à jour' : 'Enregistrer' }}
        </button>
        <button v-if="current.id" class="btn save-new" :disabled="loading" @click="save(true)">
          Enregistrer sous…
        </button>
      </div>

      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-else-if="loading" class="muted">Chargement…</p>

      <ul v-if="items.length" class="list">
        <li v-for="g in items" :key="g.id">
          <div>
            <b>{{ g.name }}</b>
            <span class="muted">
              {{ g.nodeCount }} sommets · {{ g.edgeCount }} arêtes · {{ g.directed ? 'orienté' : 'non orienté' }}
            </span>
          </div>
          <div class="btns">
            <button class="btn load" :disabled="loading" @click="load(g.id)">Charger</button>
            <button class="btn danger" :disabled="loading" @click="remove(g.id)">Supprimer</button>
          </div>
        </li>
      </ul>
      <p v-else-if="!loading && !error" class="muted">Aucun graphe sauvegardé.</p>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(8, 12, 22, 0.55);
  display: grid;
  place-items: center;
  padding: 1rem;
  z-index: 10;
}
.modal {
  width: min(560px, 100%);
  max-height: 85vh;
  overflow: auto;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.8rem;
}
header h2 {
  margin: 0;
}
.save {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.9rem;
}
.save input {
  flex: 1;
  min-width: 10rem;
}
.error {
  color: var(--danger);
  font-size: 0.9rem;
  margin-bottom: 0.7rem;
}
.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.5rem;
}
.list li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  padding: 0.6rem 0.75rem;
  border: 1px solid var(--border);
  border-radius: 8px;
}
.list li > div:first-child {
  display: grid;
}
.list .muted {
  font-size: 0.8rem;
}
.btns {
  display: flex;
  gap: 0.4rem;
}
</style>