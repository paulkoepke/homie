import {
  Calculator,
  CalendarClock,
  CalendarDays,
  Car,
  ChefHat,
  Contact,
  Gauge,
  HeartPulse,
  Hourglass,
  House,
  IdCard,
  KeyRound,
  ListTodo,
  type LucideIcon,
  MessageCircle,
  PawPrint,
  ReceiptEuro,
  Repeat,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Syringe,
  TreePalm,
} from 'lucide-react'

export interface NavItem {
  /** Stored in the tab settings of the users, so it must not change. */
  id: string
  to: string
  label: string
  icon: LucideIcon
  sections: string[]
}

/** Always first. */
export const homeItem: NavItem = {
  id: 'home',
  to: '/home',
  label: 'Home',
  icon: House,
  sections: ['/home'],
}

/** Everyone can sort, pin and hide these in the settings. This is the default order. */
export const tabItems: NavItem[] = [
  { id: 'week', to: '/week', label: 'Woche', icon: CalendarDays, sections: ['/week'] },
  {
    id: 'lists',
    to: '/lists',
    label: 'Einkauf',
    icon: ShoppingCart,
    sections: ['/lists', '/categories'],
  },
  {
    id: 'appointments',
    to: '/appointments',
    label: 'Termine',
    icon: CalendarClock,
    sections: ['/appointments'],
  },
  { id: 'todos', to: '/todos', label: 'Todos', icon: ListTodo, sections: ['/todos'] },
  { id: 'chat', to: '/chat', label: 'Chat', icon: MessageCircle, sections: ['/chat'] },
  {
    id: 'recipes',
    to: '/recipes',
    label: 'Rezepte',
    icon: ChefHat,
    sections: ['/recipes', '/ingredients'],
  },
  { id: 'vacation', to: '/vacation', label: 'Urlaub', icon: TreePalm, sections: ['/vacation'] },
  {
    id: 'countdowns',
    to: '/countdowns',
    label: 'Countdowns',
    icon: Hourglass,
    sections: ['/countdowns'],
  },
  { id: 'contacts', to: '/contacts', label: 'Kontakte', icon: Contact, sections: ['/contacts'] },
  { id: 'housing', to: '/housing', label: 'Wohnen', icon: KeyRound, sections: ['/housing'] },
  {
    id: 'consumption',
    to: '/consumption',
    label: 'Verbrauch',
    icon: Gauge,
    sections: ['/consumption'],
  },
  { id: 'pet', to: '/pet', label: 'Haustier', icon: PawPrint, sections: ['/pet'] },
  { id: 'car', to: '/car', label: 'Auto', icon: Car, sections: ['/car'] },
  {
    id: 'expenses',
    to: '/expenses',
    label: 'Ausgaben',
    icon: ReceiptEuro,
    sections: ['/expenses'],
  },
  {
    id: 'subscriptions',
    to: '/subscriptions',
    label: 'Abos',
    icon: Repeat,
    sections: ['/subscriptions'],
  },
  {
    id: 'documents',
    to: '/documents',
    label: 'Ausweise',
    icon: IdCard,
    sections: ['/documents'],
  },
  {
    id: 'health-checks',
    to: '/health-checks',
    label: 'Vorsorge',
    icon: HeartPulse,
    sections: ['/health-checks'],
  },
  {
    id: 'vaccinations',
    to: '/vaccinations',
    label: 'Impfpass',
    icon: Syringe,
    sections: ['/vaccinations'],
  },
  {
    id: 'net-salary',
    to: '/net-salary',
    label: 'Brutto-Netto',
    icon: Calculator,
    sections: ['/net-salary'],
  },
]

/** Only for admins, who cannot hide it. */
export const adminItem: NavItem = {
  id: 'admin',
  to: '/admin',
  label: 'Admin',
  icon: ShieldCheck,
  sections: ['/admin'],
}

/** Always last, and never hidden, because it brings hidden tabs back. */
export const settingsItem: NavItem = {
  id: 'settings',
  to: '/settings',
  label: 'Einstellungen',
  icon: Settings,
  sections: ['/settings'],
}
