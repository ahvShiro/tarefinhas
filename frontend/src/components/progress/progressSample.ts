import type { MainTask } from '@/models/mainTask'
import type { MiniTask } from '@/models/miniTask'
import { cycleKeyOf, cycleOf, shiftCycle, type Cycle } from '@/models/progressCycle'

// Made-up months of done steps, to see "Progresso" full: the admin preview and "Ver exemplo" in the profile
// (development only). Nothing is saved and nothing is sent to the API.

const TASKS: MainTask[] = [
  { id: 's-ingles', name: 'Estudar inglês', color: '#3b82f6' },
  { id: 's-casa', name: 'Arrumar a casa', color: '#f97316' },
  { id: 's-corrida', name: 'Treinar corrida', color: '#10b981' },
  { id: 's-livro', name: 'Ler o livro', color: '#a855f7' },
  { id: 's-site', name: 'Fazer o site', color: '#ec4899' },
  { id: 's-desenho', name: 'Praticar desenho', color: '#eab308' },
].map((task) => ({ description: '', effort: 'medium' as const, createdAt: '2026-01-01T09:00:00', ...task }))

const STEP_TEXTS = [
  'Ler 10 páginas',
  'Fazer 20 questões',
  'Revisar as anotações',
  'Correr 3 km',
  'Organizar a gaveta',
  'Escrever um resumo',
  'Desenhar 3 esboços',
  'Ouvir um podcast',
]

// A small fixed random: the same sample every time.
function randomFrom(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

/** Steps done on the days of the weeks of a month, up to `until` (today in the current month). */
function sampleSteps(key: string, until: Date, seed: number): MiniTask[] {
  const random = randomFrom(seed)
  const [year, month] = key.split('-').map(Number)
  const steps: MiniTask[] = []
  // Each month leans on a few tasks, so the bubbles get different colors; each week has its own pace.
  const favorites = [0, 2, 3].map((offset) => TASKS[(seed + offset) % TASKS.length])
  let pace = 1
  for (let day = 1; day <= 31; day++) {
    const date = new Date(year, month - 1, day, 10)
    if (date.getMonth() !== month - 1 || date > until) break
    if (date.getDay() === 1) pace = 0.45 + random() * 1.15
    const count = random() < 0.1 ? 0 : Math.round((1 + random() * 8) * pace)
    for (let index = 0; index < count; index++) {
      const pick = random()
      const task = pick < 0.5 ? favorites[0] : pick < 0.8 ? favorites[1] : favorites[2]
      steps.push({
        id: `s-${key}-${day}-${index}`,
        mainTaskId: task.id,
        text: STEP_TEXTS[Math.floor(random() * STEP_TEXTS.length)],
        position: index,
        done: true,
        doneAt: new Date(year, month - 1, day, 8 + index).toISOString(),
        inProgress: false,
        createdAt: '2026-01-01T09:00:00',
      })
    }
  }
  return steps
}

export interface SampleData {
  miniTasks: MiniTask[]
  getMainTask: (id: string) => MainTask | undefined
}

/** This month up to today and the four months before, full of done steps. */
export function sampleData(now = new Date()): SampleData {
  const currentKey = cycleKeyOf(now)
  // The month of a cycle can start in the month before (its first Monday): take every day of each month.
  const keys = [0, -1, -2, -3, -4, -5].map((delta) => shiftCycle(currentKey, delta))
  const miniTasks = keys.flatMap((key, index) => sampleSteps(key, index === 0 ? now : new Date(2100, 0, 1), index + 7))
  return { miniTasks, getMainTask: (id) => TASKS.find((task) => task.id === id) }
}

/** The sample as cycles, for the admin preview: this month and the closed ones. */
export function sampleProgress(now = new Date()): { current: Cycle; memories: Cycle[]; all: Map<string, Cycle> } {
  const { miniTasks, getMainTask } = sampleData(now)
  const currentKey = cycleKeyOf(now)
  const keys = [0, -1, -2, -3, -4].map((delta) => shiftCycle(currentKey, delta))
  const all = new Map(keys.map((key) => [key, cycleOf(key, miniTasks, getMainTask, now)]))
  return { current: all.get(currentKey)!, memories: keys.slice(1).map((key) => all.get(key)!), all }
}
