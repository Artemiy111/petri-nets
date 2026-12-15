import { describe, expect, test } from 'bun:test'
import {
  addTokensToOutputs,
  canTransitionFire,
  exportModel,
  importModel,
  removeTokensFromInputs,
  type PetriEdge,
  type PetriNode,
} from '@/lib/petri-net'

function position(id: string, tokens: number): PetriNode {
  return {
    id,
    type: 'position',
    position: { x: 0, y: 0 },
    data: { tokens, label: '', labelPosition: 'top' },
  }
}

function transition(id: string): PetriNode {
  return {
    id,
    type: 'transition',
    position: { x: 0, y: 0 },
    data: {
      firing: false,
      canFire: false,
      waiting: false,
      delay: 0,
      label: '',
      labelPosition: 'top',
      number: 0,
      tokensRemoved: false,
    },
  }
}

function edge(source: string, target: string, weight = 1): PetriEdge {
  return { id: `${source}-${target}`, source, target, data: { weight } }
}

describe('petri-net', () => {
  const nodes = [position('p1', 2), transition('t1'), position('p2', 0)]
  const edges = [edge('p1', 't1'), edge('t1', 'p2')]

  test('canTransitionFire checks input tokens', () => {
    expect(canTransitionFire('t1', nodes, edges)).toBe(true)
    expect(
      canTransitionFire('t1', [position('p1', 0), transition('t1'), position('p2', 0)], edges),
    ).toBe(false)
  })

  test('removeTokensFromInputs and addTokensToOutputs move tokens', () => {
    const withoutInput = removeTokensFromInputs('t1', nodes, edges)
    expect((withoutInput[0].data as { tokens: number }).tokens).toBe(1)
    expect((withoutInput[1].data as { tokensRemoved: boolean }).tokensRemoved).toBe(true)

    const withOutput = addTokensToOutputs('t1', withoutInput, edges)
    expect((withOutput[2].data as { tokens: number }).tokens).toBe(1)
  })

  test('exportModel and importModel round-trip', () => {
    const json = exportModel(nodes, edges)
    expect(importModel(json)).toEqual({ nodes, edges })
    expect(() => importModel('not json')).toThrow()
  })
})
