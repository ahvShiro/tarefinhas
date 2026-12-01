import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DndContext } from '@dnd-kit/core'
import { useSearchParams } from 'react-router'
import { EllipsisIcon } from 'lucide-react'
import { BalloonThemePanel } from '@/components/BalloonThemePanel'
import { BubbleThemePanel, type EditedLayout } from '@/components/BubbleThemePanel'
import { ProgressView } from '@/components/progress/ProgressSection'
import { sampleProgress } from '@/components/progress/progressSample'
import { ProgressThemePanel } from '@/components/ProgressThemePanel'
import { FocusSlot } from '@/components/FocusSlot'
import { MiniTaskCard } from '@/components/MiniTaskCard'
import { TaskBalloon } from '@/components/TaskBalloon'
import { BalloonThemeEditorProvider } from '@/controllers/BalloonThemeEditorProvider'
import { BubbleThemeEditorProvider } from '@/controllers/BubbleThemeEditorProvider'
import { ProgressThemeEditorProvider } from '@/controllers/ProgressThemeEditorProvider'
import type { SaveStatus } from '@/controllers/bubbleThemeEditorContext'
import { listenForPreviewReady, sendThemeToPreview } from '@/controllers/bubbleThemePreview'
import { useBalloonThemeEditor } from '@/controllers/useBalloonThemeEditor'
import { useBubbleThemeEditor } from '@/controllers/useBubbleThemeEditor'
import { useProgressThemeEditor } from '@/controllers/useProgressThemeEditor'
import { cn } from '@/lib/utils'
import type { MiniTask } from '@/models/miniTask'
import { ROUTES } from './routes'

// Admin page. Development only (/admin on the dev server). Three tabs (in the address: ?secao=baloes|progresso):
// - "Bolhas da página inicial": the real homepage in a frame of a fixed screen size, and its controls.
//   "Salvar como padrão" writes src/config/bubble-theme.json.
// - "Balões do sistema": sample balloons of the bank and "Em foco", and their controls.
//   "Salvar como padrão" writes src/config/balloon-theme.json.
// - "Progresso": the month spiral of the profile with sample data, and its controls.
//   "Salvar como padrão" writes src/config/progress-theme.json.

type AdminSection = 'bubbles' | 'balloons' | 'progress'

const SCREENS: Record<EditedLayout, { label: string; width: number; height: number }> = {
  wide: { label: 'Desktop', width: 1440, height: 900 },
  tall: { label: 'Celular', width: 390, height: 844 },
}

interface PreviewProps {
  layout: EditedLayout
}

