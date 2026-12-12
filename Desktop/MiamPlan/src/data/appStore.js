import { useEffect, useState } from 'react'
import DEFAULT_RECIPE_CATALOG from './recipeCatalog.json'

const KEYS = {
  DARK: 'miamplan_dark_mode',
  USER: 'miamplan_user',
  USERS: 'miamplan_users_v1',
  PROFILES: 'miamplan_profiles_v1',
  FAMILY: 'miamplan_family_v1',
  RECIPES: 'miamplan_user_recipes_v1',
  RECIPE_FAVORITES: 'miamplan_recipe_favorites_v1',
  REVIEWS: 'miamplan_recipe_reviews_v1',
  INGREDIENTS: 'miamplan_ingredients_v1',
  SHOPPING: 'miamplan_shopping_v1',
  PLANNING_HISTORY: 'miamplan_planning_history_v1',
  CURRENT_PLANNING: 'miamplan_current_planning_v1',
  NOTIFICATIONS: 'miamplan_notifications_v1',
  ADMIN_NOTIFICATIONS: 'miamplan_admin_notifications_v1',
}

const listeners = new Set()
let pendingPlanRecipes = []
let loginLoadingPending = false

function notifyStore() {
  listeners.forEach((fn) => fn())
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* ignore quota errors */
  }
}

const ACTIVE_FAMILY_WORKSPACE = 'miamplan_active_family_workspace_v1'

export function getActiveFamilyWorkspace() {
  const id = readJSON(ACTIVE_FAMILY_WORKSPACE, null)
  if (!id) return null
  return getFamilyMembers().find((member) => String(member.id) === String(id)) || null
}

export function setActiveFamilyWorkspace(memberId) {
  if (memberId == null) localStorage.removeItem(ACTIVE_FAMILY_WORKSPACE)
  else writeJSON(ACTIVE_FAMILY_WORKSPACE, String(memberId))
  notifyStore()
}

function scopedKey(key) {
  const member = getActiveFamilyWorkspace()
  return member ? `${key}__family_${member.id}` : key
}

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

/* ---------- Dark Mode ---------- */
export function getDarkMode() {
  try {
    return localStorage.getItem(KEYS.DARK) === 'true'
  } catch {
    return false
  }
}

export function applyDarkClass(isDark) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('mp-dark', Boolean(isDark))
    document.body.classList.toggle('mp-dark', Boolean(isDark))
  }
}

export function setDarkMode(next) {
  const val = Boolean(next)
  try {
    localStorage.setItem(KEYS.DARK, String(val))
  } catch {
    /* ignore */
  }
  applyDarkClass(val)
  notifyStore()
}

export function toggleDarkMode() {
  setDarkMode(!getDarkMode())
}

// Apply immediately on module load
applyDarkClass(getDarkMode())

/* ---------- Login Loading Flag ---------- */
export function setLoginLoadingPending(val) {
  loginLoadingPending = Boolean(val)
}

export function consumeLoginLoadingPending() {
  const current = loginLoadingPending
  loginLoadingPending = false
  return current
}

/* ---------- Pending Plan Recipe (from Recipes -> Planning Manuel) ---------- */
export function setPendingPlanRecipe(recipe) {
  if (!recipe) return
  const key = String(recipe.id ?? recipe.title ?? '')
  if (pendingPlanRecipes.some((item) => String(item.id ?? item.title ?? '') === key)) return
  pendingPlanRecipes = [...pendingPlanRecipes, recipe]
  notifyStore()
}

export function getPendingPlanRecipes() {
  return [...pendingPlanRecipes]
}

export function consumePendingPlanRecipes() {
  const recipes = [...pendingPlanRecipes]
  pendingPlanRecipes = []
  notifyStore()
  return recipes
}

// Legacy single-recipe consumer kept for older integrations.
export function consumePendingPlanRecipe() {
  return consumePendingPlanRecipes()[0] || null
}

