import { ColorField, Section, SliderField } from '@/components/AdminFields'
import { GLASS_CONTROLS, REFLECTION_CONTROLS, type GlassControl } from '@/components/glassControls'
import { useBalloonThemeEditor } from '@/controllers/useBalloonThemeEditor'
import {
  BALLOON_COLOR_RANGES,
  BALLOON_HOME_GLASS_RANGES,
  BALLOON_GLOW_RANGES,
  BALLOON_LIGHT_RANGES,
  BALLOON_MOTION_RANGES,
  BALLOON_PERFORMANCE_RANGES,
  BALLOON_SHAPE_RANGES,
  BALLOON_TEXT_RANGES,
  BALLOON_TEXTURE_RANGES,
  BALLOON_TONES_RANGES,
  FALLBACK_BALLOON_THEME,
  type BalloonHomeGlassNumbers,
  type BalloonLook,
  type BalloonTheme,
  type NumberRange,
} from '@/models/balloonTheme'

interface Control {
  key: string
  label: string
  hint?: string
  /** Only in the soft style. */
  softOnly?: boolean
}

type NumberGroup = Exclude<keyof BalloonTheme, 'version' | 'style'>

interface Group {
  group: NumberGroup
  title: string
  open?: boolean
  /** Only for the soft style: the homepage style uses the glass of the homepage bubbles. */
  softOnly?: boolean
  ranges: Record<string, NumberRange>
  controls: Control[]
}

const GROUPS: Group[] = [
  {
    group: 'shape',
    title: 'Formato',
    open: true,
    ranges: BALLOON_SHAPE_RANGES,
    controls: [
      { key: 'capsule', label: 'Cápsula ↔ oval', hint: '1 é a cápsula (topo e base retos). 0 é o oval de baixo.' },
      { key: 'round', label: 'Oval: redondo ↔ quadrado', hint: '2 é uma elipse. Mais alto fica mais quadrado.' },
      { key: 'irregular', label: 'Irregular', hint: 'Contorno de gota de cera, cada balão diferente. 0 é limpo.' },
      { key: 'thickness', label: 'Espessura (3D)', hint: 'Mais baixo: mais achatado, com menos volume.' },
      { key: 'stepWidth', label: 'Largura do passo (pixels)' },
      { key: 'stepHeight', label: 'Altura do passo (pixels)' },
      { key: 'taskWidth', label: 'Largura da tarefa (pixels)' },
      { key: 'taskHeight', label: 'Altura da tarefa (pixels)' },
      {
        key: 'dockedRound',
        label: 'Cantos no “Em foco”',
        hint: 'Mais baixo: cantos mais redondos. Mais alto: quase um retângulo.',
      },
    ],
  },
  {
    group: 'tones',
    title: 'Tons',
    open: true,
    ranges: BALLOON_TONES_RANGES,
    controls: [
      { key: 'hueShift', label: 'Girar todas as cores (graus)', hint: '0 mantém a cor da tarefa. Gira a roda de cores.' },
      { key: 'lightHue', label: 'Tom claro: cor vizinha (graus)', hint: 'Quanto o tom claro foge da cor da tarefa. 0 é a mesma cor.' },
      { key: 'lightLift', label: 'Tom claro: mais claro' },
      { key: 'deepHue', label: 'Tom escuro: cor vizinha (graus)', hint: 'Quanto o tom escuro foge da cor da tarefa. 0 é a mesma cor.' },
      { key: 'deepDrop', label: 'Tom escuro: mais escuro' },
      { key: 'brightness', label: 'Brilho geral', hint: 'Mais claro ou mais escuro em todos os tons.' },
      { key: 'pastel', label: 'Pastel', hint: 'Mistura com branco: cores mais suaves.' },
    ],
  },
  {
    group: 'color',
    title: 'Cor',
    softOnly: true,
    ranges: BALLOON_COLOR_RANGES,
    controls: [
      { key: 'saturation', label: 'Saturação', hint: '1 mantém a cor da tarefa como é.' },
      { key: 'depth', label: 'Profundidade', hint: 'Tom mais escuro na borda de baixo: dá volume.' },
      { key: 'innerGlow', label: 'Brilho interno', hint: 'Luz que acende o lado oposto à luz, como lâmpada de lava.' },
      { key: 'lightTone', label: 'Tom vizinho', hint: 'A cor vizinha mais clara que passeia embaixo.' },
      { key: 'flow', label: 'Fluxo das cores', hint: '1 é a velocidade das bolhas da página inicial. 0 para.' },
    ],
  },
  {
    group: 'light',
    title: 'Luz',
    softOnly: true,
    ranges: BALLOON_LIGHT_RANGES,
    controls: [
      { key: 'highlight', label: 'Brilho largo', hint: 'Reflexo suave em cima, à esquerda.' },
      { key: 'sharpness', label: 'Nitidez do brilho largo', hint: '0 é suave e grande. 1 é pequeno e definido.' },
      { key: 'glint', label: 'Ponto de brilho', hint: 'O pontinho branco das bolhas da página inicial.' },
      { key: 'rim', label: 'Borda clara', hint: 'A linha clara que desenha o contorno.' },
      { key: 'rimWidth', label: 'Largura da borda clara' },
    ],
  },
  {
    group: 'glow',
    title: 'Luz em volta',
    ranges: BALLOON_GLOW_RANGES,
    controls: [
      { key: 'strength', label: 'Força', hint: '0 desliga.' },
      { key: 'size', label: 'Alcance (pixels)' },
      {
        key: 'tint',
        label: 'Branca ↔ cor da tarefa',
        hint: 'No tema claro, a luz branca some no fundo branco: um pouco de cor ajuda a ver.',
      },
    ],
  },
  {
    group: 'motion',
    title: 'Movimento',
    ranges: BALLOON_MOTION_RANGES,
    controls: [
      { key: 'breath', label: 'Respiro', hint: 'Quanto o balão cresce e volta. 0 deixa parado.' },
      { key: 'breathSeconds', label: 'Tempo de um respiro (segundos)' },
      { key: 'ripple', label: 'Ondulação', hint: 'Ondas na superfície. 0 é um balão firme.', softOnly: true },
      {
        key: 'flowVariety',
        label: 'Ritmo próprio das cores',
        hint: 'Cada balão com a sua velocidade no fluxo das cores, para não andarem juntos. 0 deixa todos iguais.',
      },
    ],
  },
  {
    group: 'text',
    title: 'Texto',
    ranges: BALLOON_TEXT_RANGES,
    controls: [
      { key: 'stepSize', label: 'Tamanho no passo (pixels)' },
      { key: 'taskSize', label: 'Tamanho na tarefa (pixels)' },
      { key: 'weight', label: 'Peso das letras', hint: '400 é normal. 800 é extranegrito.' },
      { key: 'shadow', label: 'Sombra do texto', hint: 'Ajuda a ler sobre partes claras. 0 desliga.' },
      { key: 'veil', label: 'Véu atrás do texto', hint: 'Escurece de leve só atrás do texto, para ler em balões claros. 0 desliga.' },
    ],
  },
  {
    group: 'texture',
    title: 'Textura',
    softOnly: true,
    ranges: BALLOON_TEXTURE_RANGES,
    controls: [{ key: 'grain', label: 'Granulado', hint: '0 é liso.' }],
  },
  {
    group: 'performance',
    title: 'Desempenho',
    ranges: BALLOON_PERFORMANCE_RANGES,
    controls: [
      {
        key: 'idleFps',
        label: 'Quadros por segundo parado',
        hint: 'Quantas vezes por segundo um balão parado é redesenhado. Mais baixo deixa o sistema mais leve.',
      },
      {
        key: 'resolution',
        label: 'Resolução',
        hint: 'Mais baixo é mais leve e um pouco mais suave. 1 é a resolução da tela comum.',
      },
    ],
  },
]

