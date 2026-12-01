// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Plan from './Plan.jsx'
import { startFlow } from '../sheets.jsx'
import { saveProgramme, startProgramme } from '../lib/programmes.js'
import { todayISO } from '../lib/format.js'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => {
  const state = { S: null }
  state.snapshot = () => ({ S: state.S, user: null, update: mut => { const next = structuredClone(state.S); mut(next); state.S = next } })
  return state
})
vi.mock('../store/useStore.js', () => {
  const useStore = selector => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }))
vi.mock('../lib/mobile.js', () => ({ MOBILE: false, isAndroid: () => Promise.resolve(false), shareExport: vi.fn(), syncReminder: vi.fn() }))
vi.mock('../sheets.jsx', () => ({
  starterPlanSheet: vi.fn(), dayAssignSheet: vi.fn(), menuSheet: vi.fn(), confirmSheet: vi.fn(), startFlow: vi.fn(),
  exportProgrammeFile: vi.fn(), planHasRoutines: () => true, exportPlanFile: vi.fn(), printWholePlan: vi.fn(), importPlanFile: vi.fn(),
}))

let host, root
beforeEach(() => {
  localStorage.clear()
  const S = {
    unit: 'kg', workouts: [], exWeights: {}, week: { 1: ['C'] }, dayPlan: {}, programmes: {}, programme: null,
    routines: [
      { id: 'A', name: 'Heavy day', ex: [{ id: '0025', sets: 3, reps: 5 }] },
      { id: 'B', name: 'Volume day', ex: [{ id: '0043', sets: 3, reps: 10 }] },
      { id: 'C', name: 'My own day', ex: [{ id: '0025', sets: 3, reps: 8 }] },
    ],
  }
  saveProgramme(S, { id: 'P', name: 'Strength block', at: 1, sequence: ['A', 'B'], src: 'library:x', weeks: [{ rpe: 8 }, { rpe: 9 }] })
  startProgramme(S, 'P', todayISO())
  S.workouts.push({ id: 'w1', d: todayISO(), routineIds: ['A'], entries: [] })
  mocks.S = S
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

const mount = async () => {
  await act(async () => root.render(<Plan />))
  await vi.waitFor(() => expect(host.querySelector('.prog-next, .plan-own')).not.toBeNull())
}
const tab = name => [...host.querySelectorAll('.plan-views button')].find(b => b.textContent === name)

describe('Plan with a running programme', () => {
  it('opens on the Running program tab, with the next session not done yet ready to start', async () => {
    await mount()
    expect(tab('Running program').getAttribute('aria-pressed')).toBe('true')
    const next = host.querySelector('.prog-next')
    expect(next.querySelector('.ttl').textContent).toBe('Volume day')
    expect(next.textContent).toContain('RPE 8')
    act(() => next.querySelector('button').click())
    expect(startFlow).toHaveBeenCalledWith(['B'])
  })

  it('the Schedule tab shows your own schedule, not the programme’s', async () => {
    await mount()
    await act(async () => tab('Schedule').click())
    await vi.waitFor(() => expect(host.querySelector('.plan-own')).not.toBeNull())
    const names = [...host.querySelectorAll('.plan-week .tt')].map(x => x.textContent)
    expect(names).toContain('My own day')
    expect(names).not.toContain('Heavy day')
  })
})
