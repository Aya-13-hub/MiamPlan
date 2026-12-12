// Stockage partagé de l'application (démonstration, navigateur uniquement).
// TODO Django : ces données viendront de l'API (utilisateurs, notifications) et du profil du compte (thème).

const KEYS = {
  users: 'miamplan_users',
  notifications: 'miamplan_notifications',
  theme: 'miamplan_theme',
}

function read(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key))
    return value === null || value === undefined ? fallback : value
  } catch {
    return fallback
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* stockage indisponible */
  }
  // prévient les composants ouverts (même onglet)
  window.dispatchEvent(new Event('miamplan-store'))
}

// Abonnement aux changements (même onglet ou autre onglet). Retourne une fonction pour se désabonner.
export function subscribe(callback) {
  window.addEventListener('miamplan-store', callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener('miamplan-store', callback)
    window.removeEventListener('storage', callback)
  }
}

/* ---------- Mode jour / nuit (conservé dans toutes les pages) ---------- */
export const getTheme = () => (read(KEYS.theme, 'jour') === 'nuit' ? 'nuit' : 'jour')
export const setTheme = (theme) => write(KEYS.theme, theme === 'nuit' ? 'nuit' : 'jour')
export const isDark = () => getTheme() === 'nuit'

/* ---------- Utilisateurs inscrits ---------- */
// Comptes de démonstration (mot de passe : 123456)
const SEED_USERS = [
  { id: 1, name: 'Aya Benali', email: 'aya@example.com', password: '123456', role: 'Utilisateur', status: 'actif', joined: '2026-09-02', menus: 14 },
  { id: 2, name: 'Karim Haddad', email: 'karim@example.com', password: '123456', role: 'Utilisateur', status: 'actif', joined: '2026-09-15', menus: 8 },
  { id: 3, name: 'Sara Mansouri', email: 'sara@example.com', password: '123456', role: 'Utilisateur', status: 'suspendu', joined: '2026-10-01', menus: 3 },
  { id: 4, name: 'Yacine Brahimi', email: 'yacine@example.com', password: '123456', role: 'Administrateur', status: 'actif', joined: '2026-08-20', menus: 21 },
  { id: 5, name: 'Nadia Cherif', email: 'nadia@example.com', password: '123456', role: 'Utilisateur', status: 'actif', joined: '2026-11-05', menus: 5 },
]

export function getUsers() {
  const saved = read(KEYS.users, null)
  if (saved) return saved
  write(KEYS.users, SEED_USERS)
  return SEED_USERS
}

export const saveUsers = (users) => write(KEYS.users, users)

/* ---------- Notifications (administrateur) ---------- */
export const getNotifications = () => read(KEYS.notifications, [])

export function pushNotification(text, type = 'info') {
  const list = getNotifications()
  list.unshift({ id: Date.now() + Math.random(), text, type, date: new Date().toISOString(), read: false })
  write(KEYS.notifications, list.slice(0, 50))
}

export const markNotificationsRead = () =>
  write(KEYS.notifications, getNotifications().map((n) => ({ ...n, read: true })))

export const clearNotifications = () => write(KEYS.notifications, [])