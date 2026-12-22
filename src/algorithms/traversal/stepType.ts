/**
 * Nature d'une étape du parcours. L'interface s'en sert pour choisir la ligne de
 * pseudo-code à surligner.
 *
 *  - INIT     : tous les sommets sont blancs, la file ou la pile est vide ;
 *  - START    : le sommet de départ devient gris et entre dans la file ou la pile ;
 *  - EXPLORE  : BFS seulement, un sommet est défilé et son exploration commence ;
 *  - DISCOVER : une arête mène à un sommet blanc, il devient gris ;
 *  - SKIP     : une arête mène à un sommet déjà découvert, on l'ignore ;
 *  - FINISH   : tous les voisins ont été examinés, le sommet devient noir ;
 *  - END      : la file ou la pile est vide, le parcours est terminé.
 */
export const StepType = {
  INIT: 'INIT',
  START: 'START',
  EXPLORE: 'EXPLORE',
  DISCOVER: 'DISCOVER',
  SKIP: 'SKIP',
  FINISH: 'FINISH',
  END: 'END',
} as const

export type StepType = (typeof StepType)[keyof typeof StepType]