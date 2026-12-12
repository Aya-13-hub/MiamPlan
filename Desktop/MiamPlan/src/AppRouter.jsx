
import { useState, useEffect } from 'react'
import logoWhite from './assets/logos/logo-white.png'

import Home from './pages/home.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Recipes from './pages/Recipes.jsx'
import RecipeDetails from './pages/RecipeDetails.jsx'
import AddRecipe from './pages/AddRecipe.jsx'
import AppAuth from './App.jsx'
import AdminDashboard from './AdminDashboard.jsx'
import Planning from './Planning/Planning.jsx'
import PreviewIngredients from './PreviewIngredients.jsx'
import ListeCourses from './ListeCourses/ListeCourses.jsx'
import PublicMenu from './pages/PublicMenu.jsx'
import ErrorBoundary from './components/common/ErrorBoundary.jsx'
import { logout } from './auth.js'
import { ToastProvider } from './components/common/ToastContext.jsx'

import {
  getDarkMode,
  getStoredRecipes,
  saveStoredRecipes,
  useAppStore,
  setActiveFamilyWorkspace,
} from './data/appStore.js'

// --------------------------------------------------
// GESTION DES ROUTES
// --------------------------------------------------

function parseRoute(pathOverride = null) {
  if (typeof window === 'undefined') {
    return { name: 'home' }
  }

  let rawPath = pathOverride

  if (!rawPath) {
    const hash = window.location.hash.replace('#', '').trim()
    rawPath = hash.startsWith('/') ? hash : window.location.pathname
  }

  const path = rawPath.replace(/\/+$/, '') || '/'
  const lower = path.toLowerCase()

  const publicMenuMatch = lower.match(/^\/menu\/partage\/([^/]+)$/)
  if (publicMenuMatch) return { name: 'public-menu', id: decodeURIComponent(publicMenuMatch[1]) }

  if (lower === '/404' || lower === '/403' || lower === '/500') return { name: lower.slice(1) }

  if (lower === '/admin' || lower === '/app/admin') {
    return { name: 'admin' }
  }

  if (
    lower === '/app/recipes/add' ||
    lower === '/recipes/add' ||
    lower === '/recettes/add'
  ) {
    return { name: 'recipe-add' }
  }

  if (lower.startsWith('/app/recipes/')) {
    const id = decodeURIComponent(path.slice('/app/recipes/'.length))
    return { name: 'recipe-details', id }
  }

  if (lower.startsWith('/recipes/')) {
    const id = decodeURIComponent(path.slice('/recipes/'.length))
    return { name: 'recipe-details', id }
  }

  if (
    lower === '/app/recipes' ||
    lower === '/recipes' ||
    lower === '/recettes'
  ) {
    return { name: 'recipes' }
  }

  if (lower === '/dashboard' || lower === '/app/dashboard') {
    return { name: 'dashboard', tab: 'dashboard' }
  }

  if (
    lower === '/profil' ||
    lower === '/profile' ||
    lower === '/app/profil' ||
    lower === '/app/profile'
  ) {
    return { name: 'dashboard', tab: 'profil' }
  }

  if (
    lower === '/login' ||
    lower === '/auth' ||
    lower === '/connexion'
  ) {
    return { name: 'login' }
  }

  if (
    lower === '/register' ||
    lower === '/signup' ||
    lower === '/inscription'
  ) {
    return { name: 'register' }
  }

  if (lower === '/reset-password') {
    return { name: 'reset-password' }
  }

  if (lower === '/planning' || lower === '/app/planning') {
    return { name: 'planning' }
  }

  if (lower === '/historique' || lower === '/history') return { name: 'history' }

  if (lower === '/ingredients' || lower === '/app/ingredients') {
    return { name: 'ingredients' }
  }

  if (
    lower === '/courses' ||
    lower === '/listecourses' ||
    lower === '/app/shopping' ||
    lower === '/app/courses' ||
    lower === '/shopping-list'
  ) {
    return { name: 'courses' }
  }

  if (path === '/') return { name: 'home' }
  return { name: '404' }
}

