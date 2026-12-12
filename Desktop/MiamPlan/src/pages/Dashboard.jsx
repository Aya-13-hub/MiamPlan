import { useState, useMemo, useEffect } from 'react'
import heroBanner from '../assets/dashboard/hero-banner.png'
import iconCart from '../assets/dashboard/icon-cart.png'
import Sidebar from '../components/dashboard/Sidebar'
import Header from '../components/dashboard/Header'
import RecipeModal from '../components/dashboard/RecipeModal'
import { RECIPE_PLACEHOLDER_IMAGE } from '../data/recipeImage'
import ProfileView from './ProfileView'
import { useToast } from '../components/common/ToastContext'
import { getCurrentUser, logout } from '../auth'
import {
  consumeLoginLoadingPending,
  getDarkMode,
  getNotifications,
  getShoppingList,
  getIngredientsList,
  getActiveFamilyWorkspace,
  setActiveFamilyWorkspace,
  getStoredRecipes,
  getUserProfile,
  getPlanningHistory,
  getCurrentPlanning,
  saveShoppingList,
  setPendingPlanRecipe,
  useAppStore,
} from '../data/appStore'

import {
  BasketIcon,
  CalendarCheckIcon,
  CalendarIcon,
  CartOutlineIcon,
  ChefHatIcon,
  ClockIcon,
  FlameIcon,
  MoonIcon,
  RecipeBookIcon,
  UtensilsIcon,
} from '../components/dashboard/DashboardIcons'
import {
  DASHBOARD_STATS,
  RECOMMENDED_RECIPES,
  STOCK_INGREDIENTS,
  UI_LABELS,
  WEEKLY_PLAN,
} from '../data/dashboardData'
import './Dashboard.css'

const STAT_ICONS = {
  'saved-recipes': RecipeBookIcon,
  'planned-meals': CalendarCheckIcon,
  'shopping-lists': CartOutlineIcon,
  calories: FlameIcon,
}

