import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from '@/controllers/AuthProvider'
import { RequireAuth } from '@/components/RequireAuth'
import { usePreviewBubbleTheme } from '@/controllers/bubbleThemePreview'
import { AttachmentsProvider } from '@/controllers/AttachmentsProvider'
import { TaskTemplatesProvider } from '@/controllers/TaskTemplatesProvider'
import { TasksProvider } from '@/controllers/TasksProvider'
import { ToastProvider } from '@/controllers/ToastProvider'
import { GalleryView } from '@/views/GalleryView'
import { HomeView } from '@/views/HomeView'
import { OverviewView } from '@/views/OverviewView'
import { PickView } from '@/views/PickView'
import { ProfileView } from '@/views/ProfileView'
import { ROUTES } from '@/views/routes'

// Admin page of the homepage bubbles: only on the dev server. The production build leaves it out.
const AdminView = import.meta.env.DEV
  ? lazy(() => import('@/views/AdminView').then((module) => ({ default: module.AdminView })))
  : null

function HomeScreen() {
  // Inside the admin page's preview frame, the homepage shows the draft theme. Elsewhere this is null.
  const previewTheme = usePreviewBubbleTheme()
  return <HomeView bubbleTheme={previewTheme ?? undefined} />
}

export default function App() {
  return (
    <ToastProvider>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path={ROUTES.home} element={<HomeScreen />} />
          <Route
            path={ROUTES.tasks}
            element={
              <RequireAuth>
                <TasksProvider>
                  <AttachmentsProvider>
                    <TaskTemplatesProvider>
                      <OverviewView />
                    </TaskTemplatesProvider>
                  </AttachmentsProvider>
                </TasksProvider>
              </RequireAuth>
            }
          />
          <Route
            path={ROUTES.pick}
            element={
              <RequireAuth>
                <TasksProvider>
                  <AttachmentsProvider>
                    <TaskTemplatesProvider>
                      <PickView />
                    </TaskTemplatesProvider>
                  </AttachmentsProvider>
                </TasksProvider>
              </RequireAuth>
            }
          />
          <Route
            path={ROUTES.gallery}
            element={
              <RequireAuth>
                <TasksProvider>
                  <AttachmentsProvider>
                    <GalleryView />
                  </AttachmentsProvider>
                </TasksProvider>
              </RequireAuth>
            }
          />
          <Route
            path={ROUTES.profile}
            element={
              <RequireAuth>
                <TasksProvider>
                  <AttachmentsProvider>
                    <TaskTemplatesProvider>
                      <ProfileView />
                    </TaskTemplatesProvider>
                  </AttachmentsProvider>
                </TasksProvider>
              </RequireAuth>
            }
          />
          {AdminView && (
            <Route
              path={ROUTES.admin}
              element={
                <Suspense fallback={null}>
                  <AdminView />
                </Suspense>
              }
            />
          )}
          <Route path="*" element={<Navigate to={ROUTES.home} replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
    </ToastProvider>
  )
}
