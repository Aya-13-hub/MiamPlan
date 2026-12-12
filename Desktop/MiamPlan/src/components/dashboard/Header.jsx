import { useState, useRef, useEffect, useMemo } from 'react'
import {
  BellIcon,
  ClockIcon,
  MenuIcon,
  MoonIcon,
  SearchIcon,
  SunIcon,
  UserCircleIcon,
  LogoutIcon,
} from './DashboardIcons'
import {
  getDarkMode,
  getNotifications,
  getStoredRecipes,
  markAllNotificationsRead,
  toggleDarkMode,
  useAppStore,
} from '../../data/appStore'
import { RECIPE_PLACEHOLDER_IMAGE } from '../../data/recipeImage'

export default function Header({
  searchQuery,
  onSearchChange,
  notifications: propNotifications,
  user,
  labels,
  onOpenMenu,
  onNavigate,
  onLogout,
  showDashboardActions = false,
  showGreeting = true,
}) {
  useAppStore()
  const [notifOpen, setNotifOpen] = useState(false)
  const [searchFocused, setSearchFocused] = useState(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const accountRef = useRef(null)
  const notifRef = useRef(null)
  const searchRef = useRef(null)

  const dark = getDarkMode()
  const storedNotifications = propNotifications && propNotifications.length > 0 ? propNotifications : getNotifications()
  const liveNotifications = storedNotifications.length ? storedNotifications : [
    { id: 'demo-1', title: 'Bienvenue sur MiamPlan', detail: 'Votre espace de planification est prêt.', time: 'Aujourd’hui', read: true },
    { id: 'demo-2', title: 'Astuce de la semaine', detail: 'Préparez votre liste de courses depuis votre planning.', time: 'Cette semaine', read: true },
  ]
  const unreadCount = liveNotifications.filter((n) => !n.read).length

  const allRecipes = getStoredRecipes()
  const normalizedQuery = (searchQuery || '').trim().toLowerCase()

  const quickResults = useMemo(() => {
    if (!normalizedQuery) return []
    return allRecipes.filter(
      (r) =>
        r.title.toLowerCase().includes(normalizedQuery) ||
        (r.category || '').toLowerCase().includes(normalizedQuery) ||
        (r.tags || []).some((t) => t.toLowerCase().includes(normalizedQuery))
    )
  }, [allRecipes, normalizedQuery])

  useEffect(() => {
    function handleOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false)
      }
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchFocused(false)
      }
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const handleOpenRecipe = (recipeId) => {
    setSearchFocused(false)
    if (onNavigate) {
      onNavigate(`/app/recipes/${recipeId}`)
    } else {
      window.history.pushState({}, '', `/app/recipes/${recipeId}`)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  }

  return (
    <header className="mp-header">
      <div className="mp-header-left">
        <button
          type="button"
          className="mp-menu-toggle"
          onClick={onOpenMenu}
          aria-label="Ouvrir le menu"
        >
          <MenuIcon size={22} />
        </button>

        <div className="mp-search-wrap" ref={searchRef}>
          <span className="mp-search-icon">
            <SearchIcon size={18} />
          </span>
          <input
            type="search"
            className="mp-search-input"
            placeholder={labels.searchPlaceholder}
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => {
              onSearchChange(e.target.value)
              setSearchFocused(true)
            }}
            aria-label={labels.searchPlaceholder}
          />

          {searchFocused && normalizedQuery.length > 0 && (
            <div className="mp-search-dropdown" role="listbox" aria-label="Résultats de recettes">
              <div className="mp-search-dropdown-head">
                <span>
                  {quickResults.length} recette{quickResults.length !== 1 ? 's' : ''} trouvée
                  {quickResults.length !== 1 ? 's' : ''}
                </span>
                <button
                  type="button"
                  className="mp-panel-link"
                  onClick={() => {
                    setSearchFocused(false)
                    onNavigate?.('recettes')
                  }}
                >
                  Catalogue complet →
                </button>
              </div>

              {quickResults.length === 0 ? (
                <div className="mp-search-dropdown-empty">
                  Aucune recette ne correspond à « {searchQuery} ».
                </div>
              ) : (
                <ul className="mp-search-dropdown-list">
                  {quickResults.slice(0, 12).map((recipe) => (
                    <li key={recipe.id}>
                      <button
                        type="button"
                        className="mp-search-result-btn"
                        onClick={() => handleOpenRecipe(recipe.id)}
                      >
                        <img
                          src={recipe.image || RECIPE_PLACEHOLDER_IMAGE}
                          onError={(event) => { event.currentTarget.src = RECIPE_PLACEHOLDER_IMAGE }}
                          alt=""
                          className="mp-search-result-img"
                        />
                        <div className="mp-search-result-meta">
                          <span className="mp-search-result-title">{recipe.title}</span>
                          <span className="mp-search-result-sub">
                            {recipe.category} · <ClockIcon size={11} />{' '}
                            {(Number(recipe.prepTime) || 0) + (Number(recipe.cookTime) || 0)} min
                          </span>
                        </div>
                        <span className="mp-search-result-go">Voir →</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mp-header-actions">
        {showGreeting && <div className="mp-greeting-pill" title={user.email || user.name}>
          Bonjour <strong>{user.name}</strong>
        </div>}

        <button
          type="button"
          className="mp-mode-btn"
          onClick={toggleDarkMode}
          aria-label="Changer de mode"
        >
          <span>{dark ? 'Mode nuit' : 'Mode jour'}</span>
          {dark ? <MoonIcon size={16} /> : <SunIcon size={16} />}
        </button>

        {showDashboardActions && (
          <>
            <div className="mp-notif-wrap" ref={notifRef}>
              <button
                type="button"
                className="mp-notif-btn"
                onClick={() => {
                  const next = !notifOpen
                  setNotifOpen(next)
                  if (next) markAllNotificationsRead()
                }}
                aria-label="Notifications"
                aria-expanded={notifOpen}
              >
                <BellIcon size={21} />
                {unreadCount > 0 && <span className="mp-notif-dot" aria-hidden="true" />}
              </button>

              {notifOpen && (
                <div className="mp-notif-popover" role="dialog" aria-label="Notifications">
                  <div className="mp-notif-header">Notifications ({liveNotifications.length})</div>
                  <ul className="mp-notif-list">
                    {liveNotifications.map((item) => (
                      <li key={item.id} className={`mp-notif-item ${/rupture|stock|indisponible/i.test(`${item.title} ${item.detail}`) ? "mp-notif-item--danger" : /information|planning|planifi/i.test(`${item.title} ${item.detail}`) ? "mp-notif-item--info" : ""}`}>
                        <div className="mp-notif-title">{item.title}</div>
                        <div className="mp-notif-detail">{item.detail}</div>
                        <div className="mp-notif-time">{item.time}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="mp-account-menu-wrap" ref={accountRef}>
              <button
                type="button"
                className="mp-header-avatar-btn"
                onClick={() => setAccountMenuOpen((open) => !open)}
                aria-label="Ouvrir le menu du compte"
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
              >
                <img src={user.avatar} alt={user.name} className="mp-header-avatar" />
              </button>
              {accountMenuOpen && (
                <div className="mp-account-popover" role="menu" aria-label="Menu du compte">
                  <div className="mp-account-popover-user">
                    <strong>{user.name}</strong>
                    <span>{user.email}</span>
                  </div>
                  <button type="button" role="menuitem" className="mp-account-menu-item" onClick={() => { setAccountMenuOpen(false); onNavigate?.('profil') }}>
                    <UserCircleIcon size={18} />
                    <span>Voir ton profil</span>
                  </button>
                  <button type="button" role="menuitem" className="mp-account-menu-item mp-account-menu-item--logout" onClick={() => { setAccountMenuOpen(false); onLogout?.() }}>
                    <LogoutIcon size={18} />
                    <span>Déconnexion</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </header>
  )
}
