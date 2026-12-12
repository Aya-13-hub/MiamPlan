import React, { useMemo, useState } from 'react'
import AppShell from '../layouts/AppShell'
import { useToast } from '../components/common/ToastContext'
import './Ingredients.css'

import checkTotalIcon from './Rectangle 8144.png'
import checkStockIcon from './Rectangle 8143.png'
import alertOutIcon from './Rectangle 8145.png'

import {
  addItemToShoppingList,
  getIngredientsList,
  getShoppingList,
  removeItemFromShoppingListByNameOrId,
  saveIngredientsList,
  useAppStore,
} from '../data/appStore'

const CATEGORIES = [
  'Tous',
  'Céréales',
  'Fruits',
  'Légumes',
  'Légumineuses',
  'Epicerie',
  'Poisson',
  'Fromage',
  'Produits laitiers',
]

export default function Ingredients({ onNavigate, onLogout } = {}) {
  useAppStore()
  const ingredients = getIngredientsList()
  const shoppingList = getShoppingList()

  const [selectedCategory, setSelectedCategory] = useState('Tous')
  const [searchQuery, setSearchQuery] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const { showToast } = useToast()

  const [newName, setNewName] = useState('')
  const [newCategory, setNewCategory] = useState('Légumes')
  const [newStatus, setNewStatus] = useState('En stock')

  const stats = useMemo(() => {
    const total = ingredients.length
    const inStock = ingredients.filter((i) => i.status === 'En stock').length
    const outOfStock = ingredients.filter((i) => i.status === 'Epuisé').length
    return { total, inStock, outOfStock }
  }, [ingredients])

  const filteredIngredients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return ingredients.filter((item) => {
      const matchCat =
        selectedCategory === 'Tous' || item.category === selectedCategory
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      return matchCat && matchSearch
    })
  }, [ingredients, selectedCategory, searchQuery])

  const toggleStatus = (id) => {
    saveIngredientsList(
      ingredients.map((item) =>
        item.id === id
          ? {
              ...item,
              status: item.status === 'En stock' ? 'Epuisé' : 'En stock',
            }
          : item
      )
    )
  }

  const isItemInCart = (item) =>
    shoppingList.some(
      (x) => x.name.toLowerCase() === item.name.toLowerCase()
    )

  const handleAddToCourses = (item) => {
    addItemToShoppingList({
      name: item.name,
      category: item.category === 'Epicerie' ? 'Épicerie' : item.category,
      quantity: '1 unité',
    })
    showToast(`« ${item.name} » ajouté au panier des courses !`)
  }

  const handleRemoveFromCourses = (item) => {
    removeItemFromShoppingListByNameOrId(item.name)
    showToast(`« ${item.name} » retiré du panier des courses.`)
  }

  const handleDeleteIngredient = (item) => {
    saveIngredientsList(ingredients.filter((x) => x.id !== item.id))
    showToast(`Ingrédient « ${item.name} » supprimé de la liste.`)
  }

  const handleCreateIngredient = (e) => {
    e.preventDefault()
    if (!newName.trim()) return
    const created = {
      id: Date.now(),
      name: newName.trim(),
      category: newCategory,
      status: newStatus,
    }
    saveIngredientsList([created, ...ingredients])
    setNewName('')
    setIsModalOpen(false)
    showToast(`Ingrédient « ${created.name} » ajouté !`)
  }

  return (
    <AppShell activeTab="ingredients" onNavigate={onNavigate} onLogout={onLogout}>
      <div className="mp-ing-content">
        <div className="mp-ing-header">
          <div>
            <h1 className="mp-ing-title">Ingrédients & Placards</h1>
            <p className="mp-ing-subtitle">
              Suivez les stocks de vos placards et évitez le gaspillage alimentaire
            </p>
          </div>

          <button
            type="button"
            className="mp-ing-add-btn"
            onClick={() => setIsModalOpen(true)}
          >
            + Ajouter un ingrédient
          </button>
        </div>

        <div className="mp-ing-stats">
          <div className="mp-ing-stat-card">
            <img src={checkTotalIcon} alt="" className="mp-ing-stat-icon" />
            <div>
              <div className="mp-ing-stat-number">{stats.total}</div>
              <div className="mp-ing-stat-label">Ingrédients répertoriés</div>
            </div>
          </div>

          <div className="mp-ing-stat-card">
            <img src={checkStockIcon} alt="" className="mp-ing-stat-icon" />
            <div>
              <div className="mp-ing-stat-number">{stats.inStock}</div>
              <div className="mp-ing-stat-label">En stock actuellement</div>
            </div>
          </div>

          <div className="mp-ing-stat-card">
            <img src={alertOutIcon} alt="" className="mp-ing-stat-icon" />
            <div>
              <div className="mp-ing-stat-number">{stats.outOfStock}</div>
              <div className="mp-ing-stat-label">Stock épuisé</div>
            </div>
          </div>
        </div>

        <div className="mp-ing-toolbar">
          <input
            type="text"
            className="mp-ing-search"
            placeholder="Rechercher par nom ou ingrédient"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              className={`mp-ing-filter ${
                selectedCategory === category ? 'active' : ''
              }`}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="mp-ing-table-wrap">
          <table className="mp-ing-table">
            <thead>
              <tr>
                <th>Ingrédient</th>
                <th>Catégorie</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredIngredients.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ padding: '24px', color: 'var(--mp-text-muted)' }}>
                    Aucun ingrédient trouvé.
                  </td>
                </tr>
              ) : (
                filteredIngredients.map((item) => {
                  const isInStock = item.status === 'En stock'
                  const addedToList = isItemInCart(item)

                  return (
                    <tr key={item.id}>
                      <td>{item.name}</td>
                      <td>
                        <span className="mp-ing-cat-badge">{item.category}</span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`mp-ing-status-btn ${
                            isInStock ? 'en-stock' : 'epuise'
                          }`}
                          onClick={() => toggleStatus(item.id)}
                          title="Cliquer pour changer le statut"
                        >
                          {item.status}
                        </button>
                      </td>
                      <td>
                        <div className="mp-ing-actions-cell">
                          {addedToList ? (
                            <>
                              <span className="mp-ing-added-badge">✓ Ajouté</span>
                              <button
                                type="button"
                                className="mp-ing-action-btn mp-ing-action-btn--remove"
                                onClick={() => handleRemoveFromCourses(item)}
                                title="Retirer du panier des courses"
                              >
                                Retirer des courses
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="mp-ing-action-btn"
                              onClick={() => handleAddToCourses(item)}
                            >
                              + Ajouter aux courses
                            </button>
                          )}
                          <button
                            type="button"
                            className="mp-ing-action-btn mp-ing-action-btn--delete"
                            onClick={() => handleDeleteIngredient(item)}
                            title="Supprimer cet ingrédient"
                            aria-label={`Supprimer ${item.name}`}
                          >
                            ✕
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div
          className="mp-ing-modal-backdrop"
          onClick={() => setIsModalOpen(false)}
        >
          <div className="mp-ing-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="mp-ing-modal-title">Ajouter un ingrédient</h2>
            <form className="mp-ing-form" onSubmit={handleCreateIngredient}>
              <label className="mp-ing-field">
                Nom de l&apos;ingrédient
                <input
                  type="text"
                  className="mp-ing-input"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ex: Pommes de terre"
                  required
                />
              </label>

              <label className="mp-ing-field">
                Catégorie
                <select
                  className="mp-ing-select"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                >
                  {CATEGORIES.filter((c) => c !== 'Tous').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="mp-ing-field">
                Statut
                <select
                  className="mp-ing-select"
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                >
                  <option value="En stock">En stock</option>
                  <option value="Epuisé">Epuisé</option>
                </select>
              </label>

              <div className="mp-ing-modal-actions">
                <button
                  type="button"
                  className="mp-ing-cancel"
                  onClick={() => setIsModalOpen(false)}
                >
                  Annuler
                </button>
                <button type="submit" className="mp-ing-add-btn">
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </AppShell>
  )
}
