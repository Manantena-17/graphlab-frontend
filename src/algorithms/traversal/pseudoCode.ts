import { StepType } from './stepType'
import { TraversalAlgorithm } from './traversalAlgorithm'

/**
 * Pseudo-code affiché à l'écran, avec la ligne à surligner pour chaque type d'étape.
 * Le backend ne connaît pas ce pseudo-code : c'est une affaire d'affichage, donc elle vit ici.
 */
export interface PseudoCode {
  lines: string[]
  /** Numéro de la ligne à surligner pour chaque type d'étape (-1 : aucune ligne). */
  lineOf: Record<StepType, number>
}

export const PSEUDO_CODE: Record<TraversalAlgorithm, PseudoCode> = {
  [TraversalAlgorithm.BFS]: {
    lines: [
      'BFS(G, s)',
      '  pour chaque sommet u de G : couleur[u] ← BLANC',
      '  couleur[s] ← GRIS ; enfiler(F, s)',
      '  tant que F n’est pas vide',
      '      u ← défiler(F)',
      '      pour chaque voisin v de u',
      '          si couleur[v] = BLANC',
      '              couleur[v] ← GRIS ; enfiler(F, v)',
      '      couleur[u] ← NOIR',
    ],
    lineOf: {
      [StepType.INIT]: 1,
      [StepType.START]: 2,
      [StepType.EXPLORE]: 4,
      [StepType.SKIP]: 6,
      [StepType.DISCOVER]: 7,
      [StepType.FINISH]: 8,
      [StepType.END]: -1,
    },
  },
  [TraversalAlgorithm.DFS]: {
    lines: [
      'DFS(G, s)',
      '  pour chaque sommet u de G : couleur[u] ← BLANC',
      '  couleur[s] ← GRIS ; empiler(P, s)',
      '  tant que P n’est pas vide',
      '      u ← sommet(P)',
      '      si u a encore un voisin v à examiner',
      '          si couleur[v] = BLANC',
      '              couleur[v] ← GRIS ; empiler(P, v)',
      '      sinon',
      '          dépiler(P) ; couleur[u] ← NOIR',
    ],
    lineOf: {
      [StepType.INIT]: 1,
      [StepType.START]: 2,
      [StepType.EXPLORE]: 4, // jamais produit par le DFS : seul le BFS défile
      [StepType.SKIP]: 6,
      [StepType.DISCOVER]: 7,
      [StepType.FINISH]: 9,
      [StepType.END]: -1,
    },
  },
}