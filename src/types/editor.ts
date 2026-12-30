/**
 * Outil actif de l'éditeur :
 *  - move   : déplacer un sommet par glisser-déposer ;
 *  - vertex : cliquer dans le vide ajoute un sommet ;
 *  - edge   : cliquer sur deux sommets les relie ;
 *  - start  : cliquer sur un sommet en fait le sommet de départ ;
 *  - delete : cliquer sur un sommet ou une arête la supprime.
 */
export type EditorMode = 'move' | 'vertex' | 'edge' | 'start' | 'delete'