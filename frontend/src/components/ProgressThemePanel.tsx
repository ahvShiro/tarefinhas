import { ColorField, Section, SliderField } from '@/components/AdminFields'
import { GLASS_CONTROLS, REFLECTION_CONTROLS } from '@/components/glassControls'
import { useProgressThemeEditor } from '@/controllers/useProgressThemeEditor'
import type { BalloonHomeGlassNumbers, NumberRange } from '@/models/balloonTheme'
import {
  BUBBLE_RANGES,
  DAY_RANGES,
  FALLBACK_PROGRESS_THEME,
  LABEL_RANGES,
  LINE_RANGES,
  PROGRESS_GLASS_RANGES,
  SPIRAL_RANGES,
  type ProgressTheme,
} from '@/models/progressTheme'

interface Control {
  key: string
  label: string
  hint?: string
}

type Group = 'spiral' | 'bubbles' | 'days' | 'line' | 'labels'

interface GroupSpec {
  group: Group
  title: string
  open?: boolean
  ranges: Record<string, NumberRange>
  /** The color setting of the group, shown first. */
  color?: { key: string; label: string }
  controls: Control[]
}

const GROUPS: GroupSpec[] = [
  {
    group: 'spiral',
    title: 'Espiral',
    open: true,
    ranges: SPIRAL_RANGES,
    controls: [
      { key: 'turns', label: 'Voltas', hint: 'Quantas voltas a linha dá do meio até o fim do mês.' },
      { key: 'inner', label: 'Começo (distância do meio)', hint: 'Onde a linha começa. 0 é bem no centro.' },
      { key: 'outer', label: 'Fim (distância do meio)', hint: 'Mais alto abre a espiral e espaça mais as bolhas.' },
      { key: 'rotation', label: 'Girar (graus)', hint: 'Onde fica o começo do mês.' },
      { key: 'clockwise', label: 'Sentido', hint: '1 é horário. 0 é anti-horário.' },
      { key: 'size', label: 'Largura máxima do desenho (pixels)', hint: 'Numa tela grande o desenho não passa disso; nas menores, encolhe para caber.' },
    ],
  },
  {
    group: 'bubbles',
    title: 'Bolhas',
    open: true,
    ranges: BUBBLE_RANGES,
    controls: [
      { key: 'minSize', label: 'Tamanho com 1 passo (pixels)' },
      { key: 'maxSize', label: 'Tamanho de uma semana cheia (pixels)' },
      { key: 'fullAt', label: 'Passos de uma semana cheia', hint: 'Com mais passos a bolha não cresce mais.' },
      { key: 'thickness', label: 'Espessura (3D)', hint: 'Mais baixo: mais achatada.' },
      { key: 'breath', label: 'Respiro', hint: 'Quanto a bolha cresce e volta. 0 parada.' },
      { key: 'breathSeconds', label: 'Segundos de cada respiro' },
      { key: 'memorySize', label: 'Tamanho das memórias (pixels)', hint: 'A bolha de um mês fechado, o maior deles.' },
    ],
  },
  {
    group: 'days',
    title: 'Dias',
    ranges: DAY_RANGES,
    color: { key: 'color', label: 'Cor dos dias' },
    controls: [
      { key: 'minDot', label: 'Ponto com 1 passo (pixels)' },
      { key: 'maxDot', label: 'Ponto de um dia cheio (pixels)' },
      { key: 'fullAt', label: 'Passos de um dia cheio' },
      { key: 'futureOpacity', label: 'Dias que ainda vêm', hint: 'Quanto aparecem os dias e a linha que ainda não chegaram.' },
    ],
  },
  {
    group: 'line',
    title: 'Linha',
    ranges: LINE_RANGES,
    color: { key: 'color', label: 'Cor da linha' },
    controls: [
      { key: 'width', label: 'Espessura (pixels)' },
      { key: 'opacity', label: 'Opacidade' },
    ],
  },
  {
    group: 'labels',
    title: 'Textos',
    ranges: LABEL_RANGES,
    color: { key: 'dateColor', label: 'Cor das datas' },
    controls: [
      { key: 'dateSize', label: 'Tamanho das datas (pixels)' },
      { key: 'detailSize', label: 'Tamanho da linha de baixo (pixels)' },
      { key: 'gap', label: 'Espaço até a bolha (pixels)' },
    ],
  },
]

type GlassControl = { key: keyof BalloonHomeGlassNumbers; label: string; hint?: string }

const EXTRA_GLASS: GlassControl[] = [
  { key: 'centerBrightness', label: 'Claridade do miolo', hint: '1 é como na página inicial.' },
  { key: 'rimWidth', label: 'Largura da borda brilhante', hint: '1 é como na página inicial. 0 é uma linha fina.' },
  { key: 'rimTint', label: 'Cor da borda brilhante', hint: '0 é branco. 1 é a cor da tarefa.' },
  { key: 'lightAngle', label: 'Direção da luz (graus)', hint: '0 é de cima à esquerda.' },
]

const GLASS_MOTION: GlassControl[] = [
  { key: 'ripple', label: 'Ondulação', hint: '1 é o padrão das bolhas. 0 é firme.' },
  { key: 'colorFlow', label: 'Fluxo das cores', hint: '1 é o padrão das bolhas. 0 para.' },
]

/** The controls of "Progresso" in the admin: spiral, bubbles and their glass, days, line and texts. */
export function ProgressThemePanel() {
  const { draft, change } = useProgressThemeEditor()

  const glassSlider = (control: GlassControl) => (
    <SliderField
      key={control.key}
      label={control.label}
      hint={control.hint}
      value={draft.glass[control.key]}
      range={PROGRESS_GLASS_RANGES[control.key]}
      onChange={(value) => change((theme) => ({ ...theme, glass: { ...theme.glass, [control.key]: value } }))}
    />
  )

  return (
    <>
      {GROUPS.slice(0, 2).map((spec) => (
        <GroupSection key={spec.group} spec={spec} />
      ))}
      <Section title="Vidro das bolhas">
        <div className="px-5 pb-3">
          {[...GLASS_CONTROLS, ...REFLECTION_CONTROLS].map((control) => glassSlider(control as GlassControl))}
          {EXTRA_GLASS.map(glassSlider)}
        </div>
      </Section>
      <Section title="Movimento e luz do vidro">
        <div className="px-5 pb-3">
          {GLASS_MOTION.map(glassSlider)}
          <div className="py-2">
            <ColorField
              label="Cor do facho de luz"
              value={draft.glass.beamColor}
              onChange={(beamColor) => change((theme) => ({ ...theme, glass: { ...theme.glass, beamColor } }))}
            />
          </div>
          {glassSlider({ key: 'beamStrength', label: 'Força do facho de luz', hint: 'Quanto o brilho largo pega a cor do facho.' })}
        </div>
      </Section>
      {GROUPS.slice(2).map((spec) => (
        <GroupSection key={spec.group} spec={spec} />
      ))}
      <div className="px-5 py-4">
        <button
          type="button"
          onClick={() => change(() => FALLBACK_PROGRESS_THEME)}
          className="h-9 w-full rounded-full border border-ink/20 px-4 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5 focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none"
        >
          Voltar aos valores de fábrica
        </button>
      </div>
    </>
  )
}

function GroupSection({ spec }: { spec: GroupSpec }) {
  const { draft, change } = useProgressThemeEditor()
  const values = draft[spec.group] as unknown as Record<string, number | string>
  const set = (key: string, value: number | string) =>
    change((theme): ProgressTheme => ({ ...theme, [spec.group]: { ...theme[spec.group], [key]: value } }))
  return (
    <Section title={spec.title} defaultOpen={spec.open}>
      <div className="px-5 pb-3">
        {spec.color && (
          <div className="py-2">
            <ColorField label={spec.color.label} value={String(values[spec.color.key])} onChange={(color) => set(spec.color!.key, color)} />
          </div>
        )}
        {spec.controls.map((control) => (
          <SliderField
            key={control.key}
            label={control.label}
            hint={control.hint}
            value={Number(values[control.key])}
            range={spec.ranges[control.key]}
            onChange={(value) => set(control.key, value)}
          />
        ))}
      </div>
    </Section>
  )
}
