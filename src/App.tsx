import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { AppLayout } from '@/components/app-layout'
import { useSignedIn } from '@/hooks/use-signed-in'
import { resumeChanges } from '@/lib/offline-changes'
import { persistOptions } from '@/lib/persistence'
import { queryClient } from '@/lib/query-client'
import { AdminPage } from '@/pages/admin-page'
import { AppointmentsPage } from '@/pages/appointments-page'
import { CarPage } from '@/pages/car-page'
import { CategoriesPage } from '@/pages/categories-page'
import { ChatPage } from '@/pages/chat-page'
import { ConsumptionPage } from '@/pages/consumption-page'
import { ContactPage } from '@/pages/contact-page'
import { CountdownsPage } from '@/pages/countdowns-page'
import { ContactsPage } from '@/pages/contacts-page'
import { DocumentsPage } from '@/pages/documents-page'
import { ExpenseListPage } from '@/pages/expense-list-page'
import { ExpenseListsPage } from '@/pages/expense-lists-page'
import { HealthChecksPage } from '@/pages/health-checks-page'
import { HomePage } from '@/pages/home-page'
import { HousingPage } from '@/pages/housing-page'
import { IngredientPage } from '@/pages/ingredient-page'
import { IngredientsPage } from '@/pages/ingredients-page'
import { ListPage } from '@/pages/list-page'
import { ListsPage } from '@/pages/lists-page'
import { LoginPage } from '@/pages/login-page'
import { MeterPage } from '@/pages/meter-page'
import { MorePage } from '@/pages/more-page'
import { NetSalaryPage } from '@/pages/net-salary-page'
import { PetPage } from '@/pages/pet-page'
import { ProfilePage } from '@/pages/profile-page'
import { RecipeEditPage } from '@/pages/recipe-edit-page'
import { RecipePage } from '@/pages/recipe-page'
import { RecipesPage } from '@/pages/recipes-page'
import { SettingsPage } from '@/pages/settings-page'
import { SubscriptionsPage } from '@/pages/subscriptions-page'
import { TodoListPage } from '@/pages/todo-list-page'
import { TodoListsPage } from '@/pages/todo-lists-page'
import { VacationPage } from '@/pages/vacation-page'
import { VaccinationsPage } from '@/pages/vaccinations-page'
import { WeekPage } from '@/pages/week-page'

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/home" replace /> },
      { path: 'home', element: <HomePage /> },
      { path: 'week', element: <WeekPage /> },
      { path: 'lists', element: <ListsPage /> },
      { path: 'lists/:id', element: <ListPage /> },
      { path: 'categories/:kind', element: <CategoriesPage /> },
      { path: 'recipes', element: <RecipesPage /> },
      { path: 'recipes/new', element: <RecipeEditPage key="new" /> },
      { path: 'recipes/:id', element: <RecipePage /> },
      { path: 'recipes/:id/edit', element: <RecipeEditPage /> },
      { path: 'ingredients', element: <IngredientsPage /> },
      { path: 'ingredients/new', element: <IngredientPage key="new" /> },
      { path: 'ingredients/:id', element: <IngredientPage /> },
      { path: 'todos', element: <TodoListsPage /> },
      { path: 'todos/:id', element: <TodoListPage /> },
      { path: 'appointments', element: <AppointmentsPage /> },
      { path: 'pet', element: <PetPage /> },
      { path: 'car', element: <CarPage /> },
      { path: 'housing', element: <HousingPage /> },
      { path: 'consumption', element: <ConsumptionPage /> },
      { path: 'consumption/:id', element: <MeterPage /> },
      { path: 'vacation', element: <VacationPage /> },
      { path: 'contacts', element: <ContactsPage /> },
      { path: 'contacts/:id', element: <ContactPage /> },
      { path: 'expenses', element: <ExpenseListsPage /> },
      { path: 'expenses/:id', element: <ExpenseListPage /> },
      { path: 'countdowns', element: <CountdownsPage /> },
      { path: 'subscriptions', element: <SubscriptionsPage /> },
      { path: 'documents', element: <DocumentsPage /> },
      { path: 'health-checks', element: <HealthChecksPage /> },
      { path: 'vaccinations', element: <VaccinationsPage /> },
      { path: 'net-salary', element: <NetSalaryPage /> },
      { path: 'chat', element: <ChatPage /> },
      { path: 'admin', element: <AdminPage /> },
      { path: 'more', element: <MorePage /> },
      { path: 'profile', element: <ProfilePage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/home" replace /> },
    ],
  },
])

// Sent by public/push-worker.js when a notification is tapped.
navigator.serviceWorker?.addEventListener('message', ({ data }) => {
  if (data?.type === 'open') void router.navigate(data.url)
})

export default function App() {
  const signedIn = useSignedIn()

  if (!signedIn) return <LoginPage />
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
      onSuccess={resumeChanges}
    >
      <RouterProvider router={router} />
    </PersistQueryClientProvider>
  )
}