export default function Dashboard({
  activeTab: externalActiveTab,
  onNavigate: externalOnNavigate,
  onOpenResetPassword,
  onLogout,
}) {
  useAppStore()
  const [internalTab, setInternalTab] = useState(
    externalActiveTab || 'dashboard'
  )
  const activeTab =
    externalActiveTab !== undefined ? externalActiveTab : internalTab

  const onNavigate = (tab) => {
    setInternalTab(tab)
    if (externalOnNavigate) {
      externalOnNavigate(tab)
    }
  }

  const familyWorkspace = getActiveFamilyWorkspace()

  const [isInitialLoading, setIsInitialLoading] = useState(() => {
    const pending = consumeLoginLoadingPending()
    return pending || (externalActiveTab || 'dashboard') === 'dashboard'
  })

  useEffect(() => {
    if (!isInitialLoading) return undefined
    const timer = window.setTimeout(() => setIsInitialLoading(false), 550)
    return () => window.clearTimeout(timer)
  }, [isInitialLoading])

  useEffect(() => {
    setWeeklyPlan(familyWorkspace?.planning?.length
      ? familyWorkspace.planning.map((row) => ({ day: row.day, lunch: row.dejeuner, dinner: row.dinner }))
      : WEEKLY_PLAN)
    setStockItems(getIngredientsList())
  }, [familyWorkspace?.id])

  const dark = getDarkMode()
  const currentUser = getCurrentUser()
  // L'identité affichée reste toujours celle du compte connecté,
  // même lorsque l'utilisateur consulte l'espace familial d'un autre membre.
  // Les données du dashboard peuvent appartenir à familyWorkspace,
  // mais le prénom de bienvenue ne change jamais.
  const welcomeFirstName = (currentUser.name || 'Utilisateur')
    .split(' ')
    .filter(Boolean)[0] || 'Utilisateur'
  const userWithRole = {
    ...currentUser,
    role: currentUser.role === 'admin' ? 'Administrateur' : 'Utilisateur',
  }
  const notifications = getNotifications()
  const shoppingItems = getShoppingList()
  const allCatalogRecipes = getStoredRecipes()

  const [searchQuery, setSearchQuery] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [selectedRecipe, setSelectedRecipe] = useState(null)
  const [stockItems, setStockItems] = useState(() => getIngredientsList())
  const [weeklyPlan, setWeeklyPlan] = useState(() => familyWorkspace?.planning?.length
    ? familyWorkspace.planning.map((row) => ({ day: row.day, lunch: row.dejeuner, dinner: row.dinner }))
    : WEEKLY_PLAN)
  const { showToast } = useToast()
  const [logoutModalOpen, setLogoutModalOpen] = useState(false)
  const [newPlanForm, setNewPlanForm] = useState({
    day: 'Dimanche',
    slot: 'lunch',
    meal: '',
  })

  const labels = UI_LABELS.fr

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const filteredRecipes = useMemo(() => {
    const allowedCategories = ['Entrée', 'Plat', 'Dessert', 'Végétarien']
    return allCatalogRecipes
      .filter((r) => {
        const title = String(r.title || r.name || '')
        const category = String(r.category || '')
        const tags = Array.isArray(r.tags) ? r.tags : []
        const matchesCategory = allowedCategories.includes(category)
        const matchesSearch = !normalizedQuery ||
          title.toLowerCase().includes(normalizedQuery) ||
          category.toLowerCase().includes(normalizedQuery) ||
          tags.some((tag) => String(tag).toLowerCase().includes(normalizedQuery))
        return matchesCategory && matchesSearch
      })
      .slice(0, 8)
      .map((r) => ({
        ...r,
        title: r.title || r.name || 'Recette',
        origin: { fr: r.category || 'Plat', en: r.category || 'Plat' },
        duration: `${(Number(r.prepTime) || 0) + (Number(r.cookTime) || 0)} min`,
        tag: { fr: r.category, en: r.category },
      }))
  }, [normalizedQuery, allCatalogRecipes])

  const priorityItems = shoppingItems.slice(0, 4)

  const todayName = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'][new Date().getDay()]
  const latestPlanning = getCurrentPlanning() || getPlanningHistory()[0] || null
  const catalogById = new Map(allCatalogRecipes.map((recipe) => [String(recipe.id), recipe]))
  const plannedToday = (() => {
    if (!latestPlanning) return []
    const dayMeals = latestPlanning.manualMeals?.[todayName] || latestPlanning.meals?.[todayName] || {}
    const lunchItems = Array.isArray(dayMeals.dejeuner) ? dayMeals.dejeuner : []
    const dinnerItems = Array.isArray(dayMeals.dinner) ? dayMeals.dinner : []
    const toCard = (item, slotType) => {
      const source = catalogById.get(String(item.recipeId || item.id)) ||
        allCatalogRecipes.find((recipe) => String(recipe.title || recipe.name).toLowerCase() === String(item.title || item.name || '').toLowerCase())
      if (!item || !(item.title || item.name || source?.title)) return null
      return {
        ...(source || {}),
        ...item,
        id: `${slotType}-${item.id || item.recipeId || item.title}`,
        title: item.title || item.name || source?.title || 'Recette',
        image: item.img || item.image || source?.image || RECIPE_PLACEHOLDER_IMAGE,
        duration: `${(Number(source?.prepTime) || 0) + (Number(source?.cookTime) || 0)} min`,
        category: { fr: item.tag || item.category || source?.category || 'Plat', en: item.tag || item.category || source?.category || 'Plat' },
        slot: { fr: slotType === 'lunch' ? 'DÉJEUNER' : 'DÎNER', en: slotType === 'lunch' ? 'LUNCH' : 'DINNER' },
        slotType,
      }
    }
    return [
      ...lunchItems.map((item) => toCard(item, 'lunch')),
      ...dinnerItems.map((item) => toCard(item, 'dinner')),
    ].filter(Boolean)
  })()

  const toggleShoppingItem = (id) => {
    saveShoppingList(
      shoppingItems.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    )
  }

  const handlePlanSubmit = (e) => {
    e.preventDefault()
    if (!newPlanForm.meal.trim()) return
    setWeeklyPlan((prev) =>
      prev.map((row) =>
        row.day === newPlanForm.day
          ? {
              ...row,
              [newPlanForm.slot]: newPlanForm.meal.trim(),
            }
          : row
      )
    )
    showToast(`Repas ajouté au planning (${newPlanForm.day})`)
    setNewPlanForm((prev) => ({ ...prev, meal: '' }))
  }

  const cycleStockStatus = (id) => {
    const order = ['En stock', 'Stock faible', 'À acheter']
    setStockItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item
        const nextStatus = order[(order.indexOf(item.status) + 1) % order.length]
        return { ...item, status: nextStatus }
      })
    )
  }

  const renderMainDashboard = () => (
    <>
      {/* Welcome Banner */}
      <section className="mp-hero-card" aria-label="Bienvenue">
        <img
          src={heroBanner}
          alt="Salade composée pour votre menu de semaine"
          className="mp-hero-img"
        />
        <div className="mp-hero-copy" aria-label={`Bonjour ${welcomeFirstName}`}>
          {familyWorkspace && (
            <div className="mp-family-workspace-switch">
              <span className="mp-family-workspace-label">Espace de {familyWorkspace.name}</span>
              <button
                type="button"
                onClick={() => {
                  setActiveFamilyWorkspace(null)
                  setInternalTab('dashboard')
                  if (externalOnNavigate) externalOnNavigate('dashboard')
                  setIsInitialLoading(true)
                }}
              >
                Revenir à mon espace
              </button>
            </div>
          )}
          <h1>
            {familyWorkspace
              ? `Bonjour ${welcomeFirstName}, dans l’espace de ${familyWorkspace.name}`
              : `Bonjour ${welcomeFirstName} !`}
          </h1>
          {!familyWorkspace && (
            <>
              <h2>Votre menu de semaine</h2>
              <p>Manger équilibré n'a jamais été aussi simple</p>
            </>
          )}
        </div>
        <button
          type="button"
          className="mp-hero-cta"
          onClick={() => onNavigate(familyWorkspace ? 'profil' : 'planning')}
        >
          {familyWorkspace ? 'Consulter son espace' : 'Voir mon planning'} <span aria-hidden="true">→</span>
        </button>
      </section>

      {familyWorkspace && currentUser.role !== 'admin' && (() => {
        const memberProfile = getUserProfile(familyWorkspace.email, familyWorkspace.name)
        const regimes = memberProfile.regimes || []
        const allergies = memberProfile.allergies || []
        return (
          <section className="mp-panel mp-family-diet-card" aria-label="Régime et allergies du membre">
            <div className="mp-panel-header">
              <div className="mp-panel-title-wrap">
                <span className="mp-panel-icon"><ChefHatIcon size={22} /></span>
                <h2 className="mp-panel-title">Régime et allergies de {familyWorkspace.name}</h2>
              </div>
            </div>
            <div className="mp-family-diet-grid">
              <div><strong>Régime alimentaire</strong><p>{regimes.length ? regimes.join(' · ') : 'Aucun régime renseigné'}</p></div>
              <div><strong>Allergies</strong><p>{allergies.length ? allergies.join(' · ') : 'Aucune allergie renseignée'}</p></div>
            </div>
          </section>
        )
      })()}

      {/* Statistics Row */}
      <section className="mp-stats-grid" aria-label="Statistiques">
        {DASHBOARD_STATS.map((stat) => {
          const IconComponent = STAT_ICONS[stat.id]
          const statValue =
            stat.id === 'saved-recipes'
              ? allCatalogRecipes.length
              : stat.id === 'shopping-lists'
                ? shoppingItems.length
                : stat.value

          return (
            <button
              key={stat.id}
              type="button"
              className="mp-stat-card"
              onClick={() => onNavigate(stat.targetTab)}
            >
              <span className={`mp-stat-icon mp-stat-icon--${stat.tone}`}>
                <IconComponent size={20} />
              </span>
              <div className="mp-stat-info">
                <span className="mp-stat-value">{statValue}</span>
                <span className="mp-stat-label">{stat.label.fr}</span>
              </div>
            </button>
          )
        })}
      </section>

      {/* Main 2-Column Content */}
      <div className="mp-content-grid">
        {/* Left Column */}
        <div className="mp-left-col">
          {/* Today's Meals */}
          <section className="mp-panel">
            <div className="mp-panel-header">
              <div className="mp-panel-title-wrap">
                <span className="mp-panel-icon">
                  <CalendarIcon size={22} />
                </span>
                <h2 className="mp-panel-title">{`Repas du jour - ${todayName}`}</h2>
              </div>
              <button
                type="button"
                className="mp-panel-link"
                onClick={() => onNavigate('planning')}
              >
                {labels.fullPlanning} →
              </button>
            </div>

            <div className="mp-meals-grid">
              {plannedToday.length === 0 ? (
                <p className="mp-empty-state">Aucun repas prévu pour {todayName}. Ajoutez des recettes dans votre planning.</p>
              ) : plannedToday.map((meal) => (
                <article key={meal.id} className="mp-meal-card">
                  <div className="mp-meal-slot">
                    <span className="mp-meal-slot-icon">
                      {meal.slotType === 'lunch' ? (
                        <UtensilsIcon size={16} />
                      ) : (
                        <MoonIcon size={16} />
                      )}
                    </span>
                    <span>{meal.slot.fr}</span>
                  </div>

                  <h3 className="mp-meal-title">{meal.title}</h3>

                  <div className="mp-meal-meta">
                    <span className="mp-meal-time">
                      <ClockIcon size={14} />
                      {meal.duration}
                    </span>
                    <span className="mp-meal-tag">{meal.category.fr}</span>
                  </div>

                  <button
                    type="button"
                    className="mp-pill-btn mp-pill-btn--full"
                    onClick={() => setSelectedRecipe(meal)}
                  >
                    {labels.viewRecipe}
                  </button>
                </article>
              ))}
            </div>
          </section>

          {/* Recommended Recipes */}
          <section className="mp-panel">
            <div className="mp-panel-header">
              <div className="mp-panel-title-wrap">
                <span className="mp-panel-icon">
                  <ChefHatIcon size={22} />
                </span>
                <h2 className="mp-panel-title">{labels.recommendedTitle}</h2>
              </div>
              <button
                type="button"
                className="mp-panel-link"
                onClick={() => onNavigate('recettes')}
              >
                {labels.exploreAll} →
              </button>
            </div>

            {filteredRecipes.length === 0 ? (
              <p className="mp-empty-state">{labels.noSearchMatch}</p>
            ) : (
              <div className="mp-recipes-grid">
                {filteredRecipes.slice(0, 4).map((recipe) => (
                  <article
                    key={recipe.id}
                    className="mp-recipe-card"
                    onClick={() =>
                      externalOnNavigate
                        ? externalOnNavigate(`/app/recipes/${recipe.id}`)
                        : setSelectedRecipe(recipe)
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        if (externalOnNavigate) {
                          externalOnNavigate(`/app/recipes/${recipe.id}`)
                        } else {
                          setSelectedRecipe(recipe)
                        }
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={recipe.title}
                  >
                    <div className="mp-recipe-media">
                      <img
                        src={recipe.image || RECIPE_PLACEHOLDER_IMAGE}
                          onError={(event) => { event.currentTarget.src = RECIPE_PLACEHOLDER_IMAGE }}
                        alt={recipe.title}
                        className="mp-recipe-img"
                      />
                      <span className="mp-recipe-origin">
                        {recipe.origin.fr}
                      </span>
                    </div>

                    <div className="mp-recipe-body">
                      <h3 className="mp-recipe-title">{recipe.title}</h3>
                      <div className="mp-recipe-footer">
                        <span className="mp-recipe-chip">
                          <ClockIcon size={12} />
                          {recipe.duration}
                        </span>
                        <span className="mp-recipe-chip mp-recipe-chip--tag">
                          {recipe.tag.fr}
                        </span>
                        <span className="mp-recipe-rating">
                          <span className="mp-star" aria-hidden="true">
                            ★
                          </span>
                          {recipe.rating}
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column */}
        <div className="mp-right-col">
          {/* Shopping List Preview */}
          <section className="mp-panel mp-panel--compact">
            <div className="mp-panel-header">
              <div className="mp-panel-title-wrap">
                <img
                  src={iconCart}
                  alt=""
                  className="mp-cart-icon-img"
                  aria-hidden="true"
                />
                <h2 className="mp-panel-title">{labels.shoppingTitle}</h2>
              </div>
              <button
                type="button"
                className="mp-panel-link"
                onClick={() => onNavigate('courses')}
              >
                {labels.open}
              </button>
            </div>

            <p className="mp-shopping-subtitle">{labels.prioritySubtitle}</p>

            <ul className="mp-shopping-list">
              {priorityItems.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`mp-shopping-row ${
                      item.checked ? 'mp-shopping-row--checked' : ''
                    }`}
                    onClick={() => toggleShoppingItem(item.id)}
                  >
                    <span className="mp-shopping-name">{item.name}</span>
                    <span className="mp-shopping-qty">
                      {item.quantity || item.category}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <button
              type="button"
              className="mp-pill-btn mp-pill-btn--full"
              onClick={() => onNavigate('courses')}
            >
              {labels.viewFullList} ({shoppingItems.length})
            </button>
          </section>

          {/* Quick Shortcuts */}
          <section className="mp-panel mp-panel--compact">
            <h2 className="mp-panel-title mp-shortcuts-title">
              {labels.quickShortcuts}
            </h2>

            <div className="mp-shortcuts-stack">
              <button
                type="button"
                className="mp-pill-btn mp-pill-btn--icon"
                onClick={() => onNavigate('planning')}
              >
                <CalendarIcon size={17} />
                <span>{labels.planMeal}</span>
              </button>
              <button
                type="button"
                className="mp-pill-btn mp-pill-btn--icon"
                onClick={() => onNavigate('ingredients')}
              >
                <BasketIcon size={17} />
                <span>{labels.manageStock}</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </>
  )

  const renderRecipesView = () => (
    <section className="mp-panel">
      <div className="mp-panel-header">
        <div className="mp-panel-title-wrap">
          <span className="mp-panel-icon">
            <ChefHatIcon size={22} />
          </span>
          <h2 className="mp-panel-title">{labels.nav.recettes}</h2>
        </div>
        <button
          type="button"
          className="mp-panel-link"
          onClick={() => onNavigate('dashboard')}
        >
          ← {labels.nav.dashboard}
        </button>
      </div>

      {filteredRecipes.length === 0 ? (
        <p className="mp-empty-state">{labels.noSearchMatch}</p>
      ) : (
        <div className="mp-recipes-grid">
          {filteredRecipes.map((recipe) => (
            <article
              key={recipe.id}
              className="mp-recipe-card"
              onClick={() => setSelectedRecipe(recipe)}
              tabIndex={0}
              role="button"
            >
              <div className="mp-recipe-media">
                <img
                  src={recipe.image || RECIPE_PLACEHOLDER_IMAGE}
                          onError={(event) => { event.currentTarget.src = RECIPE_PLACEHOLDER_IMAGE }}
                  alt={recipe.title}
                  className="mp-recipe-img"
                />
                <span className="mp-recipe-origin">{recipe.origin.fr}</span>
              </div>
              <div className="mp-recipe-body">
                <h3 className="mp-recipe-title">{recipe.title}</h3>
                <div className="mp-recipe-footer">
                  <span className="mp-recipe-chip">
                    <ClockIcon size={12} />
                    {recipe.duration}
                  </span>
                  <span className="mp-recipe-chip mp-recipe-chip--tag">
                    {recipe.tag.fr}
                  </span>
                  <span className="mp-recipe-rating">
                    <span className="mp-star">★</span>
                    {recipe.rating}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )

  const renderIngredientsView = () => (
    <section className="mp-panel">
      <div className="mp-panel-header">
        <div className="mp-panel-title-wrap">
          <span className="mp-panel-icon">
            <BasketIcon size={22} />
          </span>
          <h2 className="mp-panel-title">{labels.nav.ingredients}</h2>
        </div>
        <button
          type="button"
          className="mp-panel-link"
          onClick={() => onNavigate('dashboard')}
        >
          ← {labels.nav.dashboard}
        </button>
      </div>

      <div className="mp-subview-grid">
        {stockItems.map((item) => (
          <div key={item.id} className="mp-stock-card">
            <div>
              <div className="mp-stock-name">{item.name}</div>
              <div className="mp-stock-qty">{item.quantity}</div>
            </div>
            <button
              type="button"
              className={`mp-status-badge ${
                item.status === 'En stock'
                  ? 'mp-status-badge--ok'
                  : item.status === 'Stock faible'
                    ? 'mp-status-badge--warn'
                    : 'mp-status-badge--low'
              }`}
              onClick={() => cycleStockStatus(item.id)}
            >
              {item.status}
            </button>
          </div>
        ))}
      </div>
    </section>
  )

  const renderPlanningView = () => (
    <section className="mp-panel">
      <div className="mp-panel-header">
        <div className="mp-panel-title-wrap">
          <span className="mp-panel-icon">
            <CalendarIcon size={22} />
          </span>
          <h2 className="mp-panel-title">{labels.nav.planning}</h2>
        </div>
        <button
          type="button"
          className="mp-panel-link"
          onClick={() => onNavigate('dashboard')}
        >
          ← {labels.nav.dashboard}
        </button>
      </div>

      <form className="mp-plan-form" onSubmit={handlePlanSubmit}>
        <select
          value={newPlanForm.day}
          onChange={(e) =>
            setNewPlanForm((prev) => ({ ...prev, day: e.target.value }))
          }
          className="mp-form-control"
        >
          {weeklyPlan.map((d) => (
            <option key={d.day} value={d.day}>
              {d.day}
            </option>
          ))}
        </select>
        <select
          value={newPlanForm.slot}
          onChange={(e) =>
            setNewPlanForm((prev) => ({ ...prev, slot: e.target.value }))
          }
          className="mp-form-control"
        >
          <option value="lunch">Déjeuner</option>
          <option value="dinner">Dîner</option>
        </select>
        <input
          type="text"
          className="mp-form-control mp-form-control--grow"
          placeholder="Ex: Bowl Buddha au quinoa"
          value={newPlanForm.meal}
          onChange={(e) =>
            setNewPlanForm((prev) => ({ ...prev, meal: e.target.value }))
          }
        />
        <button type="submit" className="mp-pill-btn">
          + Ajouter
        </button>
      </form>

      <div className="mp-planning-table">
        {weeklyPlan.map((row) => (
          <div key={row.day} className="mp-planning-row">
            <div className="mp-planning-day">{row.day}</div>
            <div className="mp-planning-slot">
              <span className="mp-planning-label">Déjeuner :</span> {row.lunch}
            </div>
            <div className="mp-planning-slot">
              <span className="mp-planning-label">Dîner :</span> {row.dinner}
            </div>
          </div>
        ))}
      </div>
    </section>
  )

  const renderShoppingView = () => (
    <section className="mp-panel">
      <div className="mp-panel-header">
        <div className="mp-panel-title-wrap">
          <img src={iconCart} alt="" className="mp-cart-icon-img" />
          <h2 className="mp-panel-title">
            {labels.shoppingTitle} ({shoppingItems.length})
          </h2>
        </div>
        <button
          type="button"
          className="mp-panel-link"
          onClick={() => onNavigate('dashboard')}
        >
          ← {labels.nav.dashboard}
        </button>
      </div>

      <div className="mp-subview-grid">
        {shoppingItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`mp-shopping-row ${
              item.checked ? 'mp-shopping-row--checked' : ''
            }`}
            onClick={() => toggleShoppingItem(item.id)}
          >
            <span className="mp-shopping-name">
              {item.checked ? '✓ ' : ''}
              {item.name}
            </span>
            <span className="mp-shopping-qty">
              {item.quantity || item.category}
            </span>
          </button>
        ))}
      </div>
    </section>
  )

  return (
    <div className={`mp-dashboard-shell ${dark ? 'dark' : ''}`}>
      <Sidebar
        activeTab={activeTab}
        onNavigate={onNavigate}
        onLogout={() => setLogoutModalOpen(true)}
        user={userWithRole}
        labels={labels}
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      <div className="mp-main-area">
        <Header
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          notifications={notifications}
          user={userWithRole}
          labels={labels}
          onOpenMenu={() => setMobileMenuOpen(true)}
          onNavigate={onNavigate}
          onLogout={() => setLogoutModalOpen(true)}
          showDashboardActions={activeTab === 'dashboard'}
          showGreeting={activeTab !== 'dashboard'}
        />

        <main className="mp-main-content">
          {isInitialLoading && activeTab === 'dashboard' ? (
            <div className="mp-loading-box" role="status" aria-live="polite">
              <div className="mp-spinner" />
              <h2 className="mp-panel-title">
                Chargement de votre espace…
              </h2>
              <p className="mp-shopping-subtitle" style={{ margin: 0 }}>
                Préparation de votre planning familial
              </p>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && renderMainDashboard()}
              {activeTab === 'recettes' && renderRecipesView()}
              {activeTab === 'ingredients' && renderIngredientsView()}
              {activeTab === 'planning' && renderPlanningView()}
              {activeTab === 'courses' && renderShoppingView()}
              {activeTab === 'profil' && (
                <ProfileView
                  onNavigate={onNavigate}
                  onOpenResetPassword={onOpenResetPassword}
                  showToast={showToast}
                  onSwitchFamilyWorkspace={(memberId) => {
                    setActiveFamilyWorkspace(memberId)
                    setInternalTab('dashboard')
                    if (externalOnNavigate) externalOnNavigate('dashboard')
                    setIsInitialLoading(true)
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      <RecipeModal
        recipe={selectedRecipe}
        language="fr"
        onClose={() => setSelectedRecipe(null)}
        onAddToPlan={() => {
          if (selectedRecipe) {
            setPendingPlanRecipe({
              title: selectedRecipe.title,
              category: selectedRecipe.category?.fr || 'Plat',
              image: selectedRecipe.image,
              prepTime: parseInt(selectedRecipe.duration, 10) || 25,
              cookTime: 0,
              calories: parseInt(selectedRecipe.calories, 10) || 450,
              tags: [],
              ingredients: (selectedRecipe.ingredients || []).map((line) => ({
                name: typeof line === 'string' ? line : line.name,
                quantity: typeof line === 'string' ? '' : line.quantity,
                unit: typeof line === 'string' ? '' : line.unit,
              })),
              steps: selectedRecipe.steps || [],
            })
          }
          showToast(`${selectedRecipe?.title} envoyé au planning manuel`)
          onNavigate('planning')
        }}
      />

      {logoutModalOpen && (
        <div
          className="mp-modal-overlay"
          onClick={() => setLogoutModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="mp-modal-card mp-modal-card--sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mp-modal-body">
              <h2 className="mp-modal-title">Déconnexion</h2>
              <p className="mp-modal-desc">
                Souhaitez-vous quitter votre session tableau de bord MiamPlan ?
              </p>
              <div className="mp-modal-actions">
                <button
                  type="button"
                  className="mp-btn mp-btn--outline"
                  onClick={() => setLogoutModalOpen(false)}
                >
                  Annuler
                </button>
                <button
                  type="button"
                  className="mp-btn mp-btn--primary"
                  onClick={() => {
                    setLogoutModalOpen(false)
                    logout()
                    if (onLogout) {
                      onLogout()
                    } else if (externalOnNavigate) {
                      externalOnNavigate('home')
                    } else {
                      window.location.href = '/'
                    }
                  }}
                >
                  Se déconnecter
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