/* ---------- Users & Profiles ---------- */
const DEFAULT_USERS = [
  { id: 1, name: 'Noura Billali', email: 'nourabillali05@gmail.com', role: 'Utilisateur', status: 'actif', joined: '2026-07-10', menus: 12 },
  { id: 2, name: 'Aya Benali', email: 'aya@example.com', role: 'Utilisateur', status: 'actif', joined: '2026-09-02', menus: 14 },
  { id: 3, name: 'Karim Haddad', email: 'karim@example.com', role: 'Utilisateur', status: 'actif', joined: '2026-09-15', menus: 8 },
  { id: 4, name: 'Sara Mansouri', email: 'sara@example.com', role: 'Utilisateur', status: 'suspendu', joined: '2026-10-01', menus: 3 },
  { id: 5, name: 'Yacine Brahimi', email: 'yacine@example.com', role: 'Administrateur', status: 'actif', joined: '2026-08-20', menus: 21 },
  { id: 6, name: 'Nadia Cherif', email: 'nadia@example.com', role: 'Utilisateur', status: 'actif', joined: '2026-11-05', menus: 5 },
]

export function getRegisteredUsers() {
  const list = readJSON(KEYS.USERS, null)
  if (Array.isArray(list) && list.length > 0) return list
  writeJSON(KEYS.USERS, DEFAULT_USERS)
  return DEFAULT_USERS
}

export function saveRegisteredUsers(users) {
  writeJSON(KEYS.USERS, users)
  notifyStore()
}

export function upsertRegisteredUser({ name, email, role = 'Utilisateur' }) {
  const cleanEmail = String(email || '').trim().toLowerCase()
  const cleanName = String(name || '').trim() || 'Utilisateur'
  if (!cleanEmail) return null

  const users = getRegisteredUsers()
  const existing = users.find((u) => u.email.toLowerCase() === cleanEmail)
  if (existing) return existing

  const newUser = {
    id: Date.now(),
    name: cleanName,
    email: cleanEmail,
    role,
    status: 'actif',
    joined: new Date().toISOString().slice(0, 10),
    menus: 0,
  }
  const updated = [newUser, ...users]
  writeJSON(KEYS.USERS, updated)
  addAdminNotification({
    title: 'Nouvel utilisateur inscrit',
    detail: `${cleanName} (${cleanEmail}) vient de rejoindre MiamPlan.`,
  })
  notifyStore()
  return newUser
}

export const DEFAULT_REGIME_OPTIONS = ['Végétarien', 'Vegan', 'Sans gluten', 'Sans lactose', 'Low-carb']
export const DEFAULT_ALLERGY_OPTIONS = ['Arachides', 'Glutten', 'Lait', 'Poisson', 'Oeuf']

function getProfilesMap() {
  return readJSON(KEYS.PROFILES, {})
}

export function getUserProfile(email, fallbackName = 'Utilisateur') {
  const key = (email || 'default').toLowerCase()
  const map = getProfilesMap()
  const existing = map[key]
  if (existing) return existing
  return {
    name: fallbackName,
    email: email || 'utilisateur@miamplan.com',
    sex: 'Femme',
    avatar: null,
    memberSince: 'juillet 2026',
    regimes: ['Végétarien', 'Sans gluten'],
    allergies: ['Glutten'],
    regimeOptions: [...DEFAULT_REGIME_OPTIONS],
    allergyOptions: [...DEFAULT_ALLERGY_OPTIONS],
  }
}