function guardRoute(candidate) {
  const publicRoutes = ['home', 'login', 'register', 'reset-password', 'public-menu', '404', '403', '500']
  if (publicRoutes.includes(candidate.name)) return candidate
  try {
    const session = JSON.parse(localStorage.getItem('miamplan_user') || 'null')
    if (!session) return { name: 'login' }
    if (session.expiresAt && Date.now() > session.expiresAt) {
      localStorage.removeItem('miamplan_user')
      sessionStorage.setItem('miamplan_expired_notice', 'Votre session a expiré')
      return { name: 'login' }
    }
    if (candidate.name === 'admin' && session.role !== 'admin') return { name: '403' }
  } catch { return { name: 'login' } }
  return candidate
}

// --------------------------------------------------
// NORMALISATION DES LIENS
// --------------------------------------------------

function resolvePath(to) {
  if (
    !to ||
    to === 'home' ||
    to === '/' ||
    to === '/home' ||
    to === '/accueil'
  ) {
    return '/'
  }

  const lower = String(to).toLowerCase()

  if (
    lower === 'admin' ||
    lower === '/admin' ||
    lower === '/app/admin'
  ) {
    return '/admin'
  }

  if (
    lower === 'dashboard' ||
    lower === '/dashboard' ||
    lower === '/app/dashboard'
  ) {
    return '/dashboard'
  }

  if (
    lower === 'profil' ||
    lower === '/profil' ||
    lower === 'profile' ||
    lower === '/profile' ||
    lower === '/app/profil' ||
    lower === '/app/profile'
  ) {
    return '/profil'
  }

  if (
    lower === 'recettes' ||
    lower === '/app/recipes' ||
    lower === '/recipes'
  ) {
    return '/app/recipes'
  }

  if (
    lower === 'recipe-add' ||
    lower === '/app/recipes/add' ||
    lower === '/recipes/add'
  ) {
    return '/app/recipes/add'
  }

  if (lower.startsWith('/app/recipes/')) {
    return to
  }

  if (lower.startsWith('/recipes/')) {
    return `/app${to}`
  }

  if (
    lower === 'login' ||
    lower === 'auth' ||
    lower === '/login' ||
    lower === '/auth'
  ) {
    return '/login'
  }

  if (
    lower === 'register' ||
    lower === 'signup' ||
    lower === '/register'
  ) {
    return '/register'
  }

  if (
    lower === 'reset-password' ||
    lower === '/reset-password'
  ) {
    return '/reset-password'
  }

  if (
    lower === 'planning' ||
    lower === '/planning' ||
    lower === '/app/planning'
  ) {
    return '/planning'
  }

  if (lower === 'history' || lower === 'historique' || lower === '/historique') return '/historique'

  if (
    lower === 'ingredients' ||
    lower === '/ingredients' ||
    lower === '/app/ingredients'
  ) {
    return '/ingredients'
  }

  if (
    lower === 'courses' ||
    lower === '/courses' ||
    lower === '/listecourses' ||
    lower === '/app/shopping'
  ) {
    return '/courses'
  }

  return to.startsWith('/') ? to : `/${to}`
}

// --------------------------------------------------
// COMPOSANT PRINCIPAL
// --------------------------------------------------

