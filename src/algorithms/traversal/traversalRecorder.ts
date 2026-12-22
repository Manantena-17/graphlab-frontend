import type { TraversalResultDto, TraversalStepDto } from '../../types/traversal'
import type { EdgeDto, EdgeRefDto, Id, NodeDto, NodeRefDto } from '../../types/graph'
import { NodeColor } from './nodeColor'
import type { StepType } from './stepType'
import { structureOf, type TraversalAlgorithm } from './traversalAlgorithm'

/** Nom français de chaque couleur, pour les messages. */
const COLOR_NAMES: Record<NodeColor, string> = {
  WHITE: 'BLANC',
  GRAY: 'GRIS',
  BLACK: 'NOIR',
}

/**
 * Mémoire d'un parcours en cours : couleurs, file ou pile, ordre de visite, compteurs.
 * Chaque appel à `snapshot` fige l'état courant en une étape.
 * Les algorithmes (BFS, DFS) ne manipulent que cet objet : ils décident, il enregistre.
 */
export class TraversalRecorder {
  private readonly nodes: Map<Id, NodeDto>
  private readonly edges: EdgeDto[]
  private readonly directed: boolean

  private readonly colors = new Map<Id, NodeColor>()
  private readonly frontier: Id[] = [] // la FILE (BFS) ou la PILE (DFS)
  private readonly visitOrder: Id[] = []
  private readonly treeEdges: EdgeRefDto[] = []
  private readonly examinedEdges = new Set<number>() // positions des arêtes déjà examinées
  private checks = 0
  private readonly steps: TraversalStepDto[] = []

  constructor(nodes: Map<Id, NodeDto>, edges: EdgeDto[], directed: boolean) {
    this.nodes = nodes
    this.edges = edges
    this.directed = directed
    for (const id of nodes.keys()) this.colors.set(id, NodeColor.WHITE)
  }

  /* ----------------------------- Lecture ----------------------------- */

  colorOf(id: Id): NodeColor {
    return this.colors.get(id) ?? NodeColor.WHITE
  }

  label(id: Id): string {
    return this.nodes.get(id)?.label ?? String(id)
  }

  /** Symbole d'arête pour les messages : flèche si orienté, tiret sinon. */
  link(): string {
    return this.directed ? '→' : '–'
  }

  /** Nom français d'une couleur, pour les messages. */
  static colorName(color: NodeColor): string {
    return COLOR_NAMES[color]
  }

  isFrontierEmpty(): boolean {
    return this.frontier.length === 0
  }

  /* ------------------------- Modification : couleurs ------------------------- */

  setColor(id: Id, color: NodeColor): void {
    this.colors.set(id, color)
  }

  /* ------------------------- Modification : FILE (BFS) ------------------------- */

  /** Enfile à la fin. */
  enqueue(id: Id): void {
    this.frontier.push(id)
  }

  /** Défile au début : c'est le sommet le plus ancien. */
  dequeue(): Id {
    const id = this.frontier.shift()
    if (id === undefined) throw new Error('Impossible de défiler : la file est vide.')
    return id
  }

  /* ------------------------- Modification : PILE (DFS) ------------------------- */

  /** Empile : le sommet de la pile est le dernier élément. */
  push(id: Id): void {
    this.frontier.push(id)
  }

  /** Regarde le sommet de la pile sans le retirer. */
  top(): Id {
    const id = this.frontier[this.frontier.length - 1]
    if (id === undefined) throw new Error('Impossible de lire le sommet : la pile est vide.')
    return id
  }

  /** Retire le sommet de la pile. */
  pop(): void {
    this.frontier.pop()
  }

  /* ----------------------- Modification : suivi du parcours ----------------------- */

  markVisited(id: Id): void {
    this.visitOrder.push(id)
  }

  /** Compte l'examen d'une arête depuis l'un de ses sommets. */
  examine(edgeIndex: number): void {
    this.checks++
    this.examinedEdges.add(edgeIndex)
  }

  markTreeEdge(edgeIndex: number): void {
    this.treeEdges.push(this.edgeRef(edgeIndex))
  }

  /* --------------------------------- Étapes --------------------------------- */

  /** Fige l'état actuel en une étape. Les collections sont copiées : l'étape ne change plus ensuite. */
  snapshot(type: StepType, message: string, current: Id | null, edgeIndex: number | null): void {
    this.steps.push({
      type,
      message,
      currentNodeId: current,
      examinedEdge: edgeIndex === null ? null : this.edgeRef(edgeIndex),
      colors: Object.fromEntries(this.colors),
      frontier: [...this.frontier],
      visitOrder: [...this.visitOrder],
      treeEdges: [...this.treeEdges],
      examinedEdgeCount: this.examinedEdges.size,
      checkCount: this.checks,
    })
  }

  /** Assemble le résultat final une fois le parcours terminé. */
  result(algorithm: TraversalAlgorithm, startNodeId: Id): TraversalResultDto {
    const order = this.visitOrder.map((id) => this.ref(id))
    const unreachable = [...this.colors.entries()]
      .filter(([, color]) => color === NodeColor.WHITE)
      .map(([id]) => this.ref(id))

    return {
      algorithm,
      structure: structureOf(algorithm),
      startNodeId,
      visitOrder: order,
      visitedCount: order.length,
      examinedEdgeCount: this.examinedEdges.size,
      checkCount: this.checks,
      unreachable,
      steps: [...this.steps],
    }
  }

  private ref(id: Id): NodeRefDto {
    return { id, label: this.label(id) }
  }

  private edgeRef(edgeIndex: number): EdgeRefDto {
    const edge = this.edges[edgeIndex]
    if (edge === undefined) throw new Error(`Arête ${edgeIndex} introuvable.`)
    return { source: edge.source, target: edge.target }
  }
}