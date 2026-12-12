import React, { useMemo, useState } from 'react'
import AppShell from '../layouts/AppShell'
import { useToast } from '../components/common/ToastContext'
import './ListeCourses.css'
import {
  getShoppingList,
  inferShoppingCategory,
  saveShoppingList,
  useAppStore,
} from '../data/appStore'

const CATEGORIES = [
  'Légumes',
  'Fruits',
  'Céréales',
  'Légumineuses',
  'Poisson',
  'Fromage',
  'Produits laitiers',
  'Épicerie',
  'Divers',
]

export default function ListeCourses({ onNavigate, onLogout } = {}) {
  useAppStore()
  const items = getShoppingList()

  const [quickInput, setQuickInput] = useState('')
  const [typeInput, setTypeInput] = useState('')
  const [filter, setFilter] = useState('all') // "all" | "to_buy" | "bought"
  const { showToast } = useToast()

  const totalCount = items.length
  const boughtCount = items.filter((item) => item.checked).length
  const toBuyCount = totalCount - boughtCount
  const progressPercent =
    totalCount === 0 ? 0 : Math.round((boughtCount / totalCount) * 100)

  const filteredItems = useMemo(() => {
    if (filter === 'to_buy') return items.filter((item) => !item.checked)
    if (filter === 'bought') return items.filter((item) => item.checked)
    return items
  }, [items, filter])

  const autoDetectedType = useMemo(() => {
    if (!quickInput.trim()) return ''
    return inferShoppingCategory(quickInput)
  }, [quickInput])

  const toggleItem = (id) => {
    saveShoppingList(
      items.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    )
  }

  const handleCategoryChange = (id, newCategory) => {
    saveShoppingList(
      items.map((item) =>
        item.id === id ? { ...item, category: newCategory } : item
      )
    )
  }

  const handleDeleteItem = (e, id, name) => {
    e.preventDefault()
    e.stopPropagation()
    saveShoppingList(items.filter((item) => item.id !== id))
    showToast(`« ${name} » supprimé de la liste des courses.`)
  }

  const handleAddQuickItem = (e) => {
    e.preventDefault()
    const cleanName = quickInput.trim()
    if (!cleanName) return

    const resolvedCategory =
      typeInput.trim() || inferShoppingCategory(cleanName)

    saveShoppingList([
      ...items,
      {
        id: Date.now(),
        name: cleanName,
        category: resolvedCategory,
        quantity: '1 unité',
        checked: false,
      },
    ])
    setQuickInput('')
    setTypeInput('')
    showToast(`« ${cleanName} » (${resolvedCategory}) ajouté à la liste !`)
  }

  return (
    <AppShell activeTab="courses" onNavigate={onNavigate} onLogout={onLogout}>
      <div className="mp-lc-content">
        <div className="mp-lc-top-bar">
          <div>
            <h1 className="mp-lc-title">Liste des courses</h1>
            <p className="mp-lc-subtitle">
              Générez à partir de vos menus hebdomadaires
            </p>
          </div>
        </div>

        <section className="mp-lc-progress-card">
          <div className="mp-lc-progress-header">
            <span className="mp-lc-progress-label">
              Progression de vos courses
            </span>
            <span className="mp-lc-progress-value">{progressPercent}%</span>
          </div>

          <div className="mp-lc-progress-track">
            <div
              className="mp-lc-progress-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <form className="mp-lc-quick-form" onSubmit={handleAddQuickItem}>
            <input
              type="text"
              className="mp-lc-quick-input"
              placeholder="Ajouter un article rapide (ex: pommes)..."
              value={quickInput}
              onChange={(e) => setQuickInput(e.target.value)}
            />
            <input
              type="text"
              list="mp-lc-type-suggestions"
              className="mp-lc-type-input"
              placeholder={
                autoDetectedType
                  ? `Type auto : ${autoDetectedType}`
                  : 'Taper son type (optionnel)...'
              }
              value={typeInput}
              onChange={(e) => setTypeInput(e.target.value)}
              aria-label="Type de l'article"
            />
            <datalist id="mp-lc-type-suggestions">
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
            <button type="submit" className="mp-lc-add-btn">
              + Ajouter
            </button>
          </form>
        </section>

        <div className="mp-lc-filters">
          <button
            type="button"
            className={`mp-lc-filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            Tous ({totalCount})
          </button>
          <button
            type="button"
            className={`mp-lc-filter-btn ${
              filter === 'to_buy' ? 'active' : ''
            }`}
            onClick={() => setFilter('to_buy')}
          >
            A acheter ({toBuyCount})
          </button>
          <button
            type="button"
            className={`mp-lc-filter-btn ${
              filter === 'bought' ? 'active' : ''
            }`}
            onClick={() => setFilter('bought')}
          >
            Déjà achetés ({boughtCount})
          </button>
        </div>

        <div className="mp-lc-grid">
          {filteredItems.map((item) => {
            const catOptions = CATEGORIES.includes(item.category)
              ? CATEGORIES
              : [item.category, ...CATEGORIES]

            return (
              <label key={item.id} className="mp-lc-item-card">
                <div className="mp-lc-item-left">
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => toggleItem(item.id)}
                  />
                  <span className="mp-lc-custom-check" />
                  <span className="mp-lc-item-name">{item.name}</span>
                </div>

                <div
                  className="mp-lc-item-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  <select
                    className="mp-lc-category-pill mp-lc-category-select"
                    value={item.category}
                    aria-label={`Catégorie de ${item.name}`}
                    onChange={(e) =>
                      handleCategoryChange(item.id, e.target.value)
                    }
                  >
                    {catOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className="mp-lc-delete-btn"
                    onClick={(e) => handleDeleteItem(e, item.id, item.name)}
                    aria-label={`Supprimer ${item.name}`}
                    title="Supprimer cet article"
                  >
                    ✕
                  </button>
                </div>
              </label>
            )
          })}
        </div>
      </div>

    </AppShell>
  )
}