export function updateUserProfile(emailKey, updates) {
  const currentSession = readJSON(KEYS.USER, { name: 'Utilisateur', email: emailKey || '' })
  const oldKey = (emailKey || currentSession.email || 'default').toLowerCase()
  const nextEmail = (updates.email ?? currentSession.email ?? oldKey).trim().toLowerCase()
  const nextName = (updates.name ?? currentSession.name ?? 'Utilisateur').trim() || 'Utilisateur'

  const map = getProfilesMap()
  const prevProfile = getUserProfile(oldKey, nextName)
  const merged = {
    ...prevProfile,
    ...updates,
    name: nextName,
    email: nextEmail || prevProfile.email,
  }

  if (nextEmail && nextEmail !== oldKey) {
    delete map[oldKey]
  }
  map[(nextEmail || oldKey).toLowerCase()] = merged
  writeJSON(KEYS.PROFILES, map)

  writeJSON(KEYS.USER, {
    ...currentSession,
    name: nextName,
    email: nextEmail || currentSession.email,
    avatar: merged.avatar || null,
    role: currentSession.role || 'user',
  })

  // Synchroniser dans la liste des utilisateurs et dans l'espace familial
  const users = getRegisteredUsers().map((u) =>
    u.email.toLowerCase() === oldKey
      ? { ...u, name: nextName, email: nextEmail || u.email }
      : u
  )
  writeJSON(KEYS.USERS, users)

  const family = getFamilyMembers().map((m) =>
    m.email.toLowerCase() === oldKey
      ? { ...m, name: nextName, email: nextEmail || m.email, avatar: merged.avatar || m.avatar }
      : m
  )
  writeJSON(KEYS.FAMILY, family)

  notifyStore()
  return merged
}

/* ---------- Family Space ---------- */
const DEFAULT_FAMILY_MEMBERS = [
  {
    id: 'fam-1',
    name: 'Noura Billali',
    email: 'nourabillali05@gmail.com',
    relation: 'Compte principal',
    avatar: null,
    planning: [
      { day: 'Lundi', dejeuner: 'Salade Méditerranéenne', dinner: 'Pasta primavera crémeuse' },
      { day: 'Mardi', dejeuner: 'Bowl Buddha au quinoa', dinner: 'Paella aux fruits de mer' },
      { day: 'Mercredi', dejeuner: 'Velouté de légumes du jardin', dinner: 'Couscous royal aux légumes' },
    ],
    shoppingList: ['Quinoa (300 g)', 'Tomates cerises (500 g)', 'Avocats (3 pièces)'],
    recipes: ['Bowl Buddha au quinoa', 'Salade Méditerranéenne', 'Tiramisu traditionnel au café'],
  },
  {
    id: 'fam-2',
    name: 'Karim Billali',
    email: 'karim.billali@miamplan.com',
    relation: 'Conjoint',
    avatar: null,
    planning: [
      { day: 'Lundi', dejeuner: 'Poulet au curry & riz basmati', dinner: 'Soupe minestrone aux petits légumes' },
      { day: 'Mardi', dejeuner: 'Lasagnes à la bolognaise', dinner: 'Salade César légère au parmesan' },
      { day: 'Mercredi', dejeuner: 'Tacos grillés au poulet mariné', dinner: 'Mousse au chocolat noir intense' },
    ],
    shoppingList: ['Blancs de poulet (500 g)', 'Riz basmati (1 kg)', 'Lait de coco (400 ml)'],
    recipes: ['Poulet au curry & riz basmati', 'Lasagnes à la bolognaise', 'Pizza pepperoni croustillante au four'],
  },
  {
    id: 'fam-3',
    name: 'Lina Billali',
    email: 'lina.billali@miamplan.com',
    relation: 'Membre famille',
    avatar: null,
    planning: [
      { day: 'Lundi', dejeuner: 'Pancakes moelleux aux myrtilles', dinner: 'Ramen miso & œuf mollet' },
      { day: 'Mardi', dejeuner: 'Pâtes complètes pesto basilic & pignons', dinner: 'Salade de fruits frais à la menthe' },
      { day: 'Mercredi', dejeuner: 'Dumplings japonais', dinner: 'Gratin de courgettes au parmesan' },
    ],
    shoppingList: ['Myrtilles (250 g)', 'Nouilles ramen (400 g)', 'Pâte miso blanc (1 pot)'],
    recipes: ['Ramen miso & œuf mollet', 'Dumplings japonais', 'Salade de fruits frais à la menthe'],
  },
]

export function getFamilyMembers() {
  const saved = readJSON(KEYS.FAMILY, null)
  if (Array.isArray(saved) && saved.length > 0) return saved
  writeJSON(KEYS.FAMILY, DEFAULT_FAMILY_MEMBERS)
  return DEFAULT_FAMILY_MEMBERS
}

