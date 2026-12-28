import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StepType } from '../../algorithms/traversal/stepType'
import { TraversalAlgorithm } from '../../algorithms/traversal/traversalAlgorithm'
import { createGraphApi } from '../../services/graphApi'
import { useGraph } from '../useGraph'
import { useTraversal } from '../useTraversal'

/** Un graphe d'exemple (A..H, départ A) et un pilote de parcours prêts à l'emploi. */
function setup() {
  const graph = useGraph()
  graph.loadSample()
  const traversal = useTraversal(graph)
  return { graph, traversal }
}

const labelsOf = (traversal: ReturnType<typeof setup>['traversal']): string =>
  (traversal.result.value?.visitOrder ?? []).map((n) => n.label).join('')

describe('useTraversal : démarrer et naviguer', () => {
  it("n'a aucun parcours au départ", () => {
    const { traversal } = setup()

    expect(traversal.started.value).toBe(false)
    expect(traversal.current.value).toBeNull()
    expect(traversal.index.value).toBe(-1)
  })

  it('démarre sur la première étape (INIT)', async () => {
    const { traversal } = setup()
    await traversal.start()

    expect(traversal.started.value).toBe(true)
    expect(traversal.index.value).toBe(0)
    expect(traversal.current.value?.type).toBe(StepType.INIT)
    expect(traversal.steps.value).toHaveLength(39) // BFS sur l'exemple : 3 + 2×8 + 20
  })

  it('avance, recule, et ne recule pas avant la première étape', async () => {
    const { traversal } = setup()
    await traversal.start()

    traversal.next()
    traversal.next()
    expect(traversal.index.value).toBe(2)

    traversal.prev()
    expect(traversal.index.value).toBe(1)

    traversal.prev()
    traversal.prev()
    traversal.prev()
    expect(traversal.index.value).toBe(0)
  })

  it('atteint la fin (END) et ne va pas plus loin', async () => {
    const { traversal } = setup()
    await traversal.start()

    for (let i = 0; i < 100; i++) traversal.next()

    expect(traversal.finished.value).toBe(true)
    expect(traversal.current.value?.type).toBe(StepType.END)
    expect(traversal.index.value).toBe(38) // dernière étape
  })

  it('réinitialise pour recommencer', async () => {
    const { traversal } = setup()
    await traversal.start()
    traversal.next()

    traversal.reset()

    expect(traversal.started.value).toBe(false)
    expect(traversal.index.value).toBe(-1)
    expect(traversal.result.value).toBeNull()
  })

  it('ne démarre pas sans sommet de départ', async () => {
    const graph = useGraph()
    const traversal = useTraversal(graph)

    expect(traversal.canStart.value).toBe(false)
    await traversal.start()
    expect(traversal.started.value).toBe(false)
  })
})

describe('useTraversal : choix de l’algorithme', () => {
  it('visite en largeur par défaut (BFS)', async () => {
    const { traversal } = setup()
    await traversal.start()

    expect(labelsOf(traversal)).toBe('ABCDEFGH')
    expect(traversal.result.value?.structure).toBe('FILE')
  })

  it('visite en profondeur avec DFS', async () => {
    const { traversal } = setup()
    traversal.algorithm.value = TraversalAlgorithm.DFS
    await traversal.start()

    expect(labelsOf(traversal)).toBe('ABDFECGH')
    expect(traversal.result.value?.structure).toBe('PILE')
    expect(traversal.steps.value).toHaveLength(31) // 3 + 8 sommets + 20 lectures
  })

  it('efface le parcours quand on change d’algorithme', async () => {
    const { traversal } = setup()
    await traversal.start()

    traversal.algorithm.value = TraversalAlgorithm.DFS

    expect(traversal.started.value).toBe(false)
  })

  it('utilise le sommet de départ choisi', async () => {
    const { graph, traversal } = setup()
    const e = graph.state.nodes.find((n) => n.label === 'E')
    graph.state.startId = e?.id ?? null
    await traversal.start()

    expect(labelsOf(traversal).startsWith('E')).toBe(true)
  })
})

describe('useTraversal : lecture automatique', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('déroule le parcours jusqu’à la fin puis s’arrête', async () => {
    const { traversal } = setup()
    traversal.speed.value = 10 // 100 ms entre deux étapes
    await traversal.play()

    expect(traversal.playing.value).toBe(true)
    vi.advanceTimersByTime(100 * 60)

    expect(traversal.finished.value).toBe(true)
    expect(traversal.playing.value).toBe(false)
  })

  it('s’arrête en pause sans avancer', async () => {
    const { traversal } = setup()
    traversal.speed.value = 10
    await traversal.play()
    vi.advanceTimersByTime(300)
    traversal.pause()
    const stoppedAt = traversal.index.value

    vi.advanceTimersByTime(5000)

    expect(traversal.index.value).toBe(stoppedAt)
    expect(traversal.playing.value).toBe(false)
  })

  it('accélère quand on change la vitesse pendant la lecture', async () => {
    const { traversal } = setup()
    traversal.speed.value = 1 // 1900 ms entre deux étapes
    await traversal.play()
    vi.advanceTimersByTime(1900)
    expect(traversal.index.value).toBe(1)

    traversal.speed.value = 10 // 100 ms
    vi.advanceTimersByTime(500)

    expect(traversal.index.value).toBe(6)
  })
})

describe('useTraversal : calcul par le backend éteint', () => {
  it('affiche une erreur lisible et ne démarre pas', async () => {
    const graph = useGraph()
    graph.loadSample()
    // Le port 1 n'écoute jamais : comme un Spring Boot arrêté.
    const traversal = useTraversal(graph, createGraphApi('http://127.0.0.1:1/api'))
    traversal.mode.value = 'backend'

    await traversal.start()

    expect(traversal.error.value).toContain('injoignable')
    expect(traversal.started.value).toBe(false)
    expect(traversal.loading.value).toBe(false)
  })
})