function AppRouterContent() {
  useAppStore()

  const dark = getDarkMode()

  // Initialisation des recettes depuis le stockage
  const [recipes, setRecipes] = useState(() => {
    const storedRecipes = getStoredRecipes()
    return Array.isArray(storedRecipes) ? storedRecipes : []
  })

  const [route, setRoute] = useState(() => guardRoute(parseRoute()))
  const [transitionLoading, setTransitionLoading] = useState(false)

  useEffect(() => {
    const guarded = guardRoute(route)
    if (guarded.name !== route.name) setRoute(guarded)
    if (guarded.name === 'login' && window.location.pathname !== '/login') window.history.replaceState({}, '', '/login')
    else if (guarded.name === '403' && window.location.pathname !== '/403') window.history.replaceState({}, '', '/403')
  }, [route.name])

  // ------------------------------------------------
  // ÉCOUTER LES CHANGEMENTS D'URL
  // ------------------------------------------------

  useEffect(() => {
    const handleUrlChange = () => {
      const nextRoute = guardRoute(parseRoute())
      if (nextRoute.name === 'login' && window.location.pathname !== '/login') window.history.replaceState({}, '', '/login')
      if (nextRoute.name === '403' && window.location.pathname !== '/403') window.history.replaceState({}, '', '/403')
      setRoute(nextRoute)
    }

    window.addEventListener('popstate', handleUrlChange)
    window.addEventListener('hashchange', handleUrlChange)

    return () => {
      window.removeEventListener('popstate', handleUrlChange)
      window.removeEventListener('hashchange', handleUrlChange)
    }
  }, [])

  // ------------------------------------------------
  // NAVIGATION
  // ------------------------------------------------

  const navigate = (to) => {
    const targetPath = resolvePath(to)

    if (
      window.location.pathname !== targetPath ||
      window.location.hash
    ) {
      window.history.pushState({}, '', targetPath)
    }

    let nextRoute = guardRoute(parseRoute(targetPath))
    if (nextRoute.name === 'login' && targetPath !== '/login') window.history.replaceState({}, '', '/login')
    if (nextRoute.name === '403' && targetPath !== '/403') window.history.replaceState({}, '', '/403')

    setRoute(nextRoute)

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  // ------------------------------------------------
  // DÉCONNEXION
  // ------------------------------------------------

  const handleLogout = () => {
    setTransitionLoading(true)
    window.setTimeout(() => {
      logout()
      setActiveFamilyWorkspace(null)
      setRecipes(getStoredRecipes())
      navigate('home')
      setTransitionLoading(false)
    }, 700)
  }

  // ------------------------------------------------
  // CONNEXION RÉUSSIE
  // ------------------------------------------------

  const handleAuthSuccess = () => {
    setActiveFamilyWorkspace(null)
    setRecipes(getStoredRecipes())
    navigate('dashboard')
  }

  // ------------------------------------------------
  // SAUVEGARDE DES RECETTES
  // ------------------------------------------------

  const updateRecipes = (updatedRecipes) => {
    const safeRecipes = Array.isArray(updatedRecipes)
      ? updatedRecipes
      : []

    setRecipes(safeRecipes)
    saveStoredRecipes(safeRecipes)
  }

  // ------------------------------------------------
  // AJOUTER OU MODIFIER UNE RECETTE
  // ------------------------------------------------

  const handleAddRecipe = (newRecipe) => {
    if (!newRecipe) return

    const updatedRecipes = [
      newRecipe,
      ...recipes.filter(
        (recipe) => String(recipe.id) !== String(newRecipe.id)
      ),
    ]

    updateRecipes(updatedRecipes)
    navigate('/app/recipes')
  }

  // ------------------------------------------------
  // FAVORIS
  // ------------------------------------------------

  const toggleFavorite = (recipeId) => {
    const updatedRecipes = recipes.map((recipe) =>
      String(recipe.id) === String(recipeId)
        ? {
            ...recipe,
            isFavorite: !recipe.isFavorite,
          }
        : recipe
    )

    updateRecipes(updatedRecipes)
  }

  // Écran de transition après déconnexion
  if (transitionLoading) {
    return (
      <div className="mp-route-loading" role="status" aria-live="polite">
        <img src={logoWhite} alt="MiamPlan" />
        <div className="mp-route-loading-spinner" />
        <h2>Déconnexion en cours…</h2>
        <p>Merci d’avoir utilisé MiamPlan</p>
      </div>
    )
  }

  if (route.name === 'public-menu') return <PublicMenu id={route.id} onNavigate={navigate} />
  if (['404','403','500'].includes(route.name)) {
    const messages = { '404': ['Page introuvable','La page demandée n’existe pas.'], '403': ['Accès refusé','Vous n’avez pas l’autorisation d’accéder à cette page.'], '500': ['Erreur serveur','Une erreur inattendue est survenue.'] }
    return <main style={{minHeight:'100vh',display:'grid',placeItems:'center',padding:24,textAlign:'center'}}><div><h1>{messages[route.name][0]}</h1><p>{messages[route.name][1]}</p><button onClick={() => navigate('/')}>Retour à l’accueil</button></div></main>
  }

  // ------------------------------------------------
  // PAGE ADMIN
  // ------------------------------------------------

  if (route.name === 'admin') {
    return (
      <AdminDashboard
        onLogout={handleLogout}
      />
    )
  }

  // ------------------------------------------------
  // PAGE RECETTES
  // ------------------------------------------------

  if (route.name === 'recipes') {
    return (
      <Recipes
        recipes={recipes}
        onToggleFavorite={toggleFavorite}
        onNavigate={navigate}
        onLogout={handleLogout}
      />
    )
  }

  // ------------------------------------------------
  // AJOUTER UNE RECETTE
  // ------------------------------------------------

  if (route.name === 'recipe-add') {
    return (
      <AddRecipe
        onAddRecipe={handleAddRecipe}
        onNavigate={navigate}
        onLogout={handleLogout}
      />
    )
  }

  // ------------------------------------------------
  // DÉTAILS D'UNE RECETTE
  // ------------------------------------------------

  if (route.name === 'recipe-details') {
    return (
      <RecipeDetails
        recipeId={route.id}
        recipes={recipes}
        onToggleFavorite={toggleFavorite}
        onNavigate={navigate}
        onLogout={handleLogout}
      />
    )
  }

  // ------------------------------------------------
  // TABLEAU DE BORD
  // ------------------------------------------------

  if (route.name === 'dashboard') {
    return (
      <Dashboard
        activeTab={route.tab || 'dashboard'}
        onNavigate={(tab) => navigate(tab)}
        onLogout={handleLogout}
        onOpenResetPassword={() => navigate('reset-password')}
      />
    )
  }

  // ------------------------------------------------
  // CONNEXION / INSCRIPTION / MOT DE PASSE OUBLIÉ
  // ------------------------------------------------

  if (
    route.name === 'login' ||
    route.name === 'register' ||
    route.name === 'reset-password'
  ) {
    return (
      <div className={`auth-route-wrapper${dark ? ' dark' : ''}`}>
        <AppAuth
          key={route.name}
          initialIsLogin={route.name !== 'register'}
          initialScreen={
            route.name === 'reset-password'
              ? 'reset'
              : 'auth'
          }
          onAuthSuccess={handleAuthSuccess}
          onAdminSuccess={() => navigate('admin')}
          onModeChange={(mode) => navigate(mode)}
        />
      </div>
    )
  }

  // ------------------------------------------------
  // PLANNING
  // ------------------------------------------------

  if (route.name === 'planning' || route.name === 'history') {
    return (
      <Planning
        onNavigate={navigate}
        onLogout={handleLogout}
        initialHistoryOpen={route.name === 'history'}
      />
    )
  }

  // ------------------------------------------------
  // INGRÉDIENTS
  // ------------------------------------------------

  if (route.name === 'ingredients') {
    return (
      <PreviewIngredients
        onNavigate={navigate}
        onLogout={handleLogout}
      />
    )
  }

  // ------------------------------------------------
  // LISTE DE COURSES
  // ------------------------------------------------

  if (route.name === 'courses') {
    return (
      <ListeCourses
        onNavigate={navigate}
        onLogout={handleLogout}
      />
    )
  }

  // ------------------------------------------------
  // PAGE D'ACCUEIL
  // ------------------------------------------------

  return <Home onNavigate={navigate} />
}

export default function AppRouter() { return <ErrorBoundary><ToastProvider><AppRouterContent /></ToastProvider></ErrorBoundary> }
