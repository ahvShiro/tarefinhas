import { CheckCheckIcon, HistoryIcon, LogOutIcon, TrendingUpIcon, UserRoundCogIcon, type LucideIcon } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AppBottomNav } from '@/components/AppBottomNav'
import { AppBrand } from '@/components/AppBrand'
import { DeleteAccountSection, PasswordForm } from '@/components/AccountSettings'
import { BankHistorySection } from '@/components/BankHistorySection'
import { CompletedSection } from '@/components/CompletedSection'
import { PreferencesForm } from '@/components/PreferencesForm'
import { ProfileHero } from '@/components/ProfileHero'
import { ProgressSection } from '@/components/progress/ProgressSection'
import { Button, buttonVariants } from '@/components/ui/button'
import { useAuth } from '@/controllers/useAuth'
import { cn } from '@/lib/utils'
import { ProfilePhotoImage } from '@/components/ProfilePhotoImage'
import { PROGRESS_LINK, ROUTES } from './routes'

const CARD = 'flex w-full flex-col gap-3 rounded-lg border bg-card p-4'

/** The tabs of the profile; "Conta" (with the photo large) opens first. The id goes in the address (`?aba=`). */
const TABS: { id: string; label: string; icon: LucideIcon; description: string }[] = [
  { id: 'conta', label: 'Conta', icon: UserRoundCogIcon, description: 'Sua foto, seu nome, as preferências e a senha.' },
  { id: 'progresso', label: 'Progresso', icon: TrendingUpIcon, description: 'Cada mês é uma espiral das suas semanas; os meses fechados viram memórias.' },
  {
    id: 'concluidas',
    label: 'Concluídas',
    icon: CheckCheckIcon,
    description: 'Os passos feitos, uma semana por vez. Clique numa tarefa ou num passo para ver mais.',
  },
  {
    id: 'historico',
    label: 'Histórico',
    icon: HistoryIcon,
    description: 'O que estava no banco de tarefas num dia do passado.',
  },
]

/**
 * The profile: a side panel (small photo and name, the tabs, "Sair") and the content of the tab picked, using the
 * width of the screen. "Conta" opens first, with the photo large in the middle. On a phone the panel goes on top and
 * the tabs become a row.
 */
export function ProfileView() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((item) => item.id === params.get('aba')) ?? TABS[0]

  async function handleSignOut() {
    await signOut()
    void navigate(ROUTES.home, { replace: true })
  }

  // RequireAuth keeps this screen closed without a profile, so this only guards the types.
  if (!profile) return null

  return (
    <div className="flex min-h-dvh flex-col gap-3 p-3 pb-20 md:pb-3">
      <header className="flex items-center justify-between">
        <AppBrand />
        <div className="flex items-center gap-2">
          {/* On phones the bottom menu has these. */}
          <div className="hidden items-center gap-2 md:flex">
            <Link to={ROUTES.tasks} className={buttonVariants({ variant: 'outline' })}>
              Visão geral
            </Link>
            <Link to={ROUTES.pick} className={buttonVariants({ variant: 'outline' })}>
              Escolher tarefas do dia
            </Link>
            <Link to={ROUTES.gallery} className={buttonVariants({ variant: 'outline' })}>
              Galeria
            </Link>
            <Link to={PROGRESS_LINK} className={buttonVariants({ variant: 'outline' })}>
              Progresso
            </Link>
          </div>
        </div>
      </header>

      <div className="grid flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-3 lg:self-start">
          <div className="flex min-w-0 items-center gap-3">
            <ProfilePhotoImage
              photo={profile.photo}
              alt=""
              className="size-10 shrink-0 rounded-full object-cover ring-1 ring-foreground/15"
            />
            <div className="min-w-0">
              <p className="truncate font-heading font-semibold">{profile.name}</p>
              <p className="truncate text-xs text-muted-foreground">{profile.email}</p>
            </div>
          </div>

          <nav aria-label="Seções do perfil" className="-mx-1 overflow-x-auto px-1 lg:mx-0 lg:overflow-visible lg:px-0">
            <ul className="flex gap-1 lg:flex-col">
              {TABS.map((item) => {
                const Icon = item.icon
                const active = item.id === tab.id
                return (
                  <li key={item.id} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setParams({ aba: item.id }, { replace: true })}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-4',
                        active ? 'bg-primary font-medium text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                      )}
                    >
                      <Icon />
                      {item.label}
                    </button>
                  </li>
                )
              })}
            </ul>
          </nav>

          {/* On a phone "Sair" is at the end of the "Conta" tab. */}
          <div className="hidden lg:block">
            <Button variant="outline" onClick={() => void handleSignOut()}>
              <LogOutIcon />
              Sair
            </Button>
          </div>
        </aside>

        <main className="flex min-w-0 flex-col gap-4 pb-6">
          <div>
            <h2 className="font-heading text-xl font-semibold">{tab.label}</h2>
            <p className="text-sm text-muted-foreground">{tab.description}</p>
          </div>

          {tab.id === 'progresso' && <ProgressSection />}
          {tab.id === 'concluidas' && <CompletedSection />}
          {tab.id === 'historico' && <BankHistorySection />}
          {tab.id === 'conta' && <ProfileHero />}
          {tab.id === 'conta' && (
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <PreferencesForm className={CARD} />
              <div className="flex flex-col gap-4">
                <PasswordForm />
                <DeleteAccountSection />
                <div className="lg:hidden">
                  <Button variant="outline" onClick={() => void handleSignOut()}>
                    <LogOutIcon />
                    Sair
                  </Button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
      <AppBottomNav />
    </div>
  )
}
