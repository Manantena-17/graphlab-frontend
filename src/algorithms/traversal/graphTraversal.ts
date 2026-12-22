import { NodeNotFoundError } from '../../errors/graphErrors'
import type { EdgeDto, GraphDto, Id, NodeDto } from '../../types/graph'
import type { TraversalResultDto } from '../../types/traversal'
import { validateGraph } from '../validation/graphValidator'
import { NodeColor } from './nodeColor'
import { StepType } from './stepType'
import { TraversalAlgorithm } from './traversalAlgorithm'
import { TraversalRecorder } from './traversalRecorder'

/**
 * Parcours de graphe en largeur (BFS) et en profondeur (DFS), enregistrés étape par étape.
 *
 * Les deux algorithmes suivent la convention du sujet d'examen : un sommet est BLANC (non visité),
 * GRIS (découvert, dans la file ou la pile) puis NOIR (entièrement exploré).
 * Les voisins sont examinés par ordre alphabétique de libellé pour que le résultat soit prévisible.
 *
 * « Ordre de visite » = ordre dans lequel l'exploration d'un sommet commence.
 */

/** Une arête vue depuis un sommet : où elle mène, et sa position dans la liste des arêtes. */
interface Arc {
  to: Id
  edgeIndex: number
}

/**
 * Lance un parcours.
 *
 * @throws NodeNotFoundError si le sommet de départ n'existe pas
 * @throws InvalidGraphError si le graphe est incohérent
 */
export function runTraversal(
  graph: GraphDto,
  algorithm: TraversalAlgorithm,
  startNodeId: Id,
): TraversalResultDto {
  validateGraph(graph)

  const nodes = new Map<Id, NodeDto>()
  for (const node of graph.nodes ?? []) nodes.set(node.id, node)
  if (startNodeId === null || startNodeId === undefined || !nodes.has(startNodeId)) {
    throw new NodeNotFoundError(startNodeId)
  }

  const edges = graph.edges ?? []
  const adjacency = buildAdjacency(nodes, edges, graph.directed)
  const recorder = new TraversalRecorder(nodes, edges, graph.directed)

  switch (algorithm) {
    case TraversalAlgorithm.BFS:
      bfs(recorder, adjacency, startNodeId)
      break
    case TraversalAlgorithm.DFS:
      dfs(recorder, adjacency, startNodeId)
      break
    default:
      throw new Error(`Algorithme inconnu : ${String(algorithm)}`)
  }
  return recorder.result(algorithm, startNodeId)
}

/* ================================ BFS ================================ */

/** Parcours en largeur : on explore par niveaux grâce à une FILE. */
function bfs(rec: TraversalRecorder, adjacency: Map<Id, Arc[]>, start: Id): void {
  rec.snapshot(StepType.INIT, 'Initialisation : tous les sommets sont BLANCS, la file est vide.', null, null)

  rec.setColor(start, NodeColor.GRAY)
  rec.enqueue(start)
  rec.snapshot(
    StepType.START,
    `Le sommet de départ ${rec.label(start)} devient GRIS et est enfilé.`,
    start,
    null,
  )

  while (!rec.isFrontierEmpty()) {
    const u = rec.dequeue()
    rec.markVisited(u)
    rec.snapshot(StepType.EXPLORE, `On défile ${rec.label(u)} : début de son exploration.`, u, null)

    for (const arc of adjacency.get(u) ?? []) {
      const v = arc.to
      rec.examine(arc.edgeIndex)
      const edgeText = `Arête ${rec.label(u)}${rec.link()}${rec.label(v)} : `

      if (rec.colorOf(v) === NodeColor.WHITE) {
        rec.setColor(v, NodeColor.GRAY)
        rec.markTreeEdge(arc.edgeIndex)
        rec.enqueue(v)
        rec.snapshot(
          StepType.DISCOVER,
          `${edgeText}${rec.label(v)} est BLANC → il devient GRIS et est enfilé.`,
          u,
          arc.edgeIndex,
        )
      } else {
        rec.snapshot(
          StepType.SKIP,
          `${edgeText}${rec.label(v)} est déjà ${TraversalRecorder.colorName(rec.colorOf(v))}, on l'ignore.`,
          u,
          arc.edgeIndex,
        )
      }
    }

    rec.setColor(u, NodeColor.BLACK)
    rec.snapshot(
      StepType.FINISH,
      `Tous les voisins de ${rec.label(u)} ont été examinés : ${rec.label(u)} devient NOIR.`,
      u,
      null,
    )
  }

  rec.snapshot(StepType.END, 'Parcours terminé : la file est vide.', null, null)
}