/** The homepage in a frame, scaled to fit. It gets the draft theme on each change. */
function Preview({ layout }: PreviewProps) {
  const { draft } = useBubbleThemeEditor()
  const stage = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const latestDraft = useRef(draft)
  const [scale, setScale] = useState(0)
  const [reloads, setReloads] = useState(0)
  const screen = SCREENS[layout]

  useEffect(() => {
    latestDraft.current = draft
    sendThemeToPreview(frame.current, draft)
  }, [draft])

  // The homepage asks for the theme when it starts (first load, reload, or after it changes page).
  useEffect(
    () =>
      listenForPreviewReady(
        () => frame.current,
        () => sendThemeToPreview(frame.current, latestDraft.current),
      ),
    [],
  )

  useEffect(() => {
    const element = stage.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setScale(Math.min(width / screen.width, height / screen.height, 1))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [screen.width, screen.height])

  return (
    <div className="light-scope flex min-h-0 flex-1 flex-col">
      <div ref={stage} className="relative min-h-0 flex-1">
        <div
          className="absolute top-1/2 left-1/2 overflow-hidden rounded-[14px] bg-canvas shadow-[0_1px_2px_rgb(31_28_51/0.1),0_24px_60px_-12px_rgb(31_28_51/0.28)] ring-1 ring-ink/10"
          style={{
            width: screen.width * scale,
            height: screen.height * scale,
            translate: '-50% -50%',
            visibility: scale > 0 ? 'visible' : 'hidden',
          }}
        >
          <iframe
            key={`${layout}-${reloads}`}
            ref={frame}
            src={ROUTES.home}
            title={`Prévia da página inicial, ${screen.label}`}
            className="origin-top-left border-0"
            style={{ width: screen.width, height: screen.height, transform: `scale(${scale})` }}
          />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 pt-3 text-[12px] text-ink/60">
        <p className="tabular-nums">
          {screen.label} · {screen.width} × {screen.height} · {Math.round(scale * 100)}%
        </p>
        <button
          type="button"
          onClick={() => setReloads((count) => count + 1)}
          className="rounded-md px-2 py-1 font-medium text-ink/75 underline-offset-2 hover:text-ink hover:underline focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none"
        >
          Recarregar prévia
        </button>
      </div>
    </div>
  )
}

interface SaveBarProps {
  dirty: boolean
  saveStatus: SaveStatus
  save: () => Promise<void>
  discard: () => void
  /** The project file that "Salvar como padrão" writes. */
  file: string
}

function SaveBar({ dirty, saveStatus, save, discard, file }: SaveBarProps) {
  const saving = saveStatus.state === 'saving'

  let status = dirty ? 'Alterações não salvas' : 'Igual ao padrão salvo'
  if (saving) status = 'Salvando…'
  else if (saveStatus.state === 'saved' && !dirty) status = 'Salvo como padrão'

  return (
    <div className="border-b border-ink/10 px-5 py-4">
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className={`size-2 rounded-full ${dirty ? 'bg-amber-500' : 'bg-emerald-500'}`} />
        <p aria-live="polite" className="text-[13px] font-medium text-ink">
          {status}
        </p>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={!dirty || saving}
          onClick={() => void save()}
          className="h-10 flex-1 rounded-full bg-brand px-4 text-[14px] font-medium text-white transition-colors hover:bg-brand/90 focus-visible:ring-3 focus-visible:ring-brand/35 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45"
        >
          Salvar como padrão
        </button>
        <button
          type="button"
          disabled={!dirty || saving}
          onClick={discard}
          className="h-10 rounded-full border border-ink/20 px-4 text-[14px] font-medium text-ink transition-colors hover:bg-ink/5 focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45"
        >
          Descartar
        </button>
      </div>
      <p aria-live="polite" className="mt-2 text-[12px] leading-snug text-ink/60">
        {saveStatus.state === 'error' ? (
          <span className="text-red-700">Não salvou. {saveStatus.message}</span>
        ) : saveStatus.state === 'saved' && !dirty ? (
          <>
            Gravado em <code className="font-mono text-[11px]">{file}</code>. Para valer no site publicado, faça o
            commit desse arquivo.
          </>
        ) : (
          'As mudanças aparecem na prévia na hora. Só viram o padrão do site quando você salvar.'
        )}
      </p>
    </div>
  )
}

const SECTION_TABS: { key: AdminSection; label: string }[] = [
  { key: 'bubbles', label: 'Bolhas da página inicial' },
  { key: 'balloons', label: 'Balões do sistema' },
  { key: 'progress', label: 'Progresso' },
]

function SectionTabs({ section, onChange }: { section: AdminSection; onChange: (next: AdminSection) => void }) {
  return (
    <div role="group" aria-label="O que ajustar" className="flex gap-1 rounded-full bg-ink/[0.08] p-1">
      {SECTION_TABS.map((tab) => (
        <button
          key={tab.key}
          type="button"
          aria-pressed={section === tab.key}
          onClick={() => onChange(tab.key)}
          className="h-8 rounded-full px-4 text-[13px] font-medium text-ink/65 transition-colors hover:text-ink focus-visible:ring-3 focus-visible:ring-brand/30 focus-visible:outline-none aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow-[0_1px_2px_rgb(31_28_51/0.1)]"
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

interface ScreenProps {
  title: string
  tabs: ReactNode
  tools?: ReactNode
  preview: ReactNode
  controls: ReactNode
  controlsLabel: string
}

/** Layout of each tab: preview on the left, controls on the right. */
function AdminLayout({ title, tabs, tools, preview, controls, controlsLabel }: ScreenProps) {
  return (
    <div className="flex h-dvh flex-col bg-[#e9e7f2] text-ink lg:flex-row">
      <main className="flex h-[46dvh] min-h-0 shrink-0 flex-col p-4 sm:p-6 lg:h-auto lg:flex-1 lg:shrink">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div>
            <p translate="no" className="font-display text-[20px] leading-none font-semibold tracking-[-0.02em]">
              tarefinhas
            </p>
            <h1 className="mt-1 text-[13px] text-ink/60">{title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {tabs}
            {tools}
          </div>
        </header>
        {preview}
      </main>

      <aside
        aria-label={controlsLabel}
        className="flex min-h-0 flex-1 flex-col border-t border-ink/10 bg-canvas lg:w-[380px] lg:flex-none lg:border-t-0 lg:border-l"
      >
        {controls}
      </aside>
    </div>
  )
}

function BubblesScreen({ tabs }: { tabs: ReactNode }) {
  const [layout, setLayout] = useState<EditedLayout>('wide')
  const editor = useBubbleThemeEditor()
  return (
    <AdminLayout
      title="Admin das bolhas da página inicial"
      tabs={tabs}
      tools={
        <div role="group" aria-label="Tela da prévia" className="flex gap-1 rounded-full bg-ink/[0.08] p-1">
          {(Object.keys(SCREENS) as EditedLayout[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={layout === key}
              onClick={() => setLayout(key)}
              className="h-8 rounded-full px-4 text-[13px] font-medium text-ink/65 transition-colors hover:text-ink focus-visible:ring-3 focus-visible:ring-brand/30 focus-visible:outline-none aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow-[0_1px_2px_rgb(31_28_51/0.1)]"
            >
              {SCREENS[key].label}
            </button>
          ))}
        </div>
      }
      preview={<Preview layout={layout} />}
      controlsLabel="Controles das bolhas"
      controls={
        <>
          <SaveBar {...editor} file="src/config/bubble-theme.json" />
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <BubbleThemePanel layout={layout} />
          </div>
        </>
      }
    />
  )
}

const now = new Date().toISOString()
function sampleStep(id: string, text: string, scheduled = false): MiniTask {
  return {
    id: `admin-${id}`,
    mainTaskId: 'admin',
    text,
    position: 1,
    done: false,
    inProgress: false,
    createdAt: now,
    scheduledDate: scheduled ? '2026-01-01' : undefined,
  }
}

const SAMPLE_GROUPS = [
  {
    name: 'Ir ao mercado',
    color: '#a855f7',
    at: { x: 32, y: 36 },
    steps: [
      { id: 'm1', text: 'Comprar morango e banana para vitaminas', x: 16, y: 13 },
      { id: 'm2', text: 'Ver o preço do kiwi', x: 54, y: 13 },
      { id: 'm3', text: 'Passar na farmácia', x: 17, y: 62 },
    ],
  },
  {
    name: 'Pintar o quarto',
    color: '#f97316',
    at: { x: 70, y: 60 },
    steps: [
      { id: 'p1', text: 'Lixar a parede', x: 52, y: 87 },
      { id: 'p2', text: 'Comprar tinta', x: 86, y: 86 },
    ],
  },
  { name: 'Estudar para a prova', color: '#06b6d4', at: { x: 80, y: 22 }, steps: [] },
]

const SAMPLE_SLOTS = [
  { hour: '09:00', step: sampleStep('f1', 'Lixar a parede', true), color: '#f97316' },
  { hour: '10:00', step: null, color: '' },
  { hour: '11:00', step: sampleStep('f2', 'Ver o preço do kiwi', true), color: '#a855f7' },
  { hour: '12:00', step: null, color: '' },
]

// The sample is laid out at this size and scaled to fit, like the homepage preview.
const SAMPLE_STAGE = { width: 1180, height: 620 }

/** Sample balloons, as in the bank and in "Em foco", in the light or the dark theme of the app. */
function BalloonsPreview({ dark }: { dark: boolean }) {
  const area = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  useEffect(() => {
    const element = area.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setScale(Math.min(width / SAMPLE_STAGE.width, height / SAMPLE_STAGE.height, 1))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <DndContext>
      <div ref={area} className="relative min-h-0 flex-1">
      <div
        className={cn(
          'absolute top-1/2 left-1/2 flex origin-center gap-4 overflow-hidden rounded-[14px] bg-background p-4 text-foreground ring-1 ring-ink/10',
          dark && 'dark',
        )}
        style={{
          width: SAMPLE_STAGE.width,
          height: SAMPLE_STAGE.height,
          transform: `translate(-50%, -50%) scale(${scale})`,
          visibility: scale > 0 ? 'visible' : 'hidden',
        }}
      >
        <div className="w-64 shrink-0 self-start overflow-hidden rounded-xl border bg-card">
          <p className="border-b px-3 py-1.5 text-sm font-medium">Em foco</p>
          {SAMPLE_SLOTS.map((slot) => (
            <div key={slot.hour} className="grid grid-cols-[3rem_1fr]">
              <span className="border-b px-2 py-2 text-[11px] text-muted-foreground">{slot.hour}</span>
              <FocusSlot dropId={`admin-${slot.hour}`} label={slot.hour} className="border-l">
                {slot.step && <MiniTaskCard miniTask={slot.step} color={slot.color} compact />}
              </FocusSlot>
            </div>
          ))}
        </div>
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border bg-[radial-gradient(circle,#91919a_1px,transparent_1px)] bg-size-[20px_20px]">
          <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden>
            {SAMPLE_GROUPS.flatMap((group) =>
              group.steps.map((item) => (
                <line
                  key={item.id}
                  x1={`${group.at.x}%`}
                  y1={`${group.at.y}%`}
                  x2={`${item.x}%`}
                  y2={`${item.y}%`}
                  stroke={group.color}
                  strokeWidth={1.5}
                />
              )),
            )}
          </svg>
          {SAMPLE_GROUPS.map((group) => (
            <div key={group.name}>
              <div
                className="absolute h-24 w-60 -translate-x-1/2 -translate-y-1/2 text-white"
                style={{ left: `${group.at.x}%`, top: `${group.at.y}%` }}
              >
                <TaskBalloon
                  name={group.name}
                  color={group.color}
                  seedKey={`admin-${group.name}`}
                  menu={
                    <span className="grid size-7 place-content-center rounded-full bg-white/15 opacity-90 ring-1 ring-white/25 [&_svg]:size-4 [&_svg]:drop-shadow-[0_1px_1px_rgb(0_0_0/0.3)]">
                      <EllipsisIcon />
                    </span>
                  }
                />
              </div>
              {group.steps.map((item) => (
                <div
                  key={item.id}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${item.x}%`, top: `${item.y}%` }}
                >
                  <MiniTaskCard miniTask={sampleStep(item.id, item.text)} color={group.color} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      </div>
    </DndContext>
  )
}

function BalloonsScreen({ tabs }: { tabs: ReactNode }) {
  const [dark, setDark] = useState(false)
  const editor = useBalloonThemeEditor()
  return (
    <AdminLayout
      title="Admin dos balões do banco e do “Em foco”"
      tabs={tabs}
      tools={
        <div role="group" aria-label="Tema da prévia" className="flex gap-1 rounded-full bg-ink/[0.08] p-1">
          {[
            { key: false, label: 'Claro' },
            { key: true, label: 'Escuro' },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={dark === option.key}
              onClick={() => setDark(option.key)}
              className="h-8 rounded-full px-4 text-[13px] font-medium text-ink/65 transition-colors hover:text-ink focus-visible:ring-3 focus-visible:ring-brand/30 focus-visible:outline-none aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow-[0_1px_2px_rgb(31_28_51/0.1)]"
            >
              {option.label}
            </button>
          ))}
        </div>
      }
      preview={<BalloonsPreview dark={dark} />}
      controlsLabel="Controles dos balões"
      controls={
        <>
          <SaveBar {...editor} file="src/config/balloon-theme.json" />
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <BalloonThemePanel />
          </div>
        </>
      }
    />
  )
}

/** The "Progresso" tab of the profile with sample months, in the light or the dark theme of the app. */
function ProgressPreview({ dark }: { dark: boolean }) {
  const [sample] = useState(() => sampleProgress())
  const [shownKey, setShownKey] = useState(sample.current.key)
  const [week, setWeek] = useState<number | null>(null)
  const cycle = sample.all.get(shownKey) ?? sample.current
  return (
    <div className={cn('min-h-0 flex-1 overflow-y-auto rounded-[14px] bg-background p-5 text-foreground ring-1 ring-ink/10', dark && 'dark')}>
      <ProgressView
        cycle={cycle}
        memories={sample.memories}
        streak={cycle.current ? 4 : null}
        onBack={cycle.current ? undefined : () => setShownKey(sample.current.key)}
        onPickMemory={(key) => {
          setShownKey(key)
          setWeek(null)
        }}
        selectedWeek={week}
        onPickWeek={(index) => setWeek((current) => (current === index ? null : index))}
      />
    </div>
  )
}

function ProgressScreen({ tabs }: { tabs: ReactNode }) {
  const [dark, setDark] = useState(false)
  const editor = useProgressThemeEditor()
  return (
    <AdminLayout
      title="Admin do Progresso (a espiral do mês)"
      tabs={tabs}
      tools={
        <div role="group" aria-label="Tema da prévia" className="flex gap-1 rounded-full bg-ink/[0.08] p-1">
          {[
            { key: false, label: 'Claro' },
            { key: true, label: 'Escuro' },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={dark === option.key}
              onClick={() => setDark(option.key)}
              className="h-8 rounded-full px-4 text-[13px] font-medium text-ink/65 transition-colors hover:text-ink focus-visible:ring-3 focus-visible:ring-brand/30 focus-visible:outline-none aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow-[0_1px_2px_rgb(31_28_51/0.1)]"
            >
              {option.label}
            </button>
          ))}
        </div>
      }
      preview={<ProgressPreview dark={dark} />}
      controlsLabel="Controles do Progresso"
      controls={
        <>
          <SaveBar {...editor} file="src/config/progress-theme.json" />
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <ProgressThemePanel />
          </div>
        </>
      }
    />
  )
}

const SECTION_PARAMS: Record<AdminSection, string | null> = { bubbles: null, balloons: 'baloes', progress: 'progresso' }
const SECTION_TITLES: Record<AdminSection, string> = {
  bubbles: 'Admin das bolhas · Tarefinhas',
  balloons: 'Admin dos balões · Tarefinhas',
  progress: 'Admin do Progresso · Tarefinhas',
}

function AdminScreen() {
  const [params, setParams] = useSearchParams()
  const section: AdminSection =
    (Object.keys(SECTION_PARAMS) as AdminSection[]).find((key) => SECTION_PARAMS[key] === params.get('secao')) ?? 'bubbles'
  const tabs = (
    <SectionTabs
      section={section}
      onChange={(next) => {
        const value = SECTION_PARAMS[next]
        setParams(value ? { secao: value } : {}, { replace: true })
      }}
    />
  )

  useEffect(() => {
    const previous = document.title
    document.title = SECTION_TITLES[section]
    return () => {
      document.title = previous
    }
  }, [section])

  if (section === 'progress') return <ProgressScreen tabs={tabs} />
  return section === 'balloons' ? <BalloonsScreen tabs={tabs} /> : <BubblesScreen tabs={tabs} />
}

export function AdminView() {
  return (
    <BubbleThemeEditorProvider>
      <BalloonThemeEditorProvider>
        <ProgressThemeEditorProvider>
          <AdminScreen />
        </ProgressThemeEditorProvider>
      </BalloonThemeEditorProvider>
    </BubbleThemeEditorProvider>
  )
}
