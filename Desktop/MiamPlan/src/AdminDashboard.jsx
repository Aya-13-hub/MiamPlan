import { useState } from 'react'
import { getCurrentUser } from './auth'
import { getUsers, saveUsers } from './store'
import {
  getStoredRecipes, saveStoredRecipes,
  getIngredientsList, saveIngredientsList, getDarkMode, useAppStore,
} from './data/appStore'
import './AdminDashboard.css'
import './pages/Dashboard.css'
import Sidebar from './components/dashboard/Sidebar'
import Header from './components/dashboard/Header'
import { UI_LABELS } from './data/dashboardData'
import { DashboardGridIcon, ChefHatIcon, AppleIcon, UserCircleIcon, BasketIcon, CalendarIcon, ClockIcon, CalendarCheckIcon, RecipeBookIcon, CartOutlineIcon } from './components/dashboard/DashboardIcons'
import heroBanner from './assets/dashboard/hero-banner.png'
import logoWhite from './assets/logos/logo-white.png'
import { useToast } from './components/common/ToastContext'

const NAV = [
  ['dashboard', '▦', 'Tableau de bord'],
  ['recettes', '♨', 'Recettes'],
  ['ingredients', '♧', 'Ingrédients'],
  ['utilisateurs', '◉', 'Utilisateurs'],
  ['categories', '▤', 'Catégories'],
  ['tags', '#', 'Tags'],
  ['allergenes', '⚑', 'Allergènes'],
  ['journal', '☷', 'Journal d’activité'],
  ['parametres', '⚙', 'Paramètres'],
  ['profil', '◉', 'Profil administrateur'],
]

