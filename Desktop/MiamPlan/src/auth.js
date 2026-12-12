// Comptes et règles de connexion (démonstration).
// TODO Django : remplacer par POST /api/login/ et /api/register/ — le serveur renverra le rôle (is_staff → admin) et le profil.
import { getUsers, saveUsers, pushNotification } from './store'

// ➜ Pour ajouter ou changer un compte administrateur, modifiez cette liste.
export const ADMIN_ACCOUNTS = [
  { email: 'admin@miamplan.com', password: 'admin123', name: 'Administrateur' },
]

// Page affichée après la connexion d'un utilisateur normal (utilisée si le routeur ne gère pas la navigation)
export const USER_HOME = '/dashboard'

const SESSION_KEY = 'miamplan_user'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const findAdmin = (email) => ADMIN_ACCOUNTS.find((a) => a.email.toLowerCase() === email)

function saveSession(session) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, expiresAt: Date.now() + 30 * 60 * 1000 }))
  } catch {
    /* stockage indisponible */
  }
}

// Retourne { role: 'admin' | 'user' } si la connexion est acceptée, sinon { error: '...' }
export function checkCredentials(email, password) {
  const e = email.trim().toLowerCase()

  const admin = findAdmin(e)
  if (admin) {
    if (password !== admin.password) return { error: 'Mot de passe incorrect.' }
    saveSession({ email: e, name: admin.name, role: 'admin' })
    return { role: 'admin' }
  }

  const user = getUsers().find((u) => u.email.toLowerCase() === e)
  if (!user) return { error: 'Aucun compte avec cette adresse e-mail. Inscrivez-vous.' }
  if (user.status === 'suspendu') return { error: "Votre compte est suspendu. Contactez l'administrateur." }
  if (password !== user.password) return { error: 'Mot de passe incorrect.' }

  // le rôle défini par l'administrateur décide du dashboard
  const role = user.role === 'Administrateur' ? 'admin' : 'user'
  saveSession({ email: e, name: user.name, role, photo: user.photo || null })
  return { role }
}

// Inscription : crée le compte, l'ajoute à la liste des utilisateurs et prévient l'administrateur
export function registerUser(name, email, password, confirm) {
  const n = name.trim()
  const e = email.trim().toLowerCase()
  if (!n || !e || !password || !confirm) return { error: 'Renseignez tous les champs.' }
  if (!EMAIL_PATTERN.test(e)) return { error: "L'adresse e-mail n'est pas valide." }
  if (password.length < 6) return { error: 'Le mot de passe doit contenir au moins 6 caractères.' }
  if (password !== confirm) return { error: 'Les mots de passe ne correspondent pas.' }

  const users = getUsers()
  if (findAdmin(e) || users.some((u) => u.email.toLowerCase() === e)) {
    return { error: 'Cette adresse e-mail est déjà utilisée.' }
  }

  const user = {
    id: Date.now(),
    name: n,
    email: e,
    password,
    role: 'Utilisateur',
    status: 'actif',
    joined: new Date().toISOString().slice(0, 10),
    menus: 0,
  }
  saveUsers([...users, user])
  pushNotification(`Nouvel utilisateur inscrit : ${n} (${e})`, 'user')
  saveSession({ email: e, name: n, role: 'user', photo: null })
  return { ok: true }
}

// Avatar rond avec les initiales (image SVG utilisable dans <img src={...} />)
export function initialsAvatar(initials, background = '#0B5B2A', color = '#FFFFFF') {
  const text = String(initials || '?').slice(0, 2).toUpperCase()
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
    '<circle cx="50" cy="50" r="48" fill="' + background + '" stroke="#FFFFFF" stroke-width="4"/>' +
    '<text x="50" y="50" text-anchor="middle" dominant-baseline="central" ' +
    'font-family="Arial, Helvetica, sans-serif" font-size="38" font-weight="700" fill="' + color + '">' +
    text + '</text></svg>'
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

function initialsOf(name) {
  const parts = name.split(' ').filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return parts.map((p) => p[0]).join('').slice(0, 2).toUpperCase()
}

// Utilisateur connecté ou inscrit : { name, firstName, initials, email, role, photo, avatar }
export function getCurrentUser() {
  let saved = null
  try {
    saved = JSON.parse(localStorage.getItem(SESSION_KEY))
  } catch {
    /* ignore */
  }
  const name = saved && saved.name ? saved.name : 'Utilisateur'
  const initials = initialsOf(name)
  const photo = saved && saved.photo ? saved.photo : null
  return {
    name,
    firstName: name.split(' ')[0],
    initials,
    email: saved && saved.email ? saved.email : '',
    role: saved && saved.role ? saved.role : 'user',
    photo,
    avatar: photo || initialsAvatar(initials),
  }
}

// Modifier son nom et sa photo (profil utilisateur)
export function updateProfile({ name, photo }) {
  const current = getCurrentUser()
  const next = {
    email: current.email,
    role: current.role,
    name: name && name.trim() ? name.trim() : current.name,
    photo: photo === undefined ? current.photo : photo,
  }
  saveSession(next)
  const users = getUsers()
  if (users.some((u) => u.email === current.email)) {
    saveUsers(users.map((u) => (u.email === current.email ? { ...u, name: next.name, photo: next.photo } : u)))
  }
  return getCurrentUser()
}

export function logout() {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }
}