/* ================================ DFS ================================ */

/**
 * Parcours en profondeur : on descend le plus loin possible grâce à une PILE,
 * puis on revient en arrière (backtracking) quand un sommet n'a plus de voisin à explorer.
 * Version itérative : pas de récursion, donc pas de risque de dépassement de pile.
 */
function dfs(rec: TraversalRecorder, adjacency: Map<Id, Arc[]>, start: Id): void {
  rec.snapshot(StepType.INIT, 'Initialisation : tous les sommets sont BLANCS, la pile est vide.', null, null)

  // Pour chaque sommet, position du prochain voisin à examiner (permet de reprendre où on s'était arrêté).
  const nextNeighbour = new Map<Id, number>()

  rec.setColor(start, NodeColor.GRAY)
  rec.push(start)
  rec.markVisited(start)
  nextNeighbour.set(start, 0)
  rec.snapshot(
    StepType.START,
    `Le sommet de départ ${rec.label(start)} devient GRIS, est empilé et visité.`,
    start,
    null,
  )

  while (!rec.isFrontierEmpty()) {
    const u = rec.top()
    const i = nextNeighbour.get(u) ?? 0
    const arc = (adjacency.get(u) ?? [])[i]

    if (arc !== undefined) {
      // Il reste un voisin à examiner pour le sommet du dessus de la pile.
      nextNeighbour.set(u, i + 1)
      const v = arc.to
      rec.examine(arc.edgeIndex)
      const edgeText = `Arête ${rec.label(u)}${rec.link()}${rec.label(v)} : `

      if (rec.colorOf(v) === NodeColor.WHITE) {
        rec.setColor(v, NodeColor.GRAY)
        rec.markTreeEdge(arc.edgeIndex)
        rec.push(v)
        rec.markVisited(v)
        nextNeighbour.set(v, 0)
        rec.snapshot(
          StepType.DISCOVER,
          `${edgeText}${rec.label(v)} est BLANC → il devient GRIS, est empilé, on descend dedans.`,
          v,
          arc.edgeIndex,
        )
      } else {
        rec.snapshot(
          StepType.SKIP,
          `${edgeText}${rec.label(v)} est déjà ${TraversalRecorder.colorName(rec.colorOf(v))}, on l'ignore.`,
          u,
          arc.edgeIndex,
        )
      }
    } else {
      // Plus aucun voisin à examiner : on termine ce sommet et on revient en arrière.
      rec.pop()
      rec.setColor(u, NodeColor.BLACK)
      rec.snapshot(
        StepType.FINISH,
        `Tous les voisins de ${rec.label(u)} ont été examinés : ${rec.label(u)} devient NOIR et est dépilé (retour en arrière).`,
        u,
        null,
      )
    }
  }

  rec.snapshot(StepType.END, 'Parcours terminé : la pile est vide.', null, null)
}

/* ============================== Utilitaires ============================== */

/** Tri par libellé, identique au backend (comparaison de chaînes simple). */
const compareLabels = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/**
 * Liste d'adjacence : pour chaque sommet, ses arêtes sortantes triées par libellé du voisin.
 * En non orienté, chaque arête est ajoutée dans les deux sens.
 */
function buildAdjacency(nodes: Map<Id, NodeDto>, edges: EdgeDto[], directed: boolean): Map<Id, Arc[]> {
  const adjacency = new Map<Id, Arc[]>()
  for (const id of nodes.keys()) adjacency.set(id, [])

  edges.forEach((edge, edgeIndex) => {
    adjacency.get(edge.source)?.push({ to: edge.target, edgeIndex })
    if (!directed) adjacency.get(edge.target)?.push({ to: edge.source, edgeIndex })
  })

  const labelOf = (id: Id): string => nodes.get(id)?.label ?? ''
  for (const arcs of adjacency.values()) {
    arcs.sort((a, b) => compareLabels(labelOf(a.to), labelOf(b.to)))
  }
  return adjacency
}