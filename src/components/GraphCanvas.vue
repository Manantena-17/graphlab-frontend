<script setup lang="ts">
/**
 * Zone de dessin SVG. Composant « muet » : il affiche le graphe et l'étape courante du parcours,
 * et signale les actions de l'utilisateur par des événements. Il ne modifie jamais le graphe lui-même.
 */
import { computed, ref, watch } from 'vue'
import { NodeColor } from '../algorithms/traversal/nodeColor'
import type { EditorEdge, EditorNode } from '../composables/useGraph'
import type { EditorMode } from '../types/editor'
import type { EdgeRefDto, Id } from '../types/graph'
import type { TraversalStepDto } from '../types/traversal'

const W = 900 // largeur de la zone de dessin
const H = 560 // hauteur
const R = 24 // rayon d'un sommet

const props = withDefaults(
  defineProps<{
    nodes: EditorNode[]
    edges: EditorEdge[]
    directed: boolean
    mode: EditorMode
    startId?: Id | null
    /** Faux pendant un parcours : on peut déplacer les sommets, mais plus modifier le graphe. */
    editable?: boolean
    /** Étape du parcours à afficher (null : graphe nu, tout est blanc). */
    step?: TraversalStepDto | null
  }>(),
  { startId: null, editable: true, step: null },
)

const emit = defineEmits<{
  'add-node': [x: number, y: number]
  'add-edge': [source: Id, target: Id]
  'remove-node': [id: Id]
  'remove-edge': [id: Id]
  'move-node': [id: Id, x: number, y: number]
  'set-start': [id: Id]
}>()

const svg = ref<SVGSVGElement | null>(null)
const pendingId = ref<Id | null>(null) // premier sommet choisi pour une nouvelle arête
const cursor = ref({ x: 0, y: 0 })
const dragId = ref<Id | null>(null)

watch(
  () => props.mode,
  () => {
    pendingId.value = null
  },
)

/* ----------------------------- Données dérivées ----------------------------- */

type EdgeState = 'idle' | 'tree' | 'active'

/** Nom de la classe CSS associée à chaque couleur de marquage. */
const COLOR_CLASS: Record<NodeColor, string> = {
  WHITE: 'white',
  GRAY: 'gray',
  BLACK: 'black',
}

const nodeById = computed(() => new Map(props.nodes.map((node) => [node.id, node])))
const pendingNode = computed(() => (pendingId.value === null ? undefined : nodeById.value.get(pendingId.value)))
const orderIndex = computed(
  () => new Map((props.step?.visitOrder ?? []).map((id, i) => [id, i + 1] as [Id, number])),
)

function colorClass(id: Id): string {
  return COLOR_CLASS[props.step?.colors[id] ?? NodeColor.WHITE]
}

/** Une arête du graphe correspond-elle à une référence d'arête reçue d'une étape ? */
function sameEdge(edge: EditorEdge, ref: EdgeRefDto): boolean {
  return (
    (edge.source === ref.source && edge.target === ref.target) ||
    (!props.directed && edge.source === ref.target && edge.target === ref.source)
  )
}

function stateOf(edge: EditorEdge): EdgeState {
  const step = props.step
  if (step === null) return 'idle'
  if (step.examinedEdge !== null && sameEdge(edge, step.examinedEdge)) return 'active'
  if (step.treeEdges.some((ref) => sameEdge(edge, ref))) return 'tree'
  return 'idle'
}

interface Line {
  id: Id
  x1: number
  y1: number
  x2: number
  y2: number
  state: EdgeState
}

/** Segments à tracer ; en orienté on raccourcit pour que la flèche touche le bord du sommet. */
const lines = computed<Line[]>(() =>
  props.edges.flatMap((edge): Line[] => {
    const a = nodeById.value.get(edge.source)
    const b = nodeById.value.get(edge.target)
    if (!a || !b) return []

    const dx = b.x - a.x
    const dy = b.y - a.y
    const length = Math.hypot(dx, dy) || 1
    const ux = dx / length
    const uy = dy / length
    const from = props.directed ? R : 0
    const to = props.directed ? R + 3 : 0
    return [
      {
        id: edge.id,
        x1: a.x + ux * from,
        y1: a.y + uy * from,
        x2: b.x - ux * to,
        y2: b.y - uy * to,
        state: stateOf(edge),
      },
    ]
  }),
)

/* ------------------------------- Interactions ------------------------------- */

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