export function addFamilyMember({ name, email, relation }) {
  const cleanName = String(name || '').trim()
  const cleanEmail = String(email || '').trim().toLowerCase()
  if (!cleanName || !cleanEmail) return null
  const current = getFamilyMembers()
  if (current.some((m) => m.email.toLowerCase() === cleanEmail)) return null
  const member = {
    id: `fam-${Date.now()}`,
    name: cleanName,
    email: cleanEmail,
    relation: relation?.trim() || 'Membre famille',
    avatar: null,
    planning: [
      { day: 'Lundi', dejeuner: 'Bowl Buddha au quinoa', dinner: 'Velouté de légumes du jardin' },
      { day: 'Mardi', dejeuner: 'Pasta primavera crémeuse', dinner: 'Salade de fruits frais à la menthe' },
    ],
    shoppingList: ['Légumes de saison', 'Huile d’olive'],
    recipes: ['Bowl Buddha au quinoa', 'Pasta primavera crémeuse'],
  }
  const updated = [...current, member]
  writeJSON(KEYS.FAMILY, updated)
  upsertRegisteredUser({ name: cleanName, email: cleanEmail, role: 'Utilisateur' })
  notifyStore()
  return member
}

export function removeFamilyMember(id) {
  const updated = getFamilyMembers().filter((m) => m.id !== id)
  writeJSON(KEYS.FAMILY, updated)
  notifyStore()
}

/* ---------- Recipes & Reviews ---------- */
const DEFAULT_REVIEWS = {
  '1': [
    {
      id: 'rev-init-1',
      authorName: 'Karim Billali',
      authorEmail: 'karim.billali@miamplan.com',
      authorAvatar: null,
      rating: 5,
      comment: 'Super équilibré et la sauce tahini citronnée est délicieuse !',
      createdAt: '2026-11-18',
    },
  ],
  '2': [
    {
      id: 'rev-init-2',
      authorName: 'Lina Billali',
      authorEmail: 'lina.billali@miamplan.com',
      authorAvatar: null,
      rating: 5,
      comment: 'Très fraîche, parfaite pour le déjeuner.',
      createdAt: '2026-11-20',
    },
  ],
}

// Migration du catalogue : les anciennes recettes de démonstration ne sont
// plus chargées automatiquement. Cette migration est exécutée une seule fois.
const RECIPE_CATALOG_VERSION_KEY = 'miamplan_recipe_catalog_version'
const RECIPE_CATALOG_VERSION = '4'
const BUILT_IN_RECIPES = Array.isArray(DEFAULT_RECIPE_CATALOG.recipes)
  ? DEFAULT_RECIPE_CATALOG.recipes
  : []
const BUILT_IN_RECIPE_IDS = new Set(BUILT_IN_RECIPES.map((recipe) => String(recipe.id)))

function migrateOldRecipeCatalog() {
  try {
    if (localStorage.getItem(RECIPE_CATALOG_VERSION_KEY) === RECIPE_CATALOG_VERSION) {
      return
    }

    // Garder les recettes créées par l'utilisateur et écarter l'ancien catalogue de démonstration.
    const keysToMigrate = []
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (key === KEYS.RECIPES || (key && key.startsWith(`${KEYS.RECIPES}__family_`))) {
        keysToMigrate.push(key)
      }
    }

    keysToMigrate.forEach((key) => {
      const existing = readJSON(key, [])
      const customRecipes = Array.isArray(existing)
        ? existing.filter((recipe) =>
            recipe &&
            (recipe.userCreated === true || String(recipe.slug || '').startsWith('recipe-'))
          )
        : []
      writeJSON(key, customRecipes)
    })

    localStorage.setItem(RECIPE_CATALOG_VERSION_KEY, RECIPE_CATALOG_VERSION)
  } catch (error) {
    console.warn('Migration du catalogue de recettes impossible :', error)
  }
}

