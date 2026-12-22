
export const NodeColor = {
  WHITE: 'WHITE',
  GRAY: 'GRAY',
  BLACK: 'BLACK',
} as const

export type NodeColor = (typeof NodeColor)[keyof typeof NodeColor]