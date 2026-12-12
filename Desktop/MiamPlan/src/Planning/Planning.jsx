import React, { useEffect, useMemo, useRef, useState } from 'react'
import AppShell from '../layouts/AppShell'
import { useToast } from '../components/common/ToastContext'
import './Planning.css'

import mtewemImg from './Mtewem.png'
import deleteTrashIcon from './Rectangle 8130.png'
import { RECIPE_PLACEHOLDER_IMAGE } from '../data/recipeImage'
import {
  addNotification,
  consumePendingPlanRecipes,
  getPendingPlanRecipes,
  deletePlanningHistoryEntry,
  getPlanningHistory,
  getCurrentPlanning,
  saveCurrentPlanning,
  getStoredRecipes,
  setPendingPlanRecipe,
  getActiveFamilyWorkspace,
  savePlanningToHistory,
  useAppStore,
} from '../data/appStore'

const MAX_ITEMS_PER_SLOT = 3
const DEFAULT_COURSE_TAGS = ['Entrée', 'Plat', 'Dessert']

function resolveRecipeImage(recipe = {}) {
  const raw = recipe.image || recipe.img || ''
  if (!raw) return RECIPE_PLACEHOLDER_IMAGE
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw
  const filename = String(raw).split(/[?#]/)[0].split('/').pop()
  if (/^photo_\d+\.(jpg|jpeg|png|webp)$/i.test(filename)) return `/recipes/${filename}`
  if (String(raw).startsWith('/')) return raw
  return `/${String(raw).replace(/^\.\//, '')}`
}

const DAYS = [
  'Dimanche',
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
]

const SLOTS = [
  { key: 'dejeuner', label: 'Déjeuner' },
  { key: 'dinner', label: 'Dîner' },
]

function normalizeCourseCategory(value = '') {
  const key = String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
  if (['entree', 'entrees'].includes(key)) return 'Entrée'
  if (['plat', 'plats'].includes(key)) return 'Plat'
  if (['dessert', 'desserts'].includes(key)) return 'Dessert'
  return ''
}

function buildCoursePool(courseTag, onlyVegetarian) {
  const allRecipes = getStoredRecipes()
  const isVeg = (r) =>
    r.category === 'Végétarien' ||
    (r.tags || []).some((t) => /v[eé]g[eé]tarien|vegan/i.test(t))

  // Ne jamais remplacer une entrée par un plat ou un dessert (et inversement).
  return allRecipes
    .filter((recipe) => normalizeCourseCategory(recipe.category) === courseTag)
    .filter((recipe) => !onlyVegetarian || isVeg(recipe))
    .map((recipe) => ({
      tag: courseTag,
      title: recipe.title || recipe.name,
      img: resolveRecipeImage(recipe),
      vegetarian: isVeg(recipe),
      recipeId: recipe.id,
      category: courseTag,
    }))
    .filter((recipe) => recipe.title)
}

function collectRecentTitles(mealsObj) {
  const titles = new Set()
  DAYS.forEach((day) => {
    ;['dejeuner', 'dinner'].forEach((slot) => {
      const list = mealsObj?.[day]?.[slot]
      if (Array.isArray(list)) {
        list.forEach((item) => {
          if (item?.title) titles.add(item.title)
        })
      } else if (list?.title) {
        titles.add(list.title)
      }
    })
  })
  return titles
}

function pickCandidate(pool, recentTitles, avoidRecent, excludeTitle = null) {
  let candidates = pool.filter((m) => m.title !== excludeTitle)
  if (candidates.length === 0) candidates = pool

  if (avoidRecent && recentTitles.size > 0) {
    const fresh = candidates.filter((m) => !recentTitles.has(m.title))
    if (fresh.length > 0) {
      candidates = fresh
    }
  }

  return candidates[Math.floor(Math.random() * candidates.length)] || pool[0]
}

function getSelectedCourseTags(opts) {
  const tags = []
  if (opts.entree) tags.push('Entrée')
  if (opts.plat) tags.push('Plat')
  if (opts.dessert) tags.push('Dessert')
  return tags.length > 0 ? tags : ['Entrée', 'Plat', 'Dessert']
}

function buildEmptyWeekMeals() {
  const empty = {}
  DAYS.forEach((day) => {
    empty[day] = { dejeuner: [], dinner: [] }
  })
  return empty
}

const ROULETTE_DURATION_MS = 5000
function buildWeekMeals(opts, existingMeals = {}, lockedSlots = {}, avoidRecent = false, randomize = false) {
  const courseTags = getSelectedCourseTags(opts)
  const recentTitles = avoidRecent ? collectRecentTitles(existingMeals) : new Set()
  const usedInRun = new Set()
  const next = {}

  DAYS.forEach((day, dIdx) => {
    next[day] = {}
    ;['dejeuner', 'dinner'].forEach((slot, sIdx) => {
      const existingList = Array.isArray(existingMeals?.[day]?.[slot])
        ? existingMeals[day][slot]
        : []

      next[day][slot] = courseTags.map((courseTag, cIdx) => {
        const lockKey = `random-${day}-${slot}-${courseTag}`
        const lockedMatch = existingList.find((x) => x.tag === courseTag)
        if (lockedSlots[lockKey] && lockedMatch) {
          return { ...lockedMatch }
        }

        const pool = buildCoursePool(courseTag, false)
        if (pool.length === 0) return null
        if (!randomize && !avoidRecent) {
          const item = pool[(dIdx * 3 + sIdx * 2 + cIdx) % pool.length]
          return { ...item, tag: courseTag }
        }

        const combinedRecent = new Set([...recentTitles, ...usedInRun])
        const chosen = pickCandidate(
          pool,
          combinedRecent,
          true,
          lockedMatch?.title
        )
        if (!chosen) return null
        usedInRun.add(chosen.title)
        return { ...chosen, tag: courseTag }
      }).filter(Boolean)
    })
  })

  return next
}

const EMPTY_RECIPE_FORM = {
  nom: '',
  imagePreview: '',
  types: [],
  temps: '30',
  calories: '420 kcal',
  regimes: [],
  allergies: [],
  methode:
    '1- Préchauffez le four à 180 °C\n2- Mélangez les ingrédients principaux\n3- Servez chaud',
  ingredients: [{ id: 1, qty: '200', unit: 'g', name: 'Ingrédient principal' }],
  rating: 0,
  commentaire: '',
}

function RefreshSmallIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <polyline points="21 3 21 9 15 9" />
    </svg>
  )
}

function LunchIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
      <path d="M7 2v20" />
      <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
    </svg>
  )
}

function DinnerIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  )
}

function ShareIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  )
}

function PrintIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="6 9 6 2 18 2 18 9" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="8" />
    </svg>
  )
}