export function getStoredRecipes() {
  migrateOldRecipeCatalog()
  const storedRecipes = readJSON(scopedKey(KEYS.RECIPES), [])
  const favoriteIds = new Set(readJSON(scopedKey(KEYS.RECIPE_FAVORITES), []))
  const builtInRecipes = BUILT_IN_RECIPES.map((recipe) => ({
    ...recipe,
    isFavorite: favoriteIds.has(String(recipe.id)),
  }))
  const customRecipes = Array.isArray(storedRecipes) ? storedRecipes : []
  return [...builtInRecipes, ...customRecipes]
}

export function saveStoredRecipes(list) {
  const safeList = Array.isArray(list) ? list : []
  const customRecipes = safeList.filter((recipe) => !BUILT_IN_RECIPE_IDS.has(String(recipe.id)))
  const favoriteIds = safeList
    .filter((recipe) => BUILT_IN_RECIPE_IDS.has(String(recipe.id)) && recipe.isFavorite)
    .map((recipe) => String(recipe.id))

  // Le catalogue de 1 000 recettes reste dans le bundle : seul le contenu utilisateur
  // et les favoris sont enregistrés dans localStorage.
  writeJSON(scopedKey(KEYS.RECIPES), customRecipes)
  writeJSON(scopedKey(KEYS.RECIPE_FAVORITES), favoriteIds)
  notifyStore()
}

export function useAppStore() {
  const [, setRevision] = useState(0)
  useEffect(() => {
    const refresh = () => setRevision((current) => current + 1)
    listeners.add(refresh)
    if (typeof window !== 'undefined') window.addEventListener('storage', refresh)
    return () => {
      listeners.delete(refresh)
      if (typeof window !== 'undefined') window.removeEventListener('storage', refresh)
    }
  }, [])
}

export function getNotifications() {
  const regular = readJSON(scopedKey(KEYS.NOTIFICATIONS), [])
  const admin = readJSON(scopedKey(KEYS.ADMIN_NOTIFICATIONS), [])
  return [...(Array.isArray(regular) ? regular : []), ...(Array.isArray(admin) ? admin : [])]
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
}

function addStoredNotification(key, notification) {
  const list = readJSON(scopedKey(key), [])
  const item = { id: Date.now(), date: new Date().toISOString(), read: false, ...(notification || {}) }
  writeJSON(scopedKey(key), [item, ...(Array.isArray(list) ? list : [])].slice(0, 100))
  notifyStore()
  return item
}
export function addNotification(notification) {
  return addStoredNotification(KEYS.NOTIFICATIONS, notification)
}
export function addAdminNotification(notification) {
  return addStoredNotification(KEYS.ADMIN_NOTIFICATIONS, notification)
}
export function markAllNotificationsRead() {
  ;[KEYS.NOTIFICATIONS, KEYS.ADMIN_NOTIFICATIONS].forEach((key) => {
    const list = readJSON(scopedKey(key), [])
    writeJSON(scopedKey(key), (Array.isArray(list) ? list : []).map((item) => ({ ...item, read: true })))
  })
  notifyStore()
}

export function getShoppingList() {
  const list = readJSON(scopedKey(KEYS.SHOPPING), [])
  return Array.isArray(list) ? list : []
}
export function saveShoppingList(list) {
  writeJSON(scopedKey(KEYS.SHOPPING), Array.isArray(list) ? list : [])
  notifyStore()
}
export function addItemToShoppingList(item) {
  if (!item || !String(item.name || '').trim()) return
  const list = getShoppingList()
  const name = String(item.name).trim()
  const index = list.findIndex((entry) => String(entry.name || '').toLowerCase() === name.toLowerCase())
  if (index >= 0) {
    const updated = [...list]
    updated[index] = { ...updated[index], quantity: item.quantity || updated[index].quantity, category: item.category || updated[index].category }
    saveShoppingList(updated)
    return updated[index]
  }
  const created = { id: Date.now(), quantity: '1 unité', checked: false, category: inferShoppingCategory(name), ...item, name }
  saveShoppingList([...list, created])
  return created
}
export function removeItemFromShoppingListByNameOrId(value) {
  const target = String(value)
  saveShoppingList(getShoppingList().filter((item) =>
    String(item.id) !== target && String(item.name || '').toLowerCase() !== target.toLowerCase()
  ))
}
export function inferShoppingCategory(value) {
  const name = String(value || '').toLowerCase()
  if (/tomate|carotte|oignon|ail|courgette|poivron|salade|pomme de terre|légume/.test(name)) return 'Légumes'
  if (/pomme|banane|orange|citron|fraise|fruit/.test(name)) return 'Fruits'
  if (/riz|pâte|farine|pain|semoule|avoine|céréale/.test(name)) return 'Céréales'
  if (/pois chiche|lentille|haricot|fève/.test(name)) return 'Légumineuses'
  if (/poisson|saumon|thon|crevette|sardine/.test(name)) return 'Poisson'
  if (/fromage|parmesan|mozzarella|feta/.test(name)) return 'Fromage'
  if (/lait|yaourt|beurre|crème/.test(name)) return 'Produits laitiers'
  return 'Épicerie'
}