/** Convertit une position de souris en coordonnées de la zone de dessin. */
function toSvg(event: PointerEvent): { x: number; y: number } {
  const box = svg.value?.getBoundingClientRect()
  if (!box) return { x: 0, y: 0 }
  return {
    x: ((event.clientX - box.left) * W) / (box.width || W),
    y: ((event.clientY - box.top) * H) / (box.height || H),
  }
}

function onBackgroundDown(event: PointerEvent): void {
  if (props.mode === 'edge') {
    pendingId.value = null
  } else if (props.mode === 'vertex' && props.editable) {
    const { x, y } = toSvg(event)
    emit('add-node', clamp(x, R, W - R), clamp(y, R, H - R))
  }
}

function onNodeDown(node: EditorNode, event: PointerEvent): void {
  if (props.mode === 'move') {
    dragId.value = node.id
    try {
      svg.value?.setPointerCapture(event.pointerId)
    } catch {
      /* sans conséquence : le glisser-déposer fonctionne sans la capture */
    }
    return
  }
  if (!props.editable) return

  if (props.mode === 'edge') {
    if (pendingId.value === null) {
      pendingId.value = node.id
      cursor.value = { x: node.x, y: node.y }
    } else if (pendingId.value === node.id) {
      pendingId.value = null
    } else {
      emit('add-edge', pendingId.value, node.id)
      pendingId.value = null
    }
  } else if (props.mode === 'delete') {
    emit('remove-node', node.id)
  } else if (props.mode === 'start') {
    emit('set-start', node.id)
  }
}

function onEdgeDown(line: Line): void {
  if (props.editable && props.mode === 'delete') emit('remove-edge', line.id)
}

function onMove(event: PointerEvent): void {
  const point = toSvg(event)
  if (dragId.value !== null) {
    emit('move-node', dragId.value, clamp(point.x, R, W - R), clamp(point.y, R, H - R))
  } else if (pendingId.value !== null) {
    cursor.value = point
  }
}

function onUp(event: PointerEvent): void {
  if (dragId.value === null) return
  dragId.value = null
  try {
    svg.value?.releasePointerCapture(event.pointerId)
  } catch {
    /* sans conséquence */
  }
}
</script>

<template>
  <svg
    ref="svg"
    class="canvas"
    :class="`mode-${mode}`"
    :viewBox="`0 0 ${W} ${H}`"
    role="img"
    aria-label="Zone de dessin du graphe"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
  >
    <defs>
      <marker
        v-for="s in ['idle', 'tree', 'active']"
        :id="`arrow-${s}`"
        :key="s"
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerUnits="userSpaceOnUse"
        markerWidth="13"
        markerHeight="13"
        orient="auto"
      >
        <path d="M0,0 L10,5 L0,10 z" :class="`arrow ${s}`" />
      </marker>
    </defs>

    <rect class="bg" :width="W" :height="H" @pointerdown="onBackgroundDown" />

    <!-- Arêtes -->
    <g>
      <g v-for="l in lines" :key="l.id" class="edge" :class="l.state" @pointerdown.stop="onEdgeDown(l)">
        <line class="hit" :x1="l.x1" :y1="l.y1" :x2="l.x2" :y2="l.y2" />
        <line
          class="line"
          :x1="l.x1"
          :y1="l.y1"
          :x2="l.x2"
          :y2="l.y2"
          :marker-end="directed ? `url(#arrow-${l.state})` : undefined"
        />
      </g>
    </g>

    <!-- Arête en cours de création -->
    <line
      v-if="pendingNode"
      class="rubber"
      :x1="pendingNode.x"
      :y1="pendingNode.y"
      :x2="cursor.x"
      :y2="cursor.y"
    />

    <!-- Sommets : la couleur reflète l'état de marquage -->
    <g>
      <g
        v-for="n in nodes"
        :key="n.id"
        class="node"
        :class="[colorClass(n.id), { pending: pendingId === n.id }]"
        :transform="`translate(${n.x} ${n.y})`"
        @pointerdown.stop="onNodeDown(n, $event)"
      >
        <circle v-if="step?.currentNodeId === n.id" class="halo" :r="R + 8" />
        <circle class="body" :r="R" />
        <text class="label" dy=".35em">{{ n.label }}</text>
        <text v-if="n.id === startId" class="start-tag" y="-38">départ</text>
        <g v-if="orderIndex.get(n.id)" class="order-badge" :transform="`translate(${R - 2} ${-R + 2})`">
          <circle r="10" />
          <text dy=".35em">{{ orderIndex.get(n.id) }}</text>
        </g>
      </g>
    </g>

    <text v-if="!nodes.length" class="empty" :x="W / 2" :y="H / 2">
      Graphe vide — choisissez « Sommet » puis cliquez ici, ou chargez l’exemple.
    </text>
  </svg>
