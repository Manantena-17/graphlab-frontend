import { computed, getCurrentScope, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { runTraversal } from '../algorithms/traversal/graphTraversal'
import { StepType } from '../algorithms/traversal/stepType'
import { TraversalAlgorithm } from '../algorithms/traversal/traversalAlgorithm'
import { ApiError } from '../errors/apiErrors'
import { InvalidGraphError, NodeNotFoundError } from '../errors/graphErrors'
import { graphApi, type GraphApi } from '../services/graphApi'
import type { TraversalResultDto, TraversalStepDto } from '../types/traversal'
import type { useGraph } from './useGraph'

/** Où le parcours est calculé : dans le navigateur (TypeScript) ou par le backend (Java). */
export type ComputeMode = 'local' | 'backend'

/**
 * Pilote le parcours : démarrer, avancer, reculer, lecture automatique, réinitialiser.
 *
 * Le parcours est calculé **en une seule fois** au démarrage : on obtient la liste de toutes
 * les étapes. Ensuite, `index` indique simplement laquelle est affichée.
 *
 * @param graph l'état du graphe édité (voir useGraph)
 * @param api   le client du backend, remplaçable (par défaut : le vrai)
 */
export function useTraversal(
  graph: Pick<ReturnType<typeof useGraph>, 'state' | 'toDto'>,
  api: GraphApi = graphApi,
) {
  /* ------------------------------- Réglages ------------------------------- */
  const algorithm = ref<TraversalAlgorithm>(TraversalAlgorithm.BFS)
  const mode = ref<ComputeMode>('local')
  const speed = ref(5) // 1 (lent) … 10 (rapide)

  /* --------------------------------- État --------------------------------- */
  const result = shallowRef<TraversalResultDto | null>(null)
  const steps = shallowRef<TraversalStepDto[]>([])
  const index = ref(-1) // -1 : pas de parcours en cours
  const playing = ref(false)
  const loading = ref(false)
  const error = ref<string | null>(null)

  let timer: ReturnType<typeof setInterval> | null = null

  /* ------------------------------ Valeurs dérivées ------------------------------ */
  const started = computed(() => steps.value.length > 0)
  const current = computed<TraversalStepDto | null>(() => steps.value[index.value] ?? null)
  const finished = computed(() => current.value?.type === StepType.END)
  const canStart = computed(() => graph.state.nodes.length > 0 && graph.state.startId !== null)
  const delay = computed(() => 2100 - speed.value * 200) // millisecondes entre deux étapes

  /* -------------------------------- Actions -------------------------------- */

  /** Calcule le parcours (dans le navigateur ou par le backend) et affiche la première étape. */
  async function start(): Promise<void> {
    const startNodeId = graph.state.startId
    if (startNodeId === null || !canStart.value || loading.value) return

    pause()
    error.value = null
    loading.value = true
    try {
      const dto = graph.toDto()
      const outcome =
        mode.value === 'backend'
          ? await api.runDraftTraversal({ graph: dto, algorithm: algorithm.value, startNodeId })
          : runTraversal(dto, algorithm.value, startNodeId)

      result.value = outcome
      steps.value = outcome.steps
      index.value = 0
    } catch (e) {
      error.value = messageOf(e)
    } finally {
      loading.value = false
    }
  }

  function next(): void {
    if (index.value < steps.value.length - 1) index.value++
    if (finished.value) pause()
  }

  function prev(): void {
    if (index.value > 0) index.value--
  }

  /** Lecture automatique ; démarre le parcours s'il n'existe pas encore. */
  async function play(): Promise<void> {
    if (!started.value) await start()
    if (!started.value || finished.value) return

    playing.value = true
    stopTimer()
    timer = setInterval(next, delay.value)
  }

  function pause(): void {
    playing.value = false
    stopTimer()
  }

  /** Efface le parcours pour pouvoir recommencer (autre départ, autre algorithme). */
  function reset(): void {
    pause()
    result.value = null
    steps.value = []
    index.value = -1
    error.value = null
  }

  function stopTimer(): void {
    if (timer !== null) clearInterval(timer)
    timer = null
  }

  /* --------------------------------- Réactions --------------------------------- */

  // Changer d'algorithme ou de mode de calcul rend le parcours affiché obsolète.
  watch([algorithm, mode], () => reset(), { flush: 'sync' })

  // Changer la vitesse pendant la lecture remplace le minuteur en cours.
  watch(
    delay,
    () => {
      if (!playing.value) return
      stopTimer()
      timer = setInterval(next, delay.value)
    },
    { flush: 'sync' },
  )

  if (getCurrentScope()) onScopeDispose(pause)

  return {
    algorithm, mode, speed,
    result, steps, index, playing, loading, error,
    started, current, finished, canStart,
    start, next, prev, play, pause, reset,
  }
}

/** Message affichable pour une erreur connue ; toute autre erreur est un bug et est relancée. */
function messageOf(e: unknown): string {
  if (e instanceof ApiError) {
    return e.details.length > 0 ? `${e.message} (${e.details.join(' ; ')})` : e.message
  }
  if (e instanceof InvalidGraphError || e instanceof NodeNotFoundError) return e.message
  throw e
}