export default function AdminDashboard({ onLogout }) {
  useAppStore()
  const [tab, setTab] = useState('dashboard')
  const darkMode = getDarkMode()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [settings, setSettings] = useState({ registration: true, comments: true })
  const [ingredientDraft, setIngredientDraft] = useState('')
  const [ingredientQuantity, setIngredientQuantity] = useState('')
  const [ingredientUnit, setIngredientUnit] = useState('')
  const [logoutLoading, setLogoutLoading] = useState(false)
  const [showRecipeForm, setShowRecipeForm] = useState(false)
  const [recipeDraft, setRecipeDraft] = useState({ title: '', category: 'Plat', description: '', ingredients: '' })
  const { showToast } = useToast()
  const [logAction, setLogAction] = useState('tous')
  const [logUser, setLogUser] = useState('tous')
  const [logPage, setLogPage] = useState(1)
  const [activityLog, setActivityLog] = useState(() => { try { return JSON.parse(localStorage.getItem('miamplan_admin_activity_log_v1') || '[]') } catch { return [] } })
  const [taxonomyDraft, setTaxonomyDraft] = useState('')
  const [userDraft, setUserDraft] = useState({ name: '', email: '', password: '', role: 'Utilisateur' })
  const [showUserForm, setShowUserForm] = useState(false)
  const [taxonomy, setTaxonomy] = useState(() => { try { return JSON.parse(localStorage.getItem('miamplan_admin_taxonomy_v1') || '{\"categories\":[\"Entrée\",\"Plat\",\"Dessert\"],\"tags\":[\"Végétarien\",\"Sans gluten\"],\"allergenes\":[\"Gluten\",\"Lait\",\"Œufs\"]}') } catch { return { categories: ['Entrée','Plat','Dessert'], tags: ['Végétarien','Sans gluten'], allergenes: ['Gluten','Lait','Œufs'] } } })
  const user = getCurrentUser()
  const users = getUsers()
  const recipes = getStoredRecipes()
  const ingredients = getIngredientsList()
  const userRecipes = recipes.filter((r) => r.userCreated)
  const favorites = recipes.filter((r) => r.isFavorite)
  const mostFavored = [...(favorites.length ? favorites : recipes)].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0)).slice(0, 4)
  const mostRequestedIngredients = (() => {
    const counts = new Map()
    recipes.forEach((recipe) => (recipe.ingredients || []).forEach((item) => {
      const name = String(item.name || '').trim()
      if (name) counts.set(name, (counts.get(name) || 0) + 1)
    }))
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
  })()
  const outOfStockIngredients = ingredients.filter((item) => ['à acheter', 'rupture', 'en rupture', 'indisponible'].includes(String(item.status || '').toLowerCase()))
  const filteredUsers = users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(query.toLowerCase()))
  const filteredRecipes = recipes.filter((r) => `${r.title || ''} ${r.category || ''}`.toLowerCase().includes(query.toLowerCase()))
  const filteredLogs = activityLog.filter(entry => (logAction === 'tous' || entry.action === logAction) && (logUser === 'tous' || entry.user === logUser))
  const pageLogs = filteredLogs.slice((logPage - 1) * 8, logPage * 8)
  const flash = (message, type = 'success') => showToast(message, type)
  const log = (action, target) => { const entry = { id: Date.now(), date: new Date().toISOString(), user: user.name || 'Administrateur', action, target }; const next = [entry, ...activityLog].slice(0, 300); setActivityLog(next); localStorage.setItem('miamplan_admin_activity_log_v1', JSON.stringify(next)) }

  const addUser = (event) => {
    event.preventDefault()
    const name = userDraft.name.trim(), email = userDraft.email.trim().toLowerCase()
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || userDraft.password.length < 6) { flash('Vérifiez le nom, l’e-mail et le mot de passe (6 caractères minimum).', 'error'); return }
    if (users.some((u) => String(u.email).toLowerCase() === email) || email === 'admin@miamplan.com') { flash('Cette adresse e-mail existe déjà.', 'error'); return }
    saveUsers([...users, { id: Date.now(), name, email, password: userDraft.password, role: userDraft.role, status: 'actif', joined: new Date().toISOString().slice(0,10), menus: 0 }])
    setUserDraft({ name: '', email: '', password: '', role: 'Utilisateur' }); setShowUserForm(false); log('create', `Utilisateur ${name}`); flash('Utilisateur ajouté.')
  }
  const editUser = (u) => {
    const name = window.prompt('Nom de l’utilisateur :', u.name); if (name === null) return
    const email = window.prompt('Adresse e-mail :', u.email); if (email === null) return
    const normalized = email.trim().toLowerCase()
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || users.some(x => x.id !== u.id && x.email.toLowerCase() === normalized)) { flash('Nom ou adresse e-mail invalide/déjà utilisée.', 'error'); return }
    saveUsers(users.map(x => x.id === u.id ? { ...x, name: name.trim(), email: normalized } : x)); log('update', `Utilisateur ${name.trim()}`); flash('Utilisateur modifié.')
  }
  const deleteUser = (u) => { if (!window.confirm(`Supprimer le compte de ${u.name} ?`)) return; saveUsers(users.filter(x => x.id !== u.id)); log('delete', `Utilisateur ${u.name}`); flash('Utilisateur supprimé.') }

  const toggleUser = (id) => {
    saveUsers(users.map((u) => u.id === id ? { ...u, status: u.status === 'suspendu' ? 'actif' : 'suspendu' } : u))
    log('update', `Utilisateur ${users.find(u => u.id === id)?.name || id}`)
    flash('Statut utilisateur mis à jour.')
  }
  const addIngredient = (e) => {
    e.preventDefault()
    const name = ingredientDraft.trim()
    if (!name) return
    saveIngredientsList([...ingredients, { id: Date.now(), name, quantity: ingredientQuantity.trim() || '—', unit: ingredientUnit.trim(), status: 'En stock' }])
    setIngredientDraft(''); setIngredientQuantity(''); setIngredientUnit('')
    log('create', `Ingrédient ${name}`)
    flash('Ingrédient ajouté.')
  }
  const updateIngredient = (id, field, value) => { saveIngredientsList(ingredients.map(item => item.id === id ? { ...item, [field]: value } : item)); log('update', `Ingrédient ${ingredients.find(i => i.id === id)?.name || id}`) }
  const addAdminRecipe = (event) => { event.preventDefault(); const title = recipeDraft.title.trim(); if (!title) return; const parsedIngredients = recipeDraft.ingredients.split(',').map(value => value.trim()).filter(Boolean).map(value => { const [name, quantity = ''] = value.split(':'); return { name: name.trim(), quantity: quantity.trim(), unit: '' } }); const recipe = { id: Date.now(), slug: `admin-${Date.now()}`, title, category: recipeDraft.category, description: recipeDraft.description.trim(), ingredients: parsedIngredients, steps: [], prepTime: 0, cookTime: 0, servings: 1, rating: 5, isFavorite: false, userCreated: false, image: null }; saveStoredRecipes([...recipes, recipe]); log('create', `Recette ${title}`); setRecipeDraft({ title: '', category: 'Plat', description: '', ingredients: '' }); setShowRecipeForm(false); flash('Recette ajoutée au catalogue.') }
  const handleAdminLogout = () => { setLogoutLoading(true); window.setTimeout(() => onLogout?.(), 650) }
  const removeIngredient = (id) => { const item = ingredients.find(i => i.id === id); saveIngredientsList(ingredients.filter((i) => i.id !== id)); log('delete', `Ingrédient ${item?.name || id}`) }
  const addTaxonomyItem = (event) => { event.preventDefault(); const value = taxonomyDraft.trim(); if (!value) return; const next = { ...taxonomy, [tab]: [...(taxonomy[tab] || []), value] }; setTaxonomy(next); localStorage.setItem('miamplan_admin_taxonomy_v1', JSON.stringify(next)); log('create', `${NAV.find(n => n[0] === tab)?.[2]} : ${value}`); setTaxonomyDraft(''); flash('Élément ajouté.') }
  const removeTaxonomyItem = (value) => { const next = { ...taxonomy, [tab]: (taxonomy[tab] || []).filter(item => item !== value) }; setTaxonomy(next); localStorage.setItem('miamplan_admin_taxonomy_v1', JSON.stringify(next)); log('delete', `${NAV.find(n => n[0] === tab)?.[2]} : ${value}`); flash('Élément supprimé.') }

  const adminLabels = { ...UI_LABELS.fr, nav: { ...UI_LABELS.fr.nav, dashboard: 'Tableau de bord', recettes: 'Recettes', ingredients: 'Ingrédients', utilisateurs: 'Utilisateurs', categories: 'Catégories', tags: 'Tags', allergenes: 'Allergènes', journal: 'Journal d’activité', parametres: 'Paramètres', profil: 'Profil' }, searchPlaceholder: tab === 'utilisateurs' ? 'Rechercher un utilisateur' : 'Rechercher…' }
  const adminNavItems = [
    { id: 'dashboard', Icon: DashboardGridIcon }, { id: 'recettes', Icon: ChefHatIcon },
    { id: 'ingredients', Icon: AppleIcon }, { id: 'utilisateurs', Icon: UserCircleIcon },
    { id: 'categories', Icon: BasketIcon }, { id: 'tags', Icon: CalendarIcon },
    { id: 'allergenes', Icon: AppleIcon }, { id: 'journal', Icon: ClockIcon }, { id: 'profil', Icon: UserCircleIcon },
  ]
  const adminUser = { name: user.name || 'Administrateur', email: user.email, role: 'Administrateur', avatar: user.avatar || '/assets/dashboard/avatar-noura.png' }
  const navigateAdmin = (nextTab) => { if (NAV.some((item) => item[0] === nextTab)) { setTab(nextTab); setQuery('') } }

  return (
    <div className={`mp-dashboard-shell mp-admin-shared-shell ${darkMode ? "dark" : ""}`}>
      {logoutLoading && <div className="mp-route-loading" role="status" aria-live="polite"><img src={logoWhite} alt="MiamPlan"/><div className="mp-route-loading-spinner"/><h2>Déconnexion en cours…</h2><p>Merci d’avoir utilisé MiamPlan</p></div>}
      <Sidebar activeTab={tab} onNavigate={navigateAdmin} onLogout={handleAdminLogout} user={adminUser} labels={adminLabels} isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} navItems={adminNavItems} />
      <main className="mp-main-area mp-admin-main">
        <Header searchQuery={query} onSearchChange={setQuery} user={adminUser} labels={adminLabels} onOpenMenu={() => setMobileMenuOpen(true)} onNavigate={navigateAdmin} showDashboardActions showGreeting={false} />

        {tab === 'dashboard' && <>
          <section className="mp-hero-card" aria-label="Bienvenue administrateur">
            <img src={heroBanner} alt="Salade composée" className="mp-hero-img" />
            <div className="mp-hero-copy"><h1>Bonjour Administrateur !</h1><h2>Bienvenue dans votre espace</h2><p>Gérez les recettes, les ingrédients et les comptes de MiamPlan.</p></div>
            <button type="button" className="mp-hero-cta" onClick={() => setTab('recettes')}>Gérer les recettes →</button>
          </section>
          <section className="mp-stats-grid" aria-label="Statistiques administrateur">
            <button className="mp-stat-card" onClick={() => setTab('utilisateurs')}><span className="mp-stat-icon mp-stat-icon--sage"><UserCircleIcon size={20}/></span><span><strong>{users.length}</strong><small>Utilisateurs inscrits</small></span></button>
            <button className="mp-stat-card" onClick={() => setTab('recettes')}><span className="mp-stat-icon mp-stat-icon--sage"><RecipeBookIcon size={20}/></span><span><strong>{recipes.length}</strong><small>Recettes publiées</small></span></button>
            <button className="mp-stat-card" onClick={() => setTab('journal')}><span className="mp-stat-icon mp-stat-icon--amber"><CalendarCheckIcon size={20}/></span><span><strong>{users.reduce((n, u) => n + (Number(u.menus) || 0), 0)}</strong><small>Menus planifiés</small></span></button>
            <button className="mp-stat-card" onClick={() => setTab('ingredients')}><span className="mp-stat-icon mp-stat-icon--coral"><CartOutlineIcon size={20}/></span><span><strong>{ingredients.filter((i) => i.status === 'À acheter').length}</strong><small>Ingrédients en rupture</small></span></button>
          </section>
          <div className="mp-admin-dashboard-grid">
            <section className="mp-admin-card"><div className="mp-admin-card-head"><h2>Recettes les plus favorisées</h2><button onClick={() => setTab('recettes')}>Voir tout →</button></div>
              {mostFavored.length ? <div className="mp-admin-favorites">{mostFavored.map((r) => <article key={r.id}><img src={r.image || '/recipes/photo-placeholder.svg'} alt=""/><b>{r.title}</b><small>★ Favori</small></article>)}</div> : <p className="mp-admin-empty">Les recettes ajoutées aux favoris apparaîtront ici.</p>}
            </section>
            <section className="mp-admin-card"><div className="mp-admin-card-head"><h2>Stock des ingrédients</h2><button onClick={() => setTab('ingredients')}>Voir tout</button></div>{ingredients.map((i) => <div className="mp-admin-stock-line" key={i.id}><span className="mp-admin-stock-name">{i.name}</span><span className="mp-admin-stock-quantity">{i.quantity || '—'} {i.unit || 'unité non précisée'}</span><span className="mp-admin-stock-status">{i.status || 'En stock'}</span></div>)}{!ingredients.length && <p className="mp-admin-empty">Aucun ingrédient enregistré.</p>}</section>
            <section className="mp-admin-card mp-admin-users-preview"><div className="mp-admin-card-head"><h2>Dernières inscriptions</h2><button onClick={() => setTab('utilisateurs')}>Voir tout →</button></div>{users.slice(-4).reverse().map((u) => <div className="mp-admin-user-line" key={u.id}><b>{u.name}</b><span>{u.email}</span><small>{u.status}</small></div>)}</section>
            <section className="mp-admin-card mp-admin-demand-card"><div className="mp-admin-card-head"><h2>Ingrédients les plus demandés</h2><button onClick={() => setTab('ingredients')}>Voir les ingrédients →</button></div>{mostRequestedIngredients.length ? mostRequestedIngredients.map(([name, count]) => <div className="mp-admin-demand-line" key={name}><span>{name}</span><b>{count} recettes</b></div>) : <p className="mp-admin-empty">Les ingrédients les plus utilisés apparaîtront ici.</p>}</section>
            <section className="mp-admin-card"><h2>Raccourcis rapides</h2><button className="mp-admin-action" onClick={() => setTab('recettes')}>+ Gérer les recettes</button><button className="mp-admin-action" onClick={() => setTab('ingredients')}>+ Ajouter un ingrédient</button><button className="mp-admin-action" onClick={() => setTab('utilisateurs')}>Gérer les utilisateurs</button></section>
          </div>
        </>}


        {tab === 'profil' && <section className="mp-admin-card mp-admin-profile-card">
          <h2>Profil administrateur</h2>
          <div className="mp-admin-profile-content">
            <img src={adminUser.avatar} alt={adminUser.name} className="mp-admin-profile-avatar" />
            <div className="mp-admin-profile-details">
              <h3>{adminUser.name}</h3>
              <p>{adminUser.email || 'Adresse e-mail non renseignée'}</p>
              <span>Administrateur</span>
            </div>
          </div>
          <div className="mp-admin-profile-fields">
            <div><small>Nom</small><strong>{adminUser.name}</strong></div>
            <div><small>Adresse e-mail</small><strong>{adminUser.email || '—'}</strong></div>
            <div><small>Rôle</small><strong>Administrateur</strong></div>
          </div>
        </section>}

        {tab === 'utilisateurs' && <section className="mp-admin-card mp-admin-table-card"><div className="mp-admin-card-head"><h2>Utilisateurs ({filteredUsers.length})</h2><button className="mp-admin-small-btn" onClick={() => setShowUserForm(v => !v)}>{showUserForm ? 'Annuler' : '+ Ajouter un utilisateur'}</button></div>{showUserForm && <form className="mp-admin-add-form" onSubmit={addUser}><input required placeholder="Nom complet" value={userDraft.name} onChange={e => setUserDraft(v => ({...v,name:e.target.value}))}/><input required type="email" placeholder="Adresse e-mail" value={userDraft.email} onChange={e => setUserDraft(v => ({...v,email:e.target.value}))}/><input required type="password" minLength="6" placeholder="Mot de passe temporaire (6 caractères min.)" value={userDraft.password} onChange={e => setUserDraft(v => ({...v,password:e.target.value}))}/><select value={userDraft.role} onChange={e => setUserDraft(v => ({...v,role:e.target.value}))}><option>Utilisateur</option><option>Administrateur</option></select><button type="submit">Créer le compte</button></form>}<div className="mp-admin-table-wrap"><table><thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Statut</th><th>Menus</th><th>Actions</th></tr></thead><tbody>{filteredUsers.map((u) => <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td><select aria-label={`Rôle de ${u.name}`} value={u.role || 'Utilisateur'} onChange={e => { const nextRole = e.target.value; saveUsers(users.map(item => item.id === u.id ? {...item, role: nextRole} : item)); log('update', `Rôle de ${u.name} : ${nextRole}`); flash('Rôle mis à jour.') }}><option>Utilisateur</option><option>Administrateur</option></select></td><td><span className={`mp-admin-status ${u.status === 'suspendu' ? 'off' : ''}`}>{u.status}</span></td><td>{u.menus || 0}</td><td><button className="mp-admin-small-btn" onClick={() => editUser(u)}>Modifier</button> <button className="mp-admin-small-btn" onClick={() => toggleUser(u.id)}>{u.status === 'suspendu' ? 'Réactiver' : 'Suspendre'}</button> <button className="mp-admin-small-btn danger" onClick={() => deleteUser(u)}>Supprimer</button></td></tr>)}</tbody></table></div></section>}

        {tab === 'recettes' && <section className="mp-admin-card mp-admin-table-card"><div className="mp-admin-card-head"><h2>Recettes ({filteredRecipes.length})</h2><button className="mp-admin-small-btn" onClick={() => setShowRecipeForm(v => !v)}>{showRecipeForm ? 'Annuler' : '+ Ajouter une recette'}</button></div>{showRecipeForm && <form className="mp-admin-add-form mp-admin-recipe-form" onSubmit={addAdminRecipe}><input required placeholder="Nom de la recette" value={recipeDraft.title} onChange={e => setRecipeDraft(v => ({...v,title:e.target.value}))}/><select value={recipeDraft.category} onChange={e => setRecipeDraft(v => ({...v,category:e.target.value}))}><option>Entrée</option><option>Plat</option><option>Dessert</option><option>Petit-déjeuner</option></select><input placeholder="Description" value={recipeDraft.description} onChange={e => setRecipeDraft(v => ({...v,description:e.target.value}))}/><input placeholder="Ingrédients (ex. Tomate:2 kg, Sel:1 pincée)" value={recipeDraft.ingredients} onChange={e => setRecipeDraft(v => ({...v,ingredients:e.target.value}))}/><button type="submit">Enregistrer la recette</button></form>}<span>{userRecipes.length} recettes des utilisateurs</span><div className="mp-admin-recipe-grid">{filteredRecipes.slice(0, 60).map((r) => <article key={r.id}><img src={r.image || '/recipes/photo-placeholder.svg'} alt=""/><div><b>{r.title}</b><small>{r.category || 'Non classée'} {r.userCreated ? '· proposée par un utilisateur' : ''}</small></div></article>)}</div></section>}

        {tab === 'ingredients' && <section className="mp-admin-card mp-admin-table-card"><h2>Gestion des ingrédients</h2><form className="mp-admin-add-form" onSubmit={addIngredient}><input value={ingredientDraft} onChange={(e) => setIngredientDraft(e.target.value)} placeholder="Nom du nouvel ingrédient"/><input value={ingredientQuantity} onChange={e => setIngredientQuantity(e.target.value)} placeholder="Quantité"/><input value={ingredientUnit} onChange={e => setIngredientUnit(e.target.value)} placeholder="Unité (kg, g, L…)"/><button type="submit">Ajouter</button></form><div className="mp-admin-table-wrap"><table><thead><tr><th>Ingrédient</th><th>Quantité</th><th>Unité</th><th>État</th><th>Action</th></tr></thead><tbody>{ingredients.map((i) => <tr key={i.id}><td>{i.name}</td><td><input aria-label={`Quantité ${i.name}`} className="mp-admin-inline-edit" value={i.quantity || ''} onChange={e => updateIngredient(i.id, 'quantity', e.target.value)} placeholder="—"/></td><td><input aria-label={`Unité ${i.name}`} className="mp-admin-inline-edit" value={i.unit || ''} onChange={e => updateIngredient(i.id, 'unit', e.target.value)} placeholder="unité"/></td><td><span className={`mp-admin-stock-status ${((i.status || 'En stock') === 'En stock') ? 'in-stock' : 'out-of-stock'}`}>{i.status || 'En stock'}</span></td><td><button className="mp-admin-small-btn danger" onClick={() => removeIngredient(i.id)}>Supprimer</button></td></tr>)}</tbody></table></div></section>}

        {tab === 'journal' && <section className="mp-admin-card mp-admin-table-card"><div className="mp-admin-card-head"><h2>Journal d’activité</h2><span>{filteredLogs.length} actions</span></div><div className="mp-admin-add-form"><select value={logAction} onChange={e => {setLogAction(e.target.value);setLogPage(1)}}><option value="tous">Toutes les actions</option><option value="create">Création</option><option value="update">Modification</option><option value="delete">Suppression</option></select><select value={logUser} onChange={e => {setLogUser(e.target.value);setLogPage(1)}}><option value="tous">Tous les utilisateurs</option>{[...new Set(activityLog.map(x => x.user))].map(name => <option key={name} value={name}>{name}</option>)}</select></div><div className="mp-admin-table-wrap"><table><thead><tr><th>Date</th><th>Utilisateur</th><th>Type d’action</th><th>Cible</th></tr></thead><tbody>{pageLogs.map(entry => <tr key={entry.id}><td>{new Date(entry.date).toLocaleString('fr-FR')}</td><td>{entry.user}</td><td>{entry.action === 'create' ? 'Création' : entry.action === 'update' ? 'Modification' : 'Suppression'}</td><td>{entry.target}</td></tr>)}</tbody></table>{!pageLogs.length && <p className="mp-admin-empty">Aucune activité enregistrée pour ces filtres.</p>}</div><div className="mp-admin-card-head"><button className="mp-admin-small-btn" disabled={logPage <= 1} onClick={() => setLogPage(p => p - 1)}>Précédent</button><span>Page {logPage} / {Math.max(1, Math.ceil(filteredLogs.length / 8))}</span><button className="mp-admin-small-btn" disabled={logPage >= Math.ceil(filteredLogs.length / 8)} onClick={() => setLogPage(p => p + 1)}>Suivant</button></div></section>}

        {['categories','tags','allergenes'].includes(tab) && <section className="mp-admin-card mp-admin-table-card"><h2>Gestion des {NAV.find(n => n[0] === tab)?.[2].toLowerCase()}</h2>{tab !== 'allergenes' && <div className="mp-stats-grid" style={{marginBottom:18}}>{(taxonomy[tab] || []).map(value => { const count = recipes.filter(r => tab === 'categories' ? String(r.category || '').toLowerCase() === value.toLowerCase() : (Array.isArray(r.tags) ? r.tags : []).some(t => String(t).toLowerCase() === value.toLowerCase())).length; return <article className="mp-stat-card" key={value}><strong>{count}</strong><small>{value}</small><small>recette(s)</small></article> })}</div>}<form className="mp-admin-add-form" onSubmit={addTaxonomyItem}><input value={taxonomyDraft} onChange={e => setTaxonomyDraft(e.target.value)} placeholder={`Ajouter ${tab === 'allergenes' ? 'un allergène' : tab === 'tags' ? 'un tag' : 'une catégorie'}`} /><button type="submit">Ajouter</button></form><div className="mp-admin-taxonomy-list">{(taxonomy[tab] || []).filter(value => value.toLowerCase().includes(query.toLowerCase())).map(value => <div className="mp-admin-stock-line" key={value}><span>{value}</span><button className="mp-admin-small-btn danger" onClick={() => removeTaxonomyItem(value)}>Supprimer</button></div>)}{!(taxonomy[tab] || []).length && <p className="mp-admin-empty">Aucun élément pour le moment.</p>}</div></section>}

        {tab === 'parametres' && <section className="mp-admin-card mp-admin-settings"><h2>Paramètres de l’application</h2><label><input type="checkbox" checked={settings.registration} onChange={(e) => setSettings((s) => ({ ...s, registration: e.target.checked }))}/> Autoriser les nouvelles inscriptions</label><label><input type="checkbox" checked={settings.comments} onChange={(e) => setSettings((s) => ({ ...s, comments: e.target.checked }))}/> Autoriser les commentaires avec contrôle</label><p>Ces options sont des préférences d’interface pour cette session.</p></section>}
      </main>
    </div>
  )
}