</template>

<style scoped>
/* Couleurs propres au composant : il s'affiche correctement sans feuille de style globale. */
.canvas {
  --surface: #ffffff;
  --border: #dde2ec;
  --muted: #6b7588;
  --primary: #3b5bdb;
  --primary-contrast: #ffffff;
  --white-fill: #ffffff;
  --white-stroke: #8b95a8;
  --white-text: #1b2433;
  --gray-fill: #fbbf24;
  --gray-stroke: #b7791f;
  --gray-text: #1b2433;
  --black-fill: #1f2937;
  --black-stroke: #0b1220;
  --black-text: #ffffff;
  --edge: #a3acbd;
  --edge-tree: #2f9e44;
  --edge-active: #e8590c;

  width: 100%;
  height: auto;
  aspect-ratio: 900 / 560;
  display: block;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  touch-action: none;
  user-select: none;
}

@media (prefers-color-scheme: dark) {
  .canvas {
    --surface: #171d2b;
    --border: #2a3347;
    --muted: #98a2b6;
    --primary: #748ffc;
    --primary-contrast: #0f1420;
    --white-fill: #e7ebf3;
    --white-stroke: #98a2b6;
    --black-fill: #05070c;
    --black-stroke: #cbd5e1;
    --edge: #5b667d;
    --edge-tree: #51cf66;
    --edge-active: #ff922b;
  }
}

.bg {
  fill: transparent;
}
.mode-vertex .bg {
  cursor: crosshair;
}
.mode-move .node {
  cursor: grab;
}
.mode-edge .node,
.mode-start .node,
.mode-delete .node,
.mode-delete .edge {
  cursor: pointer;
}

/* Arêtes */
.edge .hit {
  stroke: transparent;
  stroke-width: 16;
}
.edge .line {
  stroke: var(--edge);
  stroke-width: 3;
  stroke-linecap: round;
  transition: stroke 0.25s, stroke-width 0.25s;
}
.edge.tree .line {
  stroke: var(--edge-tree);
  stroke-width: 4.5;
}
.edge.active .line {
  stroke: var(--edge-active);
  stroke-width: 5.5;
}
.arrow.idle {
  fill: var(--edge);
}
.arrow.tree {
  fill: var(--edge-tree);
}
.arrow.active {
  fill: var(--edge-active);
}
.rubber {
  stroke: var(--primary);
  stroke-width: 2.5;
  stroke-dasharray: 6 5;
  pointer-events: none;
}

/* Sommets */
.node .body {
  stroke-width: 3;
  transition: fill 0.3s, stroke 0.3s;
}
.node.white .body {
  fill: var(--white-fill);
  stroke: var(--white-stroke);
}
.node.gray .body {
  fill: var(--gray-fill);
  stroke: var(--gray-stroke);
}
.node.black .body {
  fill: var(--black-fill);
  stroke: var(--black-stroke);
}
.node .label {
  text-anchor: middle;
  font-size: 18px;
  font-weight: 700;
  fill: var(--white-text);
  pointer-events: none;
}
.node.gray .label {
  fill: var(--gray-text);
}
.node.black .label {
  fill: var(--black-text);
}
.node.pending .body {
  stroke: var(--primary);
  stroke-width: 5;
}

.halo {
  fill: none;
  stroke: var(--edge-active);
  stroke-width: 3;
  animation: pulse 1.1s ease-in-out infinite;
  pointer-events: none;
}
@keyframes pulse {
  50% {
    opacity: 0.25;
  }
}

.start-tag {
  text-anchor: middle;
  font-size: 12px;
  font-weight: 600;
  fill: var(--primary);
  pointer-events: none;
}
.order-badge {
  pointer-events: none;
}
.order-badge circle {
  fill: var(--primary);
}
.order-badge text {
  fill: var(--primary-contrast);
  font-size: 11px;
  font-weight: 700;
  text-anchor: middle;
}
.empty {
  fill: var(--muted);
  font-size: 16px;
  text-anchor: middle;
  pointer-events: none;
}
</style>