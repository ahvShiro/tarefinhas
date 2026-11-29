import { ChartNoAxesColumnIcon, CircleUserRoundIcon, ImagesIcon, LayersIcon, LayoutDashboardIcon, type LucideIcon } from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import { cn } from '@/lib/utils'
import { PROGRESS_LINK, ROUTES } from '@/views/routes'

const ITEMS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: ROUTES.tasks, label: 'Visão geral', icon: LayoutDashboardIcon },
  { to: ROUTES.pick, label: 'Escolher', icon: LayersIcon },
  { to: ROUTES.gallery, label: 'Galeria', icon: ImagesIcon },
  { to: PROGRESS_LINK, label: 'Progresso', icon: ChartNoAxesColumnIcon },
  { to: ROUTES.profile, label: 'Perfil', icon: CircleUserRoundIcon },
]

/**
 * The menu at the bottom of the screen on phones (S3): the four screens of the app, the current one marked. From the
 * `md` width up it is hidden, and the buttons at the top of each screen take its place.
 */
export function AppBottomNav() {
  const location = useLocation()
  const onProgress = location.pathname === ROUTES.profile && new URLSearchParams(location.search).get('aba') === 'progresso'
  return (
    <nav
      aria-label="Telas do app"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-5">
        {ITEMS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              className={({ isActive: routeActive }) =>
                cn(
                  'flex flex-col items-center gap-0.5 py-2 text-[11px] outline-none focus-visible:bg-muted [&_svg]:size-5',
                  isCurrent(to, routeActive, onProgress) ? 'font-semibold text-foreground' : 'text-muted-foreground',
                )
              }
            >
              {({ isActive: routeActive }) => (
                <>
                  <span
                    className={cn(
                      'grid h-7 w-12 place-content-center rounded-full',
                      isCurrent(to, routeActive, onProgress) && 'bg-muted',
                    )}
                  >
                    <Icon />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** "Perfil" and "Progresso" share the profile route: the progress tab marks "Progresso", the other tabs "Perfil". */
function isCurrent(to: string, routeActive: boolean, onProgress: boolean): boolean {
  if (to === PROGRESS_LINK) return onProgress
  if (to === ROUTES.profile) return routeActive && !onProgress
  return routeActive
}