export default function Planning({ onNavigate, onLogout, initialHistoryOpen = false } = {}) {
  useAppStore()
  const familyWorkspace = getActiveFamilyWorkspace()
  const planningHistory = getPlanningHistory()
  const pendingPlanRecipes = getPendingPlanRecipes()
  // Si le planning courant n'existe pas encore, reprendre le dernier menu sauvegardé.
  const savedCurrentPlan = getCurrentPlanning() || planningHistory[0] || null

  const [mode, setMode] = useState(() => getPendingPlanRecipes().length ? 'manuel' : 'aleatoire')
  const [options, setOptions] = useState({
    entree: true,
    plat: true,
    dessert: true,
    vegetarien: false,
  })
  const [avoidRecent, setAvoidRecent] = useState(false)
  const [lockedItems, setLockedItems] = useState({})
  const [menuValidated, setMenuValidated] = useState(false)
  const [hasGeneratedMenu, setHasGeneratedMenu] = useState(() => {
    const snapshot = getCurrentPlanning() || getPlanningHistory()[0] || null
    const hasMeals = (value) => value && Object.values(value).some((day) => day && Object.values(day).some((slot) => Array.isArray(slot) ? slot.length > 0 : Boolean(slot)))
    return Boolean(familyWorkspace?.planning?.length || hasMeals(snapshot?.meals) || hasMeals(snapshot?.manualMeals))
  })
  const [duplicateMenuKey, setDuplicateMenuKey] = useState(null)
  const [spinningCourseKey, setSpinningCourseKey] = useState('')
  const [selectedPlanningRecipe, setSelectedPlanningRecipe] = useState(null)

  const [meals, setMeals] = useState(() => {
    if (savedCurrentPlan?.meals) return savedCurrentPlan.meals
    const empty = buildEmptyWeekMeals()
    if (!familyWorkspace?.planning?.length) return empty
    const catalog = getStoredRecipes()
    const toMeal = (title) => {
      const recipe = catalog.find((item) => item.title.toLowerCase() === String(title || '').toLowerCase())
      return recipe ? { ...recipe, tag: recipe.category || 'Plat' } : { id: `family-${title}`, title, tag: 'Plat' }
    }
    familyWorkspace.planning.forEach((row) => {
      empty[row.day] = {
        dejeuner: row.dejeuner ? [toMeal(row.dejeuner)] : [],
        dinner: row.dinner ? [toMeal(row.dinner)] : [],
      }
    })
    return empty
  })
  const [manualMeals, setManualMeals] = useState(() => savedCurrentPlan?.manualMeals || {})

  const [targetSlot, setTargetSlot] = useState(null)
  const [showAddRecipe, setShowAddRecipe] = useState(false)
  const [showAddChoice, setShowAddChoice] = useState(false)
  const [showCatalogPicker, setShowCatalogPicker] = useState(false)
  const [catalogSearch, setCatalogSearch] = useState('')
  const [recipeForm, setRecipeForm] = useState(EMPTY_RECIPE_FORM)

  const { showToast: pushToast } = useToast()
  const [weekLabel, setWeekLabel] = useState(() => savedCurrentPlan?.weekLabel || 'Semaine du 20 - 26 Novembre 2026')
  const [isEditingWeek, setIsEditingWeek] = useState(false)
  const [weekDraft, setWeekDraft] = useState('Semaine du 20 - 26 Novembre 2026')

  // Loading & confirmation & history states
  const [loadingText, setLoadingText] = useState('')
  const [confirmValidateOpen, setConfirmValidateOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(initialHistoryOpen)

  // État de la roulette verticale unique (5 secondes exactes, bas vers haut)
  const [roulette, setRoulette] = useState({
    status: 'idle', // 'idle' | 'spinning' | 'done'
    targetInfo: null,
    winner: null,
    reelImages: [],
    moving: false,
  })
  const spinTimerRef = useRef(null)
  const spinRafRef = useRef(null)
  const spinIntervalRef = useRef(null)

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current)
      if (spinRafRef.current) window.cancelAnimationFrame(spinRafRef.current)
      if (spinIntervalRef.current) window.clearInterval(spinIntervalRef.current)
    }
  }, [])

  // Une recette envoyée depuis sa fiche ouvre automatiquement le planning manuel.
  useEffect(() => {
    if (pendingPlanRecipes.length > 0) {
      setMode('manuel')
      setMenuValidated(false)
    }
  }, [pendingPlanRecipes.length])

  // Les recettes ajoutées depuis le catalogue restent en attente jusqu'au choix
  // explicite d'un jour et d'un repas dans le planning manuel.


  const showToast = (msg, type = 'success') => pushToast(msg, type)

  useEffect(() => {
    saveCurrentPlanning(buildSnapshot(menuValidated))
  }, [meals, manualMeals, weekLabel, mode, menuValidated])


  // Point 4 : Dans les options, je peux seulement cocher les éléments souhaités (sans régénérer automatiquement)
  const toggleOption = (key) => {
    setMenuValidated(false)
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const toggleAvoidRecent = () => {
    setAvoidRecent((prev) => !prev)
  }

  const toggleLock = (lockKey) => {
    setLockedItems((prev) => ({
      ...prev,
      [lockKey]: !prev[lockKey],
    }))
  }

  const startEditingWeek = () => {
    setWeekDraft(weekLabel)
    setIsEditingWeek(true)
  }

  const commitWeekLabel = () => {
    const cleaned = weekDraft.trim()
    if (cleaned) {
      setWeekLabel(cleaned)
      setMenuValidated(false)
    }
    setIsEditingWeek(false)
  }

  const handleWeekKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitWeekLabel()
    } else if (e.key === 'Escape') {
      setIsEditingWeek(false)
    }
  }

  const shiftWeek = (direction) => {
    const match = weekLabel.match(
      /^(.*?)\s*(\d{1,2})\s*-\s*(\d{1,2})\s+([A-Za-zÀ-ÿ]+)\s+(\d{4})$/
    )
    if (!match) {
      startEditingWeek()
      return
    }

    const [, prefix, startDayStr, endDayStr, monthName, yearStr] = match
    const startDay = parseInt(startDayStr, 10)
    const endDay = parseInt(endDayStr, 10)
    const delta = direction * 7

    const nextStart = Math.max(1, Math.min(31, startDay + delta))
    const nextEnd = Math.max(1, Math.min(31, endDay + delta))

    setWeekLabel(
      `${prefix} ${nextStart} - ${nextEnd} ${monthName} ${yearStr}`.trim()
    )
    setMenuValidated(false)
  }

  const replaceCourseItem = (day, slot, courseTag, currentTitle) => {
    const lockKey = `random-${day}-${slot}-${courseTag}`
    if (lockedItems[lockKey]) {
      showToast('Ce plat est verrouillé.')
      return
    }
    if (roulette.status === 'spinning') return

    setMenuValidated(false)
    const pool = buildCoursePool(courseTag, false)
    if (pool.length === 0) {
      showToast(`Aucune recette disponible dans la catégorie ${courseTag}.`)
      return
    }
    const targetKey = `${day}-${slot}-${courseTag}`
    const pickAndSet = (exclude = currentTitle) => {
      setMeals((prev) => {
        const recentTitles = avoidRecent ? collectRecentTitles(prev) : new Set()
        const pick = pickCandidate(pool, recentTitles, avoidRecent, exclude)
        const currentList = Array.isArray(prev[day]?.[slot]) ? prev[day][slot] : []
        return {
          ...prev,
          [day]: {
            ...prev[day],
            [slot]: currentList.map((item) =>
              item.tag === courseTag ? { ...pick } : item
            ),
          },
        }
      })
    }

    // Mini-roulette rapide uniquement sur la recette demandée.
    setSpinningCourseKey(targetKey)
    let elapsed = 0
    if (spinIntervalRef.current) window.clearInterval(spinIntervalRef.current)
    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current)
    spinIntervalRef.current = window.setInterval(() => {
      pickAndSet(null)
      elapsed += 65
      if (elapsed >= 780) {
        window.clearInterval(spinIntervalRef.current)
        spinIntervalRef.current = null
        pickAndSet(currentTitle)
        setSpinningCourseKey('')
        showToast('Recette remplacée !')
      }
    }, 65)
  }

  const isSpinning = roulette.status === 'spinning'

  const clearSpinAnimations = () => {
    if (spinTimerRef.current) {
      window.clearTimeout(spinTimerRef.current)
      spinTimerRef.current = null
    }
    if (spinRafRef.current) {
      window.cancelAnimationFrame(spinRafRef.current)
      spinRafRef.current = null
    }
    if (spinIntervalRef.current) {
      window.clearInterval(spinIntervalRef.current)
      spinIntervalRef.current = null
    }
  }

  // Tirage de toute la semaine : toutes les cases défilent pendant exactement 5 secondes.
  const regenerateAll = () => {
    if (roulette.status === 'spinning') return
    clearSpinAnimations()
    setMenuValidated(false)
    setHasGeneratedMenu(true)

    const emptyWeek = buildEmptyWeekMeals()
    const makeRandomWeek = (existing = emptyWeek) =>
      buildWeekMeals(options, existing, lockedItems, avoidRecent, true)

    setRoulette({
      status: 'spinning',
      targetInfo: { day: 'Toute la semaine', slotLabel: 'Déjeuner et dîner', courseTag: 'Entrée · Plat · Dessert' },
      winner: null,
      reelImages: [],
      moving: true,
    })

    // 4 changements par seconde dans toutes les cases du planning.
    spinIntervalRef.current = window.setInterval(() => {
      setMeals(makeRandomWeek(meals))
    }, 120)

    spinTimerRef.current = window.setTimeout(() => {
      if (spinIntervalRef.current) {
        window.clearInterval(spinIntervalRef.current)
        spinIntervalRef.current = null
      }
      setMeals(makeRandomWeek(meals))
      setRoulette({
        status: 'done',
        targetInfo: { day: 'Toute la semaine', slotLabel: 'Déjeuner et dîner', courseTag: 'Menu complet' },
        winner: null,
        reelImages: [],
        moving: false,
      })
      showToast('Votre menu de la semaine est prêt !')
    }, ROULETTE_DURATION_MS)
  }

  const handleResetPlanning = () => {
    if (roulette.status === 'spinning') return
    clearSpinAnimations()
    setMeals(buildEmptyWeekMeals())
    setHasGeneratedMenu(false)
    setMenuValidated(false)
    setRoulette({
      status: 'idle',
      targetInfo: null,
      winner: null,
      reelImages: [],
      moving: false,
    })
    showToast('Planning réinitialisé.')
  }

  const buildSnapshot = (validatedFlag) => ({
    weekLabel,
    mode,
    validated: validatedFlag,
    meals,
    manualMeals,
  })

  // Point 4 : Le bouton doit valider avec une confirmation
  const handleConfirmValidateMenu = () => {
    setConfirmValidateOpen(false)
    setMenuValidated(true)
    setDuplicateMenuKey(null)
    savePlanningToHistory(buildSnapshot(true))
    addNotification({
      title: 'Planning validé',
      detail: `Votre menu « ${weekLabel} » a été validé et ajouté à l’historique.`,
    })
    showToast('Menu validé avec succès !')
  }

  // Point 4 : Quand je clique sur « Sauvegarder », afficher un chargement puis terminer directement l'enregistrement
  const handleSavePlanning = () => {
    const snapshot = buildSnapshot(menuValidated)
    // Sauvegarder à la fois le planning courant et une copie dans l'historique.
    saveCurrentPlanning(snapshot)
    savePlanningToHistory(snapshot)
    setHasGeneratedMenu(true)
    showToast('Planning sauvegardé. Vous le retrouverez à votre prochaine visite !')
  }

  const handleLoadHistory = (entry) => {
    setWeekLabel(entry.weekLabel)
    setMode(entry.mode || 'aleatoire')
    setMenuValidated(Boolean(entry.validated))
    if (entry.meals) setMeals(entry.meals)
    if (entry.manualMeals) setManualMeals(entry.manualMeals)
    saveCurrentPlanning({ weekLabel: entry.weekLabel, mode: entry.mode || 'aleatoire', validated: Boolean(entry.validated), meals: entry.meals || buildEmptyWeekMeals(), manualMeals: entry.manualMeals || {} })
    setHasGeneratedMenu(true)
    setHistoryOpen(false)
    showToast(`Planning « ${entry.weekLabel} » chargé.`)
  }

  const openAddRecipeForSlot = (day, slot) => {
    const existingList = manualMeals[day]?.[slot] || []
    const pendingRecipes = consumePendingPlanRecipes()
    setDuplicateMenuKey(null)

    if (pendingRecipes.length) {
      const available = Math.max(0, MAX_ITEMS_PER_SLOT - existingList.length)
      const selected = pendingRecipes.slice(0, available)
      const toManualMeal = (recipe, index) => ({
        id: `${Date.now()}-${index}-${recipe.id || 'recipe'}`,
        recipeId: recipe.id,
        tag: normalizeCourseCategory(recipe.category) || 'Plat',
        title: recipe.title || recipe.name || 'Recette',
        img: resolveRecipeImage(recipe),
        temps: String((Number(recipe.prepTime) || 0) + (Number(recipe.cookTime) || 0) || recipe.duration || 30),
        calories: recipe.calories ? `${recipe.calories} kcal` : '',
        regimes: recipe.tags || [],
        allergies: [],
        methode: Array.isArray(recipe.steps) ? recipe.steps.map((step, i) => `${i + 1}- ${step}`).join('\n') : '',
        ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients.map((ingredient, i) => ({
          id: i + 1,
          qty: String(ingredient.quantity || ''),
          unit: ingredient.unit || '',
          name: ingredient.name || ingredient,
        })) : [],
        rating: Number(recipe.rating) || 0,
        commentaire: '',
      })
      if (selected.length) {
        setMenuValidated(false)
        setManualMeals((prev) => ({
          ...prev,
          [day]: {
            ...(prev[day] || {}),
            [slot]: [...existingList, ...selected.map(toManualMeal)],
          },
        }))
      }
      if (selected.length < pendingRecipes.length) {
        pendingRecipes.slice(selected.length).forEach((recipe) => setPendingPlanRecipe(recipe))
      }
      showToast(selected.length
        ? `${selected.length} recette(s) ajoutée(s) pour ${day} – ${slot === 'dejeuner' ? 'Déjeuner' : 'Dîner'}.`
        : 'Ce créneau contient déjà le nombre maximum de recettes.')
      return
    }

    setTargetSlot({ day, slot, editItemId: null })
    setShowAddChoice(true)
  }

  const startNewRecipe = () => {
    const existingList = manualMeals[targetSlot?.day]?.[targetSlot?.slot] || []
    const suggestedTag = DEFAULT_COURSE_TAGS[existingList.length] || 'Plat'
    setShowAddChoice(false)
    setRecipeForm({ ...EMPTY_RECIPE_FORM, types: [suggestedTag] })
    setShowAddRecipe(true)
  }

  const addCatalogRecipeToSlot = (recipe) => {
    if (!targetSlot) return
    const { day, slot } = targetSlot
    const existingList = manualMeals[day]?.[slot] || []
    if (existingList.length >= MAX_ITEMS_PER_SLOT) {
      showToast('Ce créneau contient déjà le nombre maximum de recettes.')
      setShowCatalogPicker(false)
      return
    }
    const item = {
      id: `${Date.now()}-${recipe.id || 'catalog'}`,
      recipeId: recipe.id,
      tag: normalizeCourseCategory(recipe.category) || 'Plat',
      title: recipe.title || recipe.name || 'Recette',
      img: resolveRecipeImage(recipe),
      temps: String((Number(recipe.prepTime) || 0) + (Number(recipe.cookTime) || 0) || recipe.duration || 30),
      calories: recipe.calories ? `${recipe.calories} kcal` : '',
      regimes: recipe.tags || [],
      allergies: [],
      methode: Array.isArray(recipe.steps) ? recipe.steps.map((step, i) => `${i + 1}- ${step}`).join('\\n') : '',
      ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients.map((ingredient, i) => ({
        id: i + 1, qty: String(ingredient.quantity || ''), unit: ingredient.unit || '',
        name: ingredient.name || ingredient,
      })) : [],
      rating: Number(recipe.rating) || 0,
      commentaire: '',
    }
    setMenuValidated(false)
    setManualMeals((prev) => ({ ...prev, [day]: { ...(prev[day] || {}), [slot]: [...(prev[day]?.[slot] || []), item] } }))
    setShowCatalogPicker(false)
    setShowAddChoice(false)
    setTargetSlot(null)
    showToast(`« ${item.title} » ajoutée au planning.`)
  }

  const openEditRecipeItem = (day, slot, item) => {
    setDuplicateMenuKey(null)
    setTargetSlot({ day, slot, editItemId: item.id })
    setRecipeForm({
      ...EMPTY_RECIPE_FORM,
      nom: item.title || '',
      imagePreview: item.img || '',
      types: item.tag ? [item.tag] : ['Plat'],
      temps: item.temps || '30',
      calories: item.calories || '420 kcal',
      regimes: item.regimes || [],
      allergies: item.allergies || [],
      methode: item.methode || EMPTY_RECIPE_FORM.methode,
      ingredients: item.ingredients || EMPTY_RECIPE_FORM.ingredients,
      rating: item.rating || 0,
      commentaire: item.commentaire || '',
    })
    setShowAddRecipe(true)
  }

  const handleDuplicateItemTo = (sourceItem, targetDay, targetSlotKey) => {
    setMenuValidated(false)
    setDuplicateMenuKey(null)

    if (mode === 'aleatoire') {
      const lockKey = `random-${targetDay}-${targetSlotKey}-${sourceItem.tag}`
      if (lockedItems[lockKey]) {
        showToast('La case cible est verrouillée.')
        return
      }
      setMeals((prev) => {
        const currentList = Array.isArray(prev[targetDay]?.[targetSlotKey])
          ? prev[targetDay][targetSlotKey]
          : []
        const hasTag = currentList.some((x) => x.tag === sourceItem.tag)
        const updatedList = hasTag
          ? currentList.map((x) =>
              x.tag === sourceItem.tag ? { ...sourceItem } : x
            )
          : [...currentList, { ...sourceItem }]
        return {
          ...prev,
          [targetDay]: {
            ...prev[targetDay],
            [targetSlotKey]: updatedList,
          },
        }
      })
      showToast(
        `"${sourceItem.title}" dupliqué vers ${targetDay} (${
          targetSlotKey === 'dejeuner' ? 'Déjeuner' : 'Dîner'
        }).`
      )
      return
    }

    setManualMeals((prev) => {
      const list = prev[targetDay]?.[targetSlotKey] || []
      if (list.length >= MAX_ITEMS_PER_SLOT) {
        showToast(`Maximum ${MAX_ITEMS_PER_SLOT} éléments par repas.`)
        return prev
      }
      const cloned = {
        ...sourceItem,
        id: Date.now() + Math.floor(Math.random() * 1000),
      }
      return {
        ...prev,
        [targetDay]: {
          ...(prev[targetDay] || {}),
          [targetSlotKey]: [...list, cloned],
        },
      }
    })
    showToast(
      `"${sourceItem.title}" dupliqué vers ${targetDay} (${
        targetSlotKey === 'dejeuner' ? 'Déjeuner' : 'Dîner'
      }).`
    )
  }

  const toggleArrayField = (field, value) => {
    setRecipeForm((prev) => {
      const exists = prev[field].includes(value)
      return {
        ...prev,
        [field]: exists
          ? prev[field].filter((item) => item !== value)
          : [...prev[field], value],
      }
    })
  }

  const handleImageFile = (file) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () =>
      setRecipeForm((prev) => ({ ...prev, imagePreview: reader.result }))
    reader.readAsDataURL(file)
  }

  const handleAddIngredientRow = () => {
    setRecipeForm((prev) => ({
      ...prev,
      ingredients: [
        ...prev.ingredients,
        { id: Date.now(), qty: '100', unit: 'g', name: '' },
      ],
    }))
  }

  const handleIngredientChange = (id, key, val) => {
    setRecipeForm((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((ing) =>
        ing.id === id ? { ...ing, [key]: val } : ing
      ),
    }))
  }

  const handleDeleteIngredient = (id) => {
    setRecipeForm((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((ing) => ing.id !== id),
    }))
  }

  const handleSaveRecipe = (e) => {
    e.preventDefault()
    if (!targetSlot) return

    const { day, slot, editItemId } = targetSlot
    const existingList = manualMeals[day]?.[slot] || []
    const cleanTitle = recipeForm.nom.trim() || 'Nouvelle recette'
    const chosenTag =
      recipeForm.types[0] || DEFAULT_COURSE_TAGS[existingList.length] || 'Plat'
    const chosenImg = recipeForm.imagePreview || mtewemImg

    const payload = {
      tag: chosenTag,
      title: cleanTitle,
      img: chosenImg,
      temps: recipeForm.temps,
      calories: recipeForm.calories,
      regimes: recipeForm.regimes,
      allergies: recipeForm.allergies,
      methode: recipeForm.methode,
      ingredients: recipeForm.ingredients,
      rating: recipeForm.rating,
      commentaire: recipeForm.commentaire,
    }

    setLoadingText('Mise à jour du planning en cours…')
    window.setTimeout(() => {
      setMenuValidated(false)

      if (editItemId) {
        setManualMeals((prev) => {
          const list = prev[day]?.[slot] || []
          return {
            ...prev,
            [day]: {
              ...(prev[day] || {}),
              [slot]: list.map((item) =>
                item.id === editItemId ? { ...item, ...payload } : item
              ),
            },
          }
        })
      } else {
        if (existingList.length < MAX_ITEMS_PER_SLOT) {
          setManualMeals((prev) => ({
            ...prev,
            [day]: {
              ...(prev[day] || {}),
              [slot]: [...existingList, { id: Date.now(), ...payload }],
            },
          }))
        }
      }

      setLoadingText('')
      setShowAddRecipe(false)
      setTargetSlot(null)
      showToast(`« ${cleanTitle} » ajouté au planning (${day}).`)
    }, 500)
  }

  const handleCancelRecipe = () => {
    setShowAddRecipe(false)
    setShowAddChoice(false)
    setShowCatalogPicker(false)
    setTargetSlot(null)
  }

  const handleRemoveManualMealItem = (day, slot, itemId) => {
    const lockKey = `manual-${itemId}`
    if (lockedItems[lockKey]) {
      showToast('Ce plat est verrouillé.')
      return
    }

    setMenuValidated(false)
    setManualMeals((prev) => {
      const existingList = prev[day]?.[slot] || []
      const filtered = existingList.filter((item) => item.id !== itemId)
      const updatedDay = { ...(prev[day] || {}) }
      if (filtered.length > 0) {
        updatedDay[slot] = filtered
      } else {
        delete updatedDay[slot]
      }
      return {
        ...prev,
        [day]: updatedDay,
      }
    })
  }

  const handleSharePlanning = async () => {
    const summaryLines = DAYS.map((day) => {
      if (mode === 'aleatoire') {
        const dList = (meals[day]?.dejeuner || [])
          .map((m) => `${m.tag}: ${m.title}`)
          .join(', ')
        const nList = (meals[day]?.dinner || [])
          .map((m) => `${m.tag}: ${m.title}`)
          .join(', ')
        return `${day}: Déjeuner (${dList || '-'}) | Dîner (${nList || '-'})`
      }
      const dList =
        (manualMeals[day]?.dejeuner || [])
          .map((m) => `${m.tag}: ${m.title}`)
          .join(', ') || '-'
      const nList =
        (manualMeals[day]?.dinner || [])
          .map((m) => `${m.tag}: ${m.title}`)
          .join(', ') || '-'
      return `${day}: Déjeuner [${dList}] | Dîner [${nList}]`
    })

    const shareText = `Planning Hebdomadaire (${weekLabel}) - MiamPlan:\n${summaryLines.join('\n')}`
    const shareId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
    const snapshot = buildSnapshot(menuValidated)
    try {
      const saved = JSON.parse(localStorage.getItem('miamplan_public_menus_v1') || '{}')
      saved[shareId] = { snapshot, createdAt: new Date().toISOString() }
      localStorage.setItem('miamplan_public_menus_v1', JSON.stringify(saved))
      const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ snapshot, createdAt: new Date().toISOString() })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
      const shareUrl = `${window.location.origin}/menu/partage/${shareId}?data=${payload}`
      if (navigator.share) {
        try {
          await navigator.share({ title: `Menu MiamPlan - ${weekLabel}`, text: shareText, url: shareUrl })
          showToast('Lien public du menu prêt à partager !')
          return
        } catch (err) { if (err?.name === 'AbortError') return }
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl)
        showToast('Lien public copié dans le presse-papiers !')
      } else {
        window.prompt('Copiez le lien public de votre menu :', shareUrl)
        showToast('Lien public du menu créé.')
      }
    } catch {
      showToast('Impossible de créer le lien de partage.')
    }
  }

  const renderDuplicatePopover = (menuKey, sourceItem) => {
    if (duplicateMenuKey !== menuKey) return null

    return (
      <div
        className="mp-plan-dup-popover mp-plan-no-print"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mp-plan-dup-title">Dupliquer vers :</div>
        <div className="mp-plan-dup-grid">
          {DAYS.map((targetDay) => (
            <div key={targetDay} className="mp-plan-dup-day">
              <span className="mp-plan-dup-day-name">
                {targetDay.slice(0, 3)}
              </span>
              {SLOTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  className="mp-plan-dup-target-btn"
                  onClick={() =>
                    handleDuplicateItemTo(sourceItem, targetDay, s.key)
                  }
                >
                  {s.key === 'dejeuner' ? 'Déj' : 'Din'}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    )
  }

  const renderSlotContent = (day, slotKey) => {
    if (mode === 'aleatoire') {
      const courseList = Array.isArray(meals[day]?.[slotKey])
        ? meals[day][slotKey]
        : []

      return (
        <div className="mp-plan-manual-stack">
          {courseList.length === 0
            ? DEFAULT_COURSE_TAGS.map((tag) => (
                <div key={`${day}-${slotKey}-empty-${tag}`} className="mp-plan-empty-meal-card" aria-label={`${tag} à sélectionner`}>
                  <span className="mp-plan-meal-badge">{tag}</span>
                  <span className="mp-plan-empty-meal-icon">＋</span>
                </div>
              ))
            : courseList.map((item) => {
            const lockKey = `random-${day}-${slotKey}-${item.tag}`
            const isLocked = Boolean(lockedItems[lockKey])
            const menuKey = `dup-random-${day}-${slotKey}-${item.tag}`

            return (
              <div key={`${day}-${slotKey}-${item.tag}`} className={`mp-plan-meal-card mp-plan-clickable-recipe ${spinningCourseKey === `${day}-${slotKey}-${item.tag}` ? "is-course-spinning" : ""}`} role="button" tabIndex={0} onClick={() => setSelectedPlanningRecipe(getStoredRecipes().find((r) => String(r.id) === String(item.recipeId)) || item)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedPlanningRecipe(getStoredRecipes().find((r) => String(r.id) === String(item.recipeId)) || item) } }}>
                <div className="mp-plan-img-wrap">
                  <span className="mp-plan-meal-badge">{item.tag}</span>
                  <button
                    type="button"
                    className={`mp-plan-lock-badge mp-plan-no-print ${
                      isLocked ? 'locked' : ''
                    }`}
                    onClick={(e) => { e.stopPropagation(); toggleLock(lockKey) }}
                    title={
                      isLocked ? 'Déverrouiller ce plat' : 'Verrouiller ce plat'
                    }
                  >
                    {isLocked ? '🔒' : '🔓'}
                  </button>
                  <img
                    src={resolveRecipeImage(item)} onError={(event) => { event.currentTarget.src = RECIPE_PLACEHOLDER_IMAGE }}
                    alt={item.title}
                    className={`mp-plan-meal-img ${(isSpinning || spinningCourseKey === `${day}-${slotKey}-${item.tag}`) ? "mp-plan-meal-img-spinning" : ""}`}
                  />
                </div>

                <div className="mp-plan-meal-footer">
                  <span className="mp-plan-meal-name" title={item.title}>
                    {item.title}
                  </span>
                  <div className="mp-plan-card-actions mp-plan-no-print">
                    <button
                      type="button"
                      className="mp-plan-refresh-btn"
                      onClick={(e) => { e.stopPropagation(); setDuplicateMenuKey((curr) =>
                          curr === menuKey ? null : menuKey
                        ) }}
                      title="Dupliquer ce plat"
                    >
                      ⧉
                    </button>
                    <button
                      type="button"
                      className="mp-plan-refresh-btn"
                      onClick={(e) => { e.stopPropagation(); replaceCourseItem(day, slotKey, item.tag, item.title) }}
                      title="Changer ce repas"
                    >
                      <RefreshSmallIcon />
                    </button>
                  </div>
                </div>
                {renderDuplicatePopover(menuKey, item)}
              </div>
            )
          })}
        </div>
      )
    }

    const manualList = [...(manualMeals[day]?.[slotKey] || [])].sort((a, b) => {
      const order = { 'Entrée': 0, 'Plat': 1, 'Dessert': 2 }
      return (order[a.tag] ?? 3) - (order[b.tag] ?? 3)
    })
    const canAddMore = manualList.length < MAX_ITEMS_PER_SLOT

    return (
      <div className="mp-plan-manual-stack">
        {manualList.map((manualItem) => {
          const lockKey = `manual-${manualItem.id}`
          const isLocked = Boolean(lockedItems[lockKey])
          const menuKey = `dup-manual-${manualItem.id}`

          return (
            <div key={manualItem.id} className="mp-plan-meal-card mp-plan-clickable-recipe" role="button" tabIndex={0} onClick={() => setSelectedPlanningRecipe(getStoredRecipes().find((r) => String(r.id) === String(manualItem.recipeId || manualItem.id)) || manualItem)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedPlanningRecipe(getStoredRecipes().find((r) => String(r.id) === String(manualItem.recipeId || manualItem.id)) || manualItem) } }}>
              <div className="mp-plan-img-wrap">
                <span className="mp-plan-meal-badge">{manualItem.tag}</span>
                <button
                  type="button"
                  className={`mp-plan-lock-badge mp-plan-no-print ${
                    isLocked ? 'locked' : ''
                  }`}
                  onClick={(e) => { e.stopPropagation(); toggleLock(lockKey) }}
                  title={
                    isLocked ? 'Déverrouiller ce plat' : 'Verrouiller ce plat'
                  }
                >
                  {isLocked ? '🔒' : '🔓'}
                </button>
                <img
                  src={resolveRecipeImage(manualItem)} onError={(event) => { event.currentTarget.src = RECIPE_PLACEHOLDER_IMAGE }}
                  alt={manualItem.title}
                  className={`mp-plan-meal-img ${isSpinning ? "mp-plan-meal-img-spinning" : ""}`}
                />
              </div>

              <div className="mp-plan-meal-footer">
                <span className="mp-plan-meal-name">{manualItem.title}</span>
                <div className="mp-plan-card-actions mp-plan-no-print">
                  <button
                    type="button"
                    className="mp-plan-refresh-btn"
                    onClick={(e) => { e.stopPropagation(); openEditRecipeItem(day, slotKey, manualItem) }}
                    title="Modifier ce repas"
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    className="mp-plan-refresh-btn"
                    onClick={(e) => { e.stopPropagation(); setDuplicateMenuKey((curr) => curr === menuKey ? null : menuKey) }}
                    title="Dupliquer ce repas"
                  >
                    ⧉
                  </button>
                  <button
                    type="button"
                    className="mp-plan-refresh-btn"
                    onClick={(e) => { e.stopPropagation(); handleRemoveManualMealItem(day, slotKey, manualItem.id) }}
                    title="Retirer cet élément"
                  >
                    ✕
                  </button>
                </div>
              </div>
              {renderDuplicatePopover(menuKey, manualItem)}
            </div>
          )
        })}

        {canAddMore && (
          <button
            type="button"
            className={`mp-plan-manual-add-card mp-plan-no-print ${
              manualList.length > 0 ? 'compact' : ''
            }`}
            onClick={() => openAddRecipeForSlot(day, slotKey)}
            title={
              manualList.length === 0
                ? 'Ajouter un plat (Entrée, Plat ou Dessert)'
                : 'Ajouter un élément supplémentaire (Entrée, Plat ou Dessert)'
            }
          >
            + Ajouter
          </button>
        )}
      </div>
    )
  }

  return (
    <AppShell activeTab="planning" onNavigate={onNavigate} onLogout={onLogout}>
      <div
        className="mp-plan-content"
        onClick={() => setDuplicateMenuKey(null)}
      >
        {showAddRecipe ? (
          <div className="mp-rec-main">
            <div className="mp-rec-header">
              <div>
                <h1 className="mp-rec-title">
                  {targetSlot?.editItemId
                    ? 'Modifier la recette'
                    : 'Ajouter une recette'}
                </h1>
                <p className="mp-rec-subtitle">
                  Créez, personnalisez et cuisinez vos plats préférés
                </p>
              </div>

              <button
                type="button"
                className="mp-rec-back-btn"
                onClick={handleCancelRecipe}
              >
                ← Retour au planning
              </button>
            </div>

            <form className="mp-rec-form-grid" onSubmit={handleSaveRecipe}>
              <div className="mp-rec-left-col">
                <div
                  className="mp-rec-dropzone"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    handleImageFile(e.dataTransfer.files?.[0])
                  }}
                >
                  {recipeForm.imagePreview ? (
                    <img
                      src={recipeForm.imagePreview}
                      alt="Aperçu"
                      className="mp-rec-preview-img"
                    />
                  ) : (
                    <>
                      <div className="mp-rec-drop-icon">🖼️</div>
                      <div className="mp-rec-drop-title">
                        Glissez une image ici
                      </div>
                      <div className="mp-rec-drop-sub">
                        JPG ou PNG, 5 Mo maximum
                      </div>
                    </>
                  )}

                  <label className="mp-rec-browse-btn">
                    Parcourir
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      hidden
                      onChange={(e) => handleImageFile(e.target.files?.[0])}
                    />
                  </label>
                </div>

                <div className="mp-rec-field">
                  <label className="mp-rec-label">Méthode</label>
                  <textarea
                    className="mp-rec-textarea"
                    rows={5}
                    value={recipeForm.methode}
                    onChange={(e) =>
                      setRecipeForm((prev) => ({
                        ...prev,
                        methode: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="mp-rec-rating-box">
                  <div className="mp-rec-rating-title">Noter cette recette</div>
                  <div className="mp-rec-stars">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className={`mp-rec-star ${
                          star <= recipeForm.rating ? 'active' : ''
                        }`}
                        onClick={() =>
                          setRecipeForm((prev) => ({ ...prev, rating: star }))
                        }
                      >
                        ★
                      </button>
                    ))}
                  </div>

                  <div className="mp-rec-comment-pill">
                    <span>💬</span>
                    <input
                      type="text"
                      placeholder="Votre avis en commentaire"
                      value={recipeForm.commentaire}
                      onChange={(e) =>
                        setRecipeForm((prev) => ({
                          ...prev,
                          commentaire: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="mp-rec-right-col">
                {!targetSlot?.editItemId && (
                  <div className="mp-rec-two-cols">
                    <div className="mp-rec-field">
                      <label className="mp-rec-label">Jour du planning</label>
                      <select
                        className="mp-rec-input-pill mp-rec-short-input"
                        value={targetSlot?.day || 'Dimanche'}
                        onChange={(e) =>
                          setTargetSlot((prev) => ({
                            ...prev,
                            day: e.target.value,
                          }))
                        }
                      >
                        {DAYS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="mp-rec-field">
                      <label className="mp-rec-label">Repas</label>
                      <select
                        className="mp-rec-input-pill mp-rec-short-input"
                        value={targetSlot?.slot || 'dejeuner'}
                        onChange={(e) =>
                          setTargetSlot((prev) => ({
                            ...prev,
                            slot: e.target.value,
                          }))
                        }
                      >
                        <option value="dejeuner">Déjeuner</option>
                        <option value="dinner">Dîner</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="mp-rec-field">
                  <label className="mp-rec-label">Nom de la recette</label>
                  <input
                    type="text"
                    className="mp-rec-input-pill"
                    value={recipeForm.nom}
                    onChange={(e) =>
                      setRecipeForm((prev) => ({ ...prev, nom: e.target.value }))
                    }
                  />
                </div>

                <div className="mp-rec-field">
                  <label className="mp-rec-label">Type de plat</label>
                  <div className="mp-rec-pills-row">
                    {['Entrée', 'Plat', 'Dessert'].map((type) => (
                      <label key={type} className="mp-rec-chip">
                        <input
                          type="checkbox"
                          checked={recipeForm.types.includes(type)}
                          onChange={() => toggleArrayField('types', type)}
                        />
                        <span>{type}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="mp-rec-two-cols">
                  <div className="mp-rec-field">
                    <label className="mp-rec-label">Temps (min)</label>
                    <input
                      type="text"
                      className="mp-rec-input-pill mp-rec-short-input"
                      value={recipeForm.temps}
                      onChange={(e) =>
                        setRecipeForm((prev) => ({
                          ...prev,
                          temps: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="mp-rec-field">
                    <label className="mp-rec-label">Calories</label>
                    <input
                      type="text"
                      className="mp-rec-input-pill mp-rec-short-input"
                      value={recipeForm.calories}
                      onChange={(e) =>
                        setRecipeForm((prev) => ({
                          ...prev,
                          calories: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="mp-rec-field">
                  <label className="mp-rec-label">Régime</label>
                  <div className="mp-rec-pills-row">
                    {['Vegan', 'Sans Gluten', 'Sans Lactose'].map((reg) => (
                      <label key={reg} className="mp-rec-chip">
                        <input
                          type="checkbox"
                          checked={recipeForm.regimes.includes(reg)}
                          onChange={() => toggleArrayField('regimes', reg)}
                        />
                        <span>{reg}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="mp-rec-field">
                  <label className="mp-rec-label">Allergies</label>
                  <div className="mp-rec-pills-row">
                    {['Arachides', 'Glutten', 'Lait', 'Oeuf', 'Poisson'].map(
                      (allergy) => (
                        <label key={allergy} className="mp-rec-chip">
                          <input
                            type="checkbox"
                            checked={recipeForm.allergies.includes(allergy)}
                            onChange={() =>
                              toggleArrayField('allergies', allergy)
                            }
                          />
                          <span>{allergy}</span>
                        </label>
                      )
                    )}
                  </div>
                </div>

                <div className="mp-rec-field">
                  <label className="mp-rec-label">Ingrédients</label>
                  <div className="mp-rec-ing-list">
                    {recipeForm.ingredients.map((ing) => (
                      <div key={ing.id} className="mp-rec-ing-row">
                        <input
                          type="text"
                          className="mp-rec-ing-qty"
                          value={ing.qty}
                          onChange={(e) =>
                            handleIngredientChange(ing.id, 'qty', e.target.value)
                          }
                        />
                        <input
                          type="text"
                          className="mp-rec-ing-unit"
                          value={ing.unit}
                          onChange={(e) =>
                            handleIngredientChange(ing.id, 'unit', e.target.value)
                          }
                        />
                        <input
                          type="text"
                          className="mp-rec-ing-name"
                          value={ing.name}
                          onChange={(e) =>
                            handleIngredientChange(ing.id, 'name', e.target.value)
                          }
                        />
                        <button
                          type="button"
                          className="mp-rec-ing-del"
                          onClick={() => handleDeleteIngredient(ing.id)}
                          title="Supprimer"
                        >
                          <img
                            src={deleteTrashIcon}
                            alt="Supprimer"
                            className="mp-rec-trash-img"
                          />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="mp-rec-add-ing-btn"
                    onClick={handleAddIngredientRow}
                  >
                    + Ajouter un ingrédient
                  </button>
                </div>

                <div className="mp-rec-footer-actions">
                  <button
                    type="button"
                    className="mp-rec-cancel-btn"
                    onClick={handleCancelRecipe}
                  >
                    Annuler
                  </button>
                  <button type="submit" className="mp-rec-save-btn">
                    {targetSlot?.editItemId
                      ? 'Mettre à jour'
                      : 'Enregistrer la recette'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        ) : (
          <div className="mp-plan-main-inner">
            <div className="mp-plan-top-bar">
              <div>
                <h1 className="mp-plan-title">Planning Hebdomadaire</h1>
                <p className="mp-plan-subtitle">
                  Visualisez et composez les repas de chaque jour de votre semaine
                </p>
              </div>
            </div>

            <div className="mp-plan-week-bar">
              <button
                type="button"
                className="mp-plan-week-nav mp-plan-no-print"
                onClick={() => shiftWeek(-1)}
              >
                &lt; &nbsp; Semaine précédente
              </button>

              {isEditingWeek ? (
                <div className="mp-plan-week-edit-wrap">
                  <input
                    type="text"
                    className="mp-plan-week-input"
                    value={weekDraft}
                    autoFocus
                    onChange={(e) => setWeekDraft(e.target.value)}
                    onBlur={commitWeekLabel}
                    onKeyDown={handleWeekKeyDown}
                    placeholder="Ex: Semaine du 27 Nov - 03 Déc 2026"
                  />
                  <button
                    type="button"
                    className="mp-plan-week-save-btn mp-plan-no-print"
                    onClick={commitWeekLabel}
                  >
                    OK
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="mp-plan-week-label-btn"
                  onClick={startEditingWeek}
                  title="Cliquez pour modifier la période de la semaine"
                >
                  <span>{weekLabel}</span>
                  <span className="mp-plan-week-edit-hint mp-plan-no-print">
                    ✎
                  </span>
                </button>
              )}

              <button
                type="button"
                className="mp-plan-week-nav mp-plan-no-print"
                onClick={() => shiftWeek(1)}
              >
                Semaine suivante &nbsp; &gt;
              </button>
            </div>

            <div className="mp-plan-mode-switch mp-plan-no-print">
              <button
                type="button"
                className={`mp-plan-mode-btn ${
                  mode === 'aleatoire' ? 'active' : ''
                }`}
                onClick={() => setMode('aleatoire')}
              >
                Planning aléatoire
              </button>
              <button
                type="button"
                className={`mp-plan-mode-btn ${
                  mode === 'manuel' ? 'active' : ''
                }`}
                onClick={() => setMode('manuel')}
              >
                Planning manuel
              </button>
            </div>

            {mode === 'manuel' && pendingPlanRecipes.length > 0 && (
              <div className="mp-plan-pending-recipe-banner mp-plan-no-print" role="status">
                <div className="mp-plan-pending-recipe-copy">
                  <strong>Recette prête à être planifiée</strong>
                  <span>
                    {pendingPlanRecipes.map((recipe) => recipe.title || recipe.name || 'Recette').join(' · ')}
                  </span>
                  <small>
                    Clique sur « + Ajouter » dans le jour et le repas souhaités. La recette sera placée dans sa catégorie : entrée, plat ou dessert.
                  </small>
                </div>
                <span className="mp-plan-pending-count">
                  {pendingPlanRecipes.length} recette{pendingPlanRecipes.length > 1 ? 's' : ''}
                </span>
              </div>
            )}

            {mode === 'aleatoire' && (
              <div className="mp-plan-options-bar mp-plan-no-print">
                <div className="mp-plan-options-left">
                  <span className="mp-plan-options-label">Option:</span>

                  <label className="mp-plan-check-pill">
                    <input
                      type="checkbox"
                      checked={options.entree}
                      onChange={() => toggleOption('entree')}
                    />
                    <span className="mp-plan-custom-check" />
                    <span>Entrée</span>
                  </label>

                  <label className="mp-plan-check-pill">
                    <input
                      type="checkbox"
                      checked={options.plat}
                      onChange={() => toggleOption('plat')}
                    />
                    <span className="mp-plan-custom-check" />
                    <span>Plat</span>
                  </label>

                  <label className="mp-plan-check-pill">
                    <input
                      type="checkbox"
                      checked={options.dessert}
                      onChange={() => toggleOption('dessert')}
                    />
                    <span className="mp-plan-custom-check" />
                    <span>Dessert</span>
                  </label>

                  <label className="mp-plan-check-pill">
                    <input
                      type="checkbox"
                      checked={avoidRecent}
                      onChange={toggleAvoidRecent}
                    />
                    <span className="mp-plan-custom-check" />
                    <span>Éviter récents</span>
                  </label>
                </div>
                <button
                  type="button"
                  className="mp-plan-generate-btn mp-plan-options-generate"
                  onClick={regenerateAll}
                  disabled={isSpinning}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                    <polyline points="21 3 21 9 15 9" />
                  </svg>
                  <span>{isSpinning ? 'Tirage en cours…' : hasGeneratedMenu ? 'Générer un nouveau menu' : 'Générer un menu aléatoire'}</span>
                </button>
              </div>
            )}



            <div className="mp-plan-action-toolbar mp-plan-no-print">
              {menuValidated && (
                <span className="mp-plan-validated-badge">Menu validé ✓</span>
              )}

              <button
                type="button"
                className="mp-plan-validate-btn"
                onClick={() => setHistoryOpen((v) => !v)}
              >
                Historique ({planningHistory.length})
              </button>

              <button
                type="button"
                className="mp-plan-validate-btn"
                onClick={handleSavePlanning}
              >
                Sauvegarder
              </button>

              <button
                type="button"
                className={`mp-plan-validate-btn ${
                  menuValidated ? 'validated' : ''
                }`}
                onClick={() => setConfirmValidateOpen(true)}
              >
                {menuValidated ? 'Validé ✓' : 'Valider le menu'}
              </button>

              <div className="mp-plan-utility-icons">
                <button
                  type="button"
                  className="mp-plan-util-btn"
                  title="Partager"
                  onClick={handleSharePlanning}
                >
                  <ShareIcon />
                </button>
                <button
                  type="button"
                  className="mp-plan-util-btn"
                  title="Imprimer"
                  onClick={() => window.print()}
                >
                  <PrintIcon />
                </button>
              </div>
            </div>

            {historyOpen && (
              <section className="mp-plan-history-panel mp-plan-no-print">
                <div className="mp-plan-history-head">
                  <h3>Historique de mes plannings ({planningHistory.length})</h3>
                  <button
                    type="button"
                    className="mp-plan-validate-btn"
                    onClick={() => setHistoryOpen(false)}
                  >
                    Fermer
                  </button>
                </div>

                {planningHistory.length === 0 ? (
                  <p className="mp-plan-history-empty">
                    Aucun planning sauvegardé pour le moment. Cliquez sur
                    « Sauvegarder » ou « Valider le menu » pour enregistrer un
                    planning.
                  </p>
                ) : (
                  <div className="mp-plan-history-list">
                    {planningHistory.map((entry) => (
                      <div key={entry.id} className="mp-plan-history-item">
                        <div>
                          <div className="mp-plan-history-title">
                            {entry.weekLabel}{' '}
                            {entry.validated && (
                              <span className="mp-plan-validated-badge">
                                Validé ✓
                              </span>
                            )}
                          </div>
                          <div className="mp-plan-history-meta">
                            Enregistré le {entry.savedAt} · Mode{' '}
                            {entry.mode === 'manuel' ? 'Manuel' : 'Aléatoire'}
                          </div>
                        </div>
                        <div className="mp-plan-history-actions">
                          <button
                            type="button"
                            className="mp-plan-validate-btn validated"
                            onClick={() => handleLoadHistory(entry)}
                          >
                            Charger
                          </button>
                          <button
                            type="button"
                            className="mp-plan-validate-btn"
                            onClick={() => deletePlanningHistoryEntry(entry.id)}
                          >
                            Supprimer
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            <div className={`mp-plan-grid-stage ${mode === 'aleatoire' && !hasGeneratedMenu ? 'is-unstarted' : ''} ${isSpinning ? 'is-spinning' : ''}`}>
              <div className="mp-plan-days-grid">
              {DAYS.map((day) => (
                <section key={day} className="mp-plan-day-col">
                  <h2 className="mp-plan-day-title">{day}</h2>

                  <div className="mp-plan-slot-header">
                    <LunchIcon />
                    <span>Déjeuner</span>
                  </div>
                  {renderSlotContent(day, 'dejeuner')}

                  <div className="mp-plan-slot-header">
                    <DinnerIcon />
                    <span>Dîner</span>
                  </div>
                  {renderSlotContent(day, 'dinner')}
                </section>
              ))}
              </div>
            </div>

            {mode === 'aleatoire' && hasGeneratedMenu && (
              <div className="mp-plan-bottom-bar mp-plan-no-print">
                <button
                  type="button"
                  className="mp-plan-validate-btn"
                  onClick={handleResetPlanning}
                  disabled={isSpinning}
                >
                  Vider le planning
                </button>

              </div>
            )}
</div>
        )}
      </div>

      {showAddChoice && (
        <div className="mp-modal-overlay" onClick={() => setShowAddChoice(false)} role="dialog" aria-modal="true">
          <div className="mp-modal-card mp-modal-card--sm" onClick={(e) => e.stopPropagation()}>
            <div className="mp-modal-body">
              <h2 className="mp-modal-title">Ajouter au planning</h2>
              <p className="mp-modal-desc">Choisissez comment ajouter une recette à {targetSlot?.day || 'votre planning'}.</p>
              <div className="mp-modal-actions" style={{flexDirection:'column'}}>
                <button type="button" className="mp-btn mp-btn--primary" onClick={startNewRecipe}>＋ Ajouter une nouvelle recette</button>
                <button type="button" className="mp-btn mp-btn--outline" onClick={() => { setShowAddChoice(false); setCatalogSearch(''); setShowCatalogPicker(true) }}>📖 Consulter nos recettes</button>
                <button type="button" className="mp-btn mp-btn--outline" onClick={() => {setShowAddChoice(false); setTargetSlot(null)}}>Annuler</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCatalogPicker && (
        <div className="mp-modal-overlay" onClick={() => setShowCatalogPicker(false)} role="dialog" aria-modal="true">
          <div className="mp-modal-card" style={{width:'min(900px,94vw)',maxHeight:'85vh',overflow:'auto'}} onClick={(e) => e.stopPropagation()}>
            <div className="mp-modal-body">
              <h2 className="mp-modal-title">Consulter nos recettes</h2>
              <p className="mp-modal-desc">Sélectionnez une recette existante pour l'ajouter à {targetSlot?.day || 'votre planning'}.</p>
              <input type="search" className="mp-rec-input-pill" placeholder="Rechercher une recette…" value={catalogSearch} onChange={(e) => setCatalogSearch(e.target.value)} style={{width:'100%',marginBottom:16}} />
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(190px,1fr))',gap:12}}>
                {getStoredRecipes().filter((r) => normalizeCourseCategory(r.category)).filter((r) => `${r.title || r.name} ${(r.tags || []).join(' ')}`.toLowerCase().includes(catalogSearch.toLowerCase())).slice(0,100).map((recipe) => (
                  <button key={recipe.id || recipe.title} type="button" onClick={() => addCatalogRecipeToSlot(recipe)} style={{textAlign:'left',border:'1px solid var(--border-color,#ddd)',borderRadius:12,padding:10,background:'var(--surface,#fff)',cursor:'pointer'}}>
                    <img src={resolveRecipeImage(recipe)} alt="" style={{width:'100%',height:105,objectFit:'cover',borderRadius:8}} />
                    <strong style={{display:'block',marginTop:8}}>{recipe.title || recipe.name}</strong>
                    <small>{recipe.category || 'Plat'} · {(recipe.tags || []).filter(Boolean).slice(0,1).join('')}</small>
                  </button>
                ))}
              </div>
              <div className="mp-modal-actions" style={{marginTop:16}}>
                <button type="button" className="mp-btn mp-btn--outline" onClick={() => {setShowCatalogPicker(false);setShowAddChoice(true)}}>← Retour</button>
                <button type="button" className="mp-btn mp-btn--outline" onClick={() => {setShowCatalogPicker(false);setTargetSlot(null)}}>Fermer</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedPlanningRecipe && (
        <div className="mp-modal-overlay" role="dialog" aria-modal="true" onClick={() => setSelectedPlanningRecipe(null)}>
          <div className="mp-modal-card mp-planning-recipe-detail" onClick={(e) => e.stopPropagation()}>
            <div className="mp-modal-media">
              <img className="mp-modal-img" src={resolveRecipeImage(selectedPlanningRecipe)} alt={selectedPlanningRecipe.title || selectedPlanningRecipe.name || 'Recette'} onError={(e) => { e.currentTarget.src = RECIPE_PLACEHOLDER_IMAGE }} />
              <button type="button" className="mp-modal-close" aria-label="Fermer" onClick={() => setSelectedPlanningRecipe(null)}>✕</button>
            </div>
            <div className="mp-modal-body">
              <h2 className="mp-modal-title">{selectedPlanningRecipe.title || selectedPlanningRecipe.name}</h2>
              <p className="mp-modal-desc">{selectedPlanningRecipe.description || 'Détails de la recette.'}</p>
              <div className="mp-modal-cols">
                <div><h3 className="mp-modal-subtitle">Ingrédients</h3><ul className="mp-modal-list">{(selectedPlanningRecipe.ingredients || []).map((v, i) => <li key={i}>{typeof v === 'string' ? v : `${v.quantity ?? v.qty ?? ''} ${v.unit ?? ''} ${v.name ?? ''}`.trim()}</li>)}</ul></div>
                <div><h3 className="mp-modal-subtitle">Préparation</h3><ol className="mp-modal-steps">{(selectedPlanningRecipe.steps || selectedPlanningRecipe.instructions || (typeof selectedPlanningRecipe.methode === 'string' ? selectedPlanningRecipe.methode.split('\n').filter(Boolean) : [])).map((v, i) => <li key={i}>{typeof v === 'string' ? v : v.text || v.description || JSON.stringify(v)}</li>)}</ol></div>
              </div>
              <button type="button" className="mp-btn mp-btn--outline" onClick={() => setSelectedPlanningRecipe(null)}>Fermer</button>
            </div>
          </div>
        </div>
      )}

      {confirmValidateOpen && (
        <div
          className="mp-modal-overlay"
          onClick={() => setConfirmValidateOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="mp-modal-card mp-modal-card--sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mp-modal-body">
              <h2 className="mp-modal-title">Confirmer la validation</h2>
              <p className="mp-modal-desc">
                Voulez-vous vraiment valider le menu pour « {weekLabel} » ? Il
                sera enregistré dans votre historique de plannings.
              </p>
              <div className="mp-modal-actions">
                <button
                  type="button"
                  className="mp-btn mp-btn--outline"
                  onClick={() => setConfirmValidateOpen(false)}
                >
                  Annuler
                </button>
                <button
                  type="button"
                  className="mp-btn mp-btn--primary"
                  onClick={handleConfirmValidateMenu}
                >
                  Confirmer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {loadingText && (
        <div className="mp-loading-overlay" role="status" aria-live="polite">
          <div className="mp-loading-card">
            <div className="mp-spinner" />
            <span>{loadingText}</span>
          </div>
        </div>
      )}
    </AppShell>
  )
}