export function getIngredientsList() {
  const list = readJSON(scopedKey(KEYS.INGREDIENTS), [])
  return Array.isArray(list) ? list : []
}
export function saveIngredientsList(list) {
  writeJSON(scopedKey(KEYS.INGREDIENTS), Array.isArray(list) ? list : [])
  notifyStore()
}

export function getCurrentPlanning() {
  const value = readJSON(scopedKey(KEYS.CURRENT_PLANNING), null)
  return value && typeof value === 'object' ? value : null
}
export function saveCurrentPlanning(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return
  writeJSON(scopedKey(KEYS.CURRENT_PLANNING), { ...snapshot, updatedAt: new Date().toISOString() })
  notifyStore()
}

export function getPlanningHistory() {
  const list = readJSON(scopedKey(KEYS.PLANNING_HISTORY), [])
  return Array.isArray(list) ? list : []
}
export function savePlanningToHistory(entry) {
  if (!entry) return
  const saved = { ...entry, id: entry.id || Date.now(), savedAt: new Date().toISOString() }
  writeJSON(scopedKey(KEYS.PLANNING_HISTORY), [saved, ...getPlanningHistory()].slice(0, 100))
  notifyStore()
  return saved
}
export function deletePlanningHistoryEntry(id) {
  writeJSON(scopedKey(KEYS.PLANNING_HISTORY), getPlanningHistory().filter((entry) => String(entry.id) !== String(id)))
  notifyStore()
}

export function getRecipeReviews(recipeId) {
  const all = readJSON(scopedKey(KEYS.REVIEWS), {})
  const reviews = all && typeof all === 'object' ? all[String(recipeId)] : []
  return Array.isArray(reviews) ? reviews : []
}
export function addRecipeReview(recipeId, review) {
  if (!review) return
  const all = readJSON(scopedKey(KEYS.REVIEWS), {})
  const safeAll = all && typeof all === 'object' ? all : {}
  const current = Array.isArray(safeAll[String(recipeId)]) ? safeAll[String(recipeId)] : []
  const created = { ...review, id: Date.now(), date: new Date().toISOString() }
  writeJSON(scopedKey(KEYS.REVIEWS), { ...safeAll, [String(recipeId)]: [created, ...current] })
  notifyStore()
  return created
}
export function deleteRecipeReview(recipeId, reviewId) {
  const all = readJSON(scopedKey(KEYS.REVIEWS), {})
  const safeAll = all && typeof all === 'object' ? all : {}
  const current = Array.isArray(safeAll[String(recipeId)]) ? safeAll[String(recipeId)] : []
  writeJSON(scopedKey(KEYS.REVIEWS), {
    ...safeAll,
    [String(recipeId)]: current.filter((review) => String(review.id) !== String(reviewId)),
  })
  notifyStore()
}
export function getEffectiveRecipeRating(recipe) {
  if (!recipe) return '—'
  const ratings = getRecipeReviews(recipe.id)
    .map((review) => Number(review.rating))
    .filter((rating) => Number.isFinite(rating) && rating > 0)
  if (ratings.length) return Number((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1))
  return recipe.rating == null || recipe.rating === '' ? '—' : recipe.rating
}

