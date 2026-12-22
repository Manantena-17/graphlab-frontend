import type { NodeColor } from '../algorithms/traversal/nodeColor'
import type { StepType } from '../algorithms/traversal/stepType'
import type { Structure, TraversalAlgorithm } from '../algorithms/traversal/traversalAlgorithm'
import type { EdgeRefDto, GraphDto, Id, NodeRefDto } from './graph'

/** Photographie complète du parcours après une action élémentaire. */
export interface TraversalStepDto {
  type: StepType
  /** Explication en français. */
  message: string
  /** Sommet en cours d'exploration (null au début et à la fin). */
  currentNodeId: Id | null
  /** Arête examinée à cette étape (null si aucune). */
  examinedEdge: EdgeRefDto | null
  /** Couleur de chaque sommet (identifiant du sommet vers couleur). */
  colors: Record<Id, NodeColor>
  /** Contenu de la FILE (BFS, tête en premier) ou de la PILE (DFS, sommet en dernier). */
  frontier: Id[]
  /** Sommets visités jusqu'ici, dans l'ordre. */
  visitOrder: Id[]
  /** Arêtes de l'arbre de parcours (celles qui ont découvert un sommet). */
  treeEdges: EdgeRefDto[]
  /** Nombre d'arêtes distinctes examinées jusqu'ici. */
  examinedEdgeCount: number
  /** Nombre de voisins examinés (une arête non orientée est lue des deux côtés). */
  checkCount: number
}

/** Résultat complet d'un parcours : le résumé final et toutes les étapes. */
export interface TraversalResultDto {
  algorithm: TraversalAlgorithm
  structure: Structure
  startNodeId: Id
  visitOrder: NodeRefDto[]
  visitedCount: number
  examinedEdgeCount: number
  checkCount: number
  /** Sommets non atteints depuis le départ. */
  unreachable: NodeRefDto[]
  steps: TraversalStepDto[]
}

/** Demande de parcours sur un graphe sauvegardé. */
export interface TraversalRequestDto {
  algorithm: TraversalAlgorithm
  startNodeId: Id
}

/** Demande de parcours sur un graphe envoyé tel quel (brouillon non sauvegardé). */
export interface DraftTraversalRequestDto extends TraversalRequestDto {
  graph: GraphDto
}