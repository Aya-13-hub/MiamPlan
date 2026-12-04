// Comptes et règles de connexion (démonstration).
// TODO Django : remplacer par POST /api/login/ — le serveur renverra le rôle (is_staff → admin) et le nom.
export const ADMIN_EMAIL = 'admin@miamplan.com'
export const ADMIN_PASSWORD = 'admin123'

// Page affichée après la connexion d'un utilisateur normal
export const USER_HOME = '/dashboard'

const STORAGE_KEY = 'miamplan_user'

// « noura.billali@mail.com » → « Noura Billali »
function nameFromEmail(email) {
  return email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

// Retourne { role: 'admin' | 'user' } si la connexion est acceptée, sinon { error: '...' }
export function checkCredentials(email, password) {
  const e = email.trim().toLowerCase()
  if (e === ADMIN_EMAIL) {
    return password === ADMIN_PASSWORD ? { role: 'admin' } : { error: 'Mot de passe incorrect.' }
  }
  // Utilisateur normal : on garde son nom pour l'afficher dans le dashboard
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ email: e, name: nameFromEmail(e) }))
  } catch {
    /* stockage indisponible : le dashboard affichera « Utilisateur » */
  }
  return { role: 'user' }
}

export function getCurrentUser() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (saved && saved.name) return saved
  } catch {
    /* ignore */
  }
  return { email: '', name: 'Utilisateur' }
}

export function logout() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
}

// Inscription (démonstration) : vérifie le formulaire puis garde le nom pour le dashboard
// TODO Django : remplacer par POST /api/register/
export function registerUser(name, email, password, confirm) {
  const n = name.trim()
  const e = email.trim().toLowerCase()
  if (!n || !e || !password || !confirm) return { error: 'Renseignez tous les champs.' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { error: "L'adresse e-mail n'est pas valide." }
  if (e === ADMIN_EMAIL) return { error: 'Cette adresse e-mail est déjà utilisée.' }
  if (password.length < 6) return { error: 'Le mot de passe doit contenir au moins 6 caractères.' }
  if (password !== confirm) return { error: 'Les mots de passe ne correspondent pas.' }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ email: e, name: n }))
  } catch {
    /* stockage indisponible */
  }
  return { ok: true }
}