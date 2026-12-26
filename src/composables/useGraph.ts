import { reactive } from 'vue'
import { validateGraph } from '../algorithms/validation/graphValidator'
import { InvalidGraphError } from '../errors/graphErrors'
import type { EdgeDto, GraphDto, Id, NodeDto } from '../types/graph'

/** Sommet tel qu'il est dessiné : ses coordonnées sont toujours connues. */
export interface EditorNode extends NodeDto {
  x: number
  y: number
}

/** Arête telle qu'elle est éditée : elle a toujours un identifiant et un poids. */
export interface EditorEdge extends EdgeDto {
  id: Id
  weight: number
}

/** Tout ce que l'écran affiche et modifie. */
export interface GraphState {
  /** Identifiant en base ; null tant que le graphe n'est pas sauvegardé. */
  id: Id | null
  name: string
  directed: boolean
  nodes: EditorNode[]
  edges: EditorEdge[]
  /** Sommet de départ du parcours. */
  startId: Id | null
}

/** Résultat d'un ajout d'arête : réussi, ou refusé avec la raison à afficher. */
export type AddEdgeResult = { ok: true } | { ok: false; reason: string }

/** Graphe d'exemple : 8 sommets, 10 arêtes, avec un cycle. */
const SAMPLE_NODES: [string, number, number][] = [
  ['A', 110, 280], ['B', 270, 150], ['C', 270, 410], ['D', 450, 150],
  ['E', 450, 410], ['F', 630, 280], ['G', 790, 150], ['H', 790, 410],
]
const SAMPLE_EDGES: [string, string][] = [
  ['A', 'B'], ['A', 'C'], ['B', 'D'], ['B', 'E'], ['C', 'E'],
  ['D', 'F'], ['E', 'F'], ['F', 'G'], ['F', 'H'], ['G', 'H'],
]

/** Dimensions de la zone de dessin (celles du viewBox de l'écran). */
const CANVAS_WIDTH = 900
const CANVAS_HEIGHT = 560

/**
 * État et opérations d'édition du graphe.
 * Aucune dépendance à l'affichage : l'écran lit `state` et appelle ces fonctions.
 */
export function useGraph() {
  const state = reactive<GraphState>({
    id: null,
    name: 'Mon graphe',
    directed: false,
    nodes: [],
    edges: [],
    startId: null,
  })

  let nextNodeId = 1
  let nextEdgeId = 1

  /** Photographie du graphe au format du backend. */
  function toDto(): GraphDto {
    return {
      id: state.id,
      name: state.name,
      directed: state.directed,
      nodes: state.nodes.map((node) => ({ ...node })),
      edges: state.edges.map((edge) => ({ ...edge })),
    }
  }

  /** Premier libellé libre : A, B, … Z, A1, B1, … */
  function nextLabel(): string {
    const used = new Set(state.nodes.map((node) => node.label))
    for (let i = 0; ; i++) {
      const label = String.fromCharCode(65 + (i % 26)) + (i >= 26 ? Math.floor(i / 26) : '')
      if (!used.has(label)) return label
    }
  }

  function addNode(x: number, y: number, label: string = nextLabel()): EditorNode {
    const node: EditorNode = { id: nextNodeId++, label, x, y }
    state.nodes.push(node)
    if (state.startId === null) state.startId = node.id
    return node
  }

  /**
   * Ajoute une arête si les règles du graphe le permettent.
   * Les règles sont celles de `validateGraph` : une seule source de vérité, la même que le backend.
   */
  function addEdge(source: Id, target: Id): AddEdgeResult {
    const edge: EditorEdge = { id: nextEdgeId, source, target, weight: 1 }
    const current = toDto()
    const candidate: GraphDto = { ...current, edges: [...current.edges, edge] }

    try {
      validateGraph(candidate)
    } catch (e) {
      if (e instanceof InvalidGraphError) return { ok: false, reason: e.message }
      throw e
    }

    nextEdgeId++
    state.edges.push(edge)
    return { ok: true }
  }

  function removeEdge(id: Id): void {
    state.edges = state.edges.filter((edge) => edge.id !== id)
  }

  function removeNode(id: Id): void {
    state.nodes = state.nodes.filter((node) => node.id !== id)
    state.edges = state.edges.filter((edge) => edge.source !== id && edge.target !== id)
    if (state.startId === id) state.startId = state.nodes[0]?.id ?? null
  }

  function moveNode(id: Id, x: number, y: number): void {
    const node = state.nodes.find((n) => n.id === id)
    if (node) {
      node.x = x
      node.y = y
    }
  }

  /** Passer en non orienté supprime les arêtes devenues doublons (A→B et B→A). */
  function setDirected(value: boolean): void {
    state.directed = value
    if (value) return

    const seen = new Set<string>()
    state.edges = state.edges.filter((edge) => {
      const key = `${Math.min(edge.source, edge.target)}-${Math.max(edge.source, edge.target)}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }

  function clear(): void {
    state.id = null
    state.nodes = []
    state.edges = []
    state.startId = null
    nextNodeId = 1
    nextEdgeId = 1
  }

  function loadSample(): void {
    clear()
    state.name = 'Graphe d’exemple'
    state.directed = false

    const idByLabel = new Map<string, Id>()
    for (const [label, x, y] of SAMPLE_NODES) idByLabel.set(label, addNode(x, y, label).id)
    for (const [a, b] of SAMPLE_EDGES) {
      const source = idByLabel.get(a)
      const target = idByLabel.get(b)
      if (source !== undefined && target !== undefined) addEdge(source, target)
    }
  }

  /**
   * Remplace le graphe par celui reçu (backend ou fichier).
   * Un sommet sans coordonnées est placé sur un cercle pour que tous restent visibles.
   */
  function load(dto: GraphDto): void {
    clear()
    state.id = dto.id ?? null
    state.name = dto.name
    state.directed = dto.directed

    const count = dto.nodes.length
    state.nodes = dto.nodes.map((node, i): EditorNode => {
      const angle = (2 * Math.PI * i) / Math.max(count, 1)
      return {
        id: node.id,
        label: node.label,
        x: node.x ?? CANVAS_WIDTH / 2 + 250 * Math.cos(angle),
        y: node.y ?? CANVAS_HEIGHT / 2 + 200 * Math.sin(angle),
      }
    })
    state.edges = dto.edges.map((edge, i): EditorEdge => ({
      id: edge.id ?? i + 1,
      source: edge.source,
      target: edge.target,
      weight: edge.weight ?? 1,
    }))

    nextNodeId = Math.max(0, ...state.nodes.map((node) => node.id)) + 1
    nextEdgeId = Math.max(0, ...state.edges.map((edge) => edge.id)) + 1
    state.startId = state.nodes[0]?.id ?? null
  }

  return {
    state,
    toDto,
    addNode,
    addEdge,
    removeEdge,
    removeNode,
    moveNode,
    setDirected,
    clear,
    loadSample,
    load,
  }
}