const LOOKS: { key: BalloonLook; label: string; note: string }[] = [
  { key: 'soft', label: 'Do sistema', note: 'Cor, luz e textura ajustáveis aqui.' },
  {
    key: 'homepage',
    label: 'Igual à página inicial',
    note: 'O vidro das bolhas da página inicial, com os mesmos controles do admin delas e valores próprios dos balões.',
  },
]

function LookPicker() {
  const { draft, change } = useBalloonThemeEditor()
  const current = LOOKS.find((look) => look.key === draft.style.look) ?? LOOKS[0]
  return (
    <div className="px-5 pb-4">
      <div role="radiogroup" aria-label="Estilo dos balões" className="flex gap-1 rounded-full bg-ink/[0.08] p-1">
        {LOOKS.map((look) => (
          <button
            key={look.key}
            type="button"
            role="radio"
            aria-checked={draft.style.look === look.key}
            onClick={() => change((theme) => ({ ...theme, style: { look: look.key } }))}
            className="h-8 flex-1 rounded-full px-3 text-[13px] font-medium text-ink/65 transition-colors hover:text-ink focus-visible:ring-3 focus-visible:ring-brand/30 focus-visible:outline-none aria-checked:bg-white aria-checked:text-ink aria-checked:shadow-[0_1px_2px_rgb(31_28_51/0.1)]"
          >
            {look.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[12px] leading-snug text-ink/55">{current.note}</p>
    </div>
  )
}

const HOME_MOTION_CONTROLS: { key: keyof BalloonHomeGlassNumbers; label: string; hint?: string }[] = [
  { key: 'ripple', label: 'Ondulação', hint: '1 é o padrão das bolhas. 0 é um balão firme.' },
  { key: 'colorFlow', label: 'Fluxo das cores', hint: '1 é o padrão das bolhas. 0 para.' },
]

type HomeControl = { key: keyof BalloonHomeGlassNumbers; label: string; hint?: string }

// Settings only of the balloons (not in the homepage admin), next to the homepage control they go with.
const BALLOON_ONLY_AFTER: Partial<Record<string, HomeControl[]>> = {
  innerGlow: [
    {
      key: 'centerBrightness',
      label: 'Claridade do miolo',
      hint: '1 é como na página inicial. Abaixo de 1 o meio do balão fica mais fundo; acima, mais claro. A borda não muda.',
    },
  ],
  rimShine: [
    {
      key: 'rimWidth',
      label: 'Largura da borda brilhante',
      hint: '1 é como na página inicial (o brilho entra no balão). 0 é uma linha fina só na beirada.',
    },
    { key: 'rimTint', label: 'Cor da borda brilhante', hint: '0 é branco. 1 é a cor da tarefa.' },
  ],
}

const LIGHT_ANGLE_CONTROL: HomeControl = {
  key: 'lightAngle',
  label: 'Direção da luz (graus)',
  hint: '0 é de cima à esquerda, como na página inicial. 90 vem de cima à direita; -90, de baixo à esquerda.',
}

/** The homepage controls with the balloon-only ones after the one they go with. */
function withBalloonOnly(controls: GlassControl[]): HomeControl[] {
  return controls.flatMap((control) => [control, ...(BALLOON_ONLY_AFTER[control.key] ?? [])])
}

/** The homepage glass controls (same as the homepage bubbles admin), with values of the balloons. */
function HomeGlassSections() {
  const { draft, change } = useBalloonThemeEditor()
  const slider = (control: HomeControl) => (
    <SliderField
      key={control.key}
      label={control.label}
      hint={control.hint}
      value={draft.homeGlass[control.key]}
      range={BALLOON_HOME_GLASS_RANGES[control.key]}
      onChange={(value) => change((theme) => ({ ...theme, homeGlass: { ...theme.homeGlass, [control.key]: value } }))}
    />
  )
  return (
    <>
      <Section title="Vidro" defaultOpen>
        <div className="px-5 pb-3">{withBalloonOnly(GLASS_CONTROLS).map(slider)}</div>
      </Section>
      <Section title="Reflexos" defaultOpen>
        <div className="px-5 pb-3">{withBalloonOnly(REFLECTION_CONTROLS).map(slider)}
          {slider(LIGHT_ANGLE_CONTROL)}
        </div>
      </Section>
      <Section title="Movimento do vidro">
        <div className="px-5 pb-3">{HOME_MOTION_CONTROLS.map(slider)}</div>
      </Section>
      <Section title="Luz do fundo">
        <div className="px-5 pb-3">
          <div className="py-2">
            <ColorField
              label="Cor do facho de luz"
              value={draft.homeGlass.beamColor}
              onChange={(beamColor) => change((theme) => ({ ...theme, homeGlass: { ...theme.homeGlass, beamColor } }))}
            />
          </div>
          {slider({
            key: 'beamStrength',
            label: 'Força do facho de luz',
            hint: 'Nos balões não há parede: é quanto o brilho largo pega a cor do facho.',
          })}
        </div>
      </Section>
    </>
  )
}

/** The controls of the balloons of the app, grouped like the homepage bubbles admin. */
export function BalloonThemePanel() {
  const { draft, change } = useBalloonThemeEditor()
  const homepage = draft.style.look === 'homepage'
  return (
    <>
      <Section title="Estilo" defaultOpen>
        <LookPicker />
      </Section>
      {homepage && <HomeGlassSections />}
      {/* In the homepage style, Cor, Luz and Textura of the soft style do not apply: they are hidden. */}
      {GROUPS.filter((item) => !(homepage && item.softOnly)).map(({ group, title, open, ranges, controls }) => (
        <Section key={group} title={title} defaultOpen={open && !homepage}>
          <div className="px-5 pb-3">
            {group === 'text' && (
              <div className="py-2">
                <ColorField
                  label="Cor do texto"
                  value={draft.text.color}
                  onChange={(color) => change((theme) => ({ ...theme, text: { ...theme.text, color } }))}
                />
              </div>
            )}
            {controls.filter((control) => !(homepage && control.softOnly)).map((control) => (
              <SliderField
                key={control.key}
                label={control.label}
                hint={control.hint}
                value={(draft[group] as unknown as Record<string, number>)[control.key]}
                range={ranges[control.key]}
                onChange={(value) =>
                  change((theme): BalloonTheme => ({ ...theme, [group]: { ...theme[group], [control.key]: value } }))
                }
              />
            ))}
          </div>
        </Section>
      ))}
      <div className="px-5 py-4">
        <button
          type="button"
          onClick={() => change(() => FALLBACK_BALLOON_THEME)}
          className="h-9 w-full rounded-full border border-ink/20 px-4 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5 focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none"
        >
          Voltar aos valores de fábrica
        </button>
      </div>
    </>
  )
}
