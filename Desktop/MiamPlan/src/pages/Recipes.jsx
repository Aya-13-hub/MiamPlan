import { useState, useMemo } from 'react'
import AppShell from '../layouts/AppShell'
import RecipeCard from '../components/recipes/RecipeCard'
import { PlusIcon, SearchIcon } from '../components/dashboard/DashboardIcons'
import { CATEGORIES_DATA } from '../data/recipesData'
import DEFAULT_RECIPE_CATALOG from '../data/recipeCatalog.json'
import { useAppStore } from '../data/appStore'
import './Recipes.css'

const normalize = (value = '') => String(value)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim()

const categoryAliases = {
  entrees: 'entree',
  entree: 'entree',
  plats: 'plat',
  plat: 'plat',
  desserts: 'dessert',
  dessert: 'dessert',
  vegetarien: 'vegetarien',
  vegetarienne: 'vegetarien',
  vegetariens: 'vegetarien',
  vegetariennes: 'vegetarien',
}

const normalizeCategory = (value = '') => {
  const key = normalize(value)
  return categoryAliases[key] || key
}

const isSalad = (recipe) => normalize(recipe.title || recipe.name || '').includes('salade')

export default function Recipes({ recipes = [], onToggleFavorite, onNavigate, onLogout }) {
  useAppStore()
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('Tous')
  const catalogRecipes = Array.isArray(recipes) && recipes.length > 0
    ? recipes
    : (Array.isArray(DEFAULT_RECIPE_CATALOG.recipes) ? DEFAULT_RECIPE_CATALOG.recipes : [])
  const normalizedQuery = normalize(searchQuery)

  const filteredRecipes = useMemo(() => {
    const results = catalogRecipes.filter((recipe) => {
      const title = normalize(recipe.title || recipe.name || '')
      const category = normalize(recipe.category || '')
      const cuisine = normalize(recipe.cuisine || recipe.country || '')
      const tags = Array.isArray(recipe.tags) ? recipe.tags.map(normalize) : []
      const queryCategory = normalizeCategory(normalizedQuery)
      const matchesSearch = !normalizedQuery ||
        title.includes(normalizedQuery) ||
        category.includes(normalizedQuery) ||
        cuisine.includes(normalizedQuery) ||
        tags.some((tag) => tag.includes(normalizedQuery)) ||
        (['entree', 'plat', 'dessert', 'vegetarien'].includes(queryCategory) && normalizeCategory(recipe.category) === queryCategory)
      const matchesCategory = selectedCategory === 'Tous' ||
        normalizeCategory(recipe.category) === normalizeCategory(selectedCategory)
      return matchesSearch && matchesCategory
    })

    // Les recettes dont le nom commence par la recherche apparaissent d'abord.
    if (normalizedQuery) {
      results.sort((a, b) => {
        const aTitle = normalize(a.title || a.name || '')
        const bTitle = normalize(b.title || b.name || '')
        const aStarts = aTitle.startsWith(normalizedQuery) ? 1 : 0
        const bStarts = bTitle.startsWith(normalizedQuery) ? 1 : 0
        return bStarts - aStarts || aTitle.localeCompare(bTitle, 'fr')
      })
    }

    // Dans la catégorie Végétarien, toutes les salades apparaissent en premier.
    if (normalizeCategory(selectedCategory) === 'vegetarien') {
      results.sort((a, b) => Number(isSalad(b)) - Number(isSalad(a)))
    }
    return results
  }, [catalogRecipes, normalizedQuery, selectedCategory])

  const goTo = (path) => {
    if (onNavigate) onNavigate(path)
    else {
      window.history.pushState({}, '', path)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  }

  return (
    <AppShell activeTab="recettes" onNavigate={onNavigate} onLogout={onLogout}
      searchQuery={searchQuery} onSearchChange={setSearchQuery}>
      <div className="mp-recipes-page">
        <div className="mp-rpage-header">
          <div>
            <h1 className="mp-rpage-title">Recettes</h1>
            <p className="mp-rpage-subtitle">
              Explorez, personnalisez et cuisinez vos plats préférés ({filteredRecipes.length} recette{filteredRecipes.length !== 1 ? 's' : ''})
            </p>
          </div>
          <div className="mp-rpage-actions">
            <button type="button" className="mp-rbtn mp-rbtn--primary" onClick={() => goTo('/app/recipes/add')}>
              <PlusIcon size={16} /><span>Ajouter une recette</span>
            </button>
          </div>
        </div>

        <div className="mp-rfilter-bar">
          <div className="mp-rsearch-box">
            <span className="mp-rsearch-icon" aria-hidden="true"><SearchIcon size={16} /></span>
            <input type="search" className="mp-rsearch-input"
              placeholder="Rechercher par nom, catégorie ou cuisine…"
              value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Rechercher une recette par nom ou catégorie" />
          </div>
          <div className="mp-rfilter-pills" role="group" aria-label="Filtrer par catégorie">
            <button type="button" className={`mp-rpill ${selectedCategory === 'Tous' ? 'mp-rpill--active' : ''}`}
              onClick={() => setSelectedCategory('Tous')} aria-pressed={selectedCategory === 'Tous'}>Tous</button>
            {CATEGORIES_DATA.map((cat) => (
              <button key={cat.id} type="button"
                className={`mp-rpill ${selectedCategory === cat.name ? 'mp-rpill--active' : ''}`}
                onClick={() => setSelectedCategory(cat.name)} aria-pressed={selectedCategory === cat.name}>
                <span>{cat.emoji}</span><span>{cat.name}</span>
              </button>
            ))}
          </div>
        </div>

        {filteredRecipes.length > 0 ? (
          <div className="mp-rcatalog-grid">
            {filteredRecipes.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe}
                onSelect={() => goTo(`/app/recipes/${recipe.id}`)}
                onToggleFavorite={onToggleFavorite} />
            ))}
          </div>
        ) : (
          <div className="mp-rempty">
            <p className="mp-rempty__text">{catalogRecipes.length === 0
              ? 'Aucune recette disponible pour le moment.'
              : 'Aucune recette trouvée pour votre recherche.'}</p>
            <button type="button" className="mp-rbtn mp-rbtn--secondary mp-rbtn--sm"
              onClick={() => { setSearchQuery(''); setSelectedCategory('Tous') }}>
              Réinitialiser les filtres
            </button>
          </div>
        )}
      </div>
    </AppShell>
  )
}
