import type { Id } from '../types/graph'

/** Le graphe viole une règle métier (boucle, doublon, sommet inconnu, trop grand...). */
export class InvalidGraphError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidGraphError'
  }
}

/** Le sommet demandé n'existe pas dans le graphe. */
export class NodeNotFoundError extends Error {
  constructor(nodeId: Id | null | undefined) {
    super(`Le sommet ${nodeId} n'existe pas dans ce graphe.`)
    this.name = 'NodeNotFoundError'
  }
}