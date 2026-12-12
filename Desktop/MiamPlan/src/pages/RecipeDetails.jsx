import { useEffect, useState } from 'react'
import AppShell from '../layouts/AppShell'
import {
  ArrowLeftIcon,
  BasketIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  FlameIcon,
  HeartIcon,
  ShareIcon,
  TrashIcon,
  UsersIcon,
} from '../components/dashboard/DashboardIcons'
import { RECIPE_PLACEHOLDER_IMAGE } from '../data/recipeImage'
import DEFAULT_RECIPE_CATALOG from '../data/recipeCatalog.json'
import { calculateRecipeNutrition, loadFoodNutritionDatabase } from '../data/openFoodCalories'
import { getCurrentUser, initialsAvatar } from '../auth'
import {
  addItemToShoppingList,
  addRecipeReview,
  deleteRecipeReview,
  getEffectiveRecipeRating,
  getRecipeReviews,
  setPendingPlanRecipe,
  useAppStore,
} from '../data/appStore'
import './Recipes.css'

export default function RecipeDetails({
  recipeId,
  recipes = [],
  onToggleFavorite,
  onNavigate,
  onLogout,
}) {
  useAppStore()
  const availableRecipes = Array.isArray(recipes) && recipes.length > 0
    ? recipes
    : (Array.isArray(DEFAULT_RECIPE_CATALOG.recipes) ? DEFAULT_RECIPE_CATALOG.recipes : [])
  const recipe = availableRecipes.find(
    (r) => String(r.id) === String(recipeId) || r.slug === String(recipeId)
  )

  const currentUser = getCurrentUser()
  const [localFavorite, setLocalFavorite] = useState(Boolean(recipe?.isFavorite))
  const [addedToCart, setAddedToCart] = useState(false)
  const [checkedIngredients, setCheckedIngredients] = useState({})
  const [shareCopied, setShareCopied] = useState(false)
  const [calculatedNutrition, setCalculatedNutrition] = useState(null)
  const [nutritionLoading, setNutritionLoading] = useState(false)

  useEffect(() => {
    if (!recipe || recipe.nutritionSource) {
      setCalculatedNutrition(null)
      setNutritionLoading(false)
      return
    }
    let active = true
    setNutritionLoading(true)
    loadFoodNutritionDatabase()
      .then((foods) => {
        if (!active) return
        setCalculatedNutrition(calculateRecipeNutrition(recipe, foods))
      })
      .catch((error) => {
        console.warn('Nutrition Open Food Calories indisponible :', error)
        if (active) setCalculatedNutrition(null)
      })
      .finally(() => {
        if (active) setNutritionLoading(false)
      })
    return () => { active = false }
  }, [recipe])

  const [reviewRating, setReviewRating] = useState(5)
  const [reviewComment, setReviewComment] = useState('')
  const [reviewNotice, setReviewNotice] = useState('')

  const goTo = (path) => {
    if (onNavigate) {
      onNavigate(path)
    } else {
      window.history.pushState({}, '', path)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  }

  if (!recipe) {
    return (
      <AppShell activeTab="recettes" onNavigate={onNavigate} onLogout={onLogout}>
        <div className="mp-rempty">
          <h2 className="mp-rpage-title">Recette introuvable</h2>
          <p className="mp-rempty__text">
            La recette demandée n’existe pas ou a été supprimée.
          </p>
          <button
            type="button"
            className="mp-rbtn mp-rbtn--primary"
            onClick={() => goTo('/app/recipes')}
          >
            <ArrowLeftIcon size={16} />
            <span>Retour aux recettes</span>
          </button>
        </div>
      </AppShell>
    )
  }

  const isFavorite =
    typeof recipe.isFavorite === 'boolean' && onToggleFavorite
      ? recipe.isFavorite
      : localFavorite

  const reviews = getRecipeReviews(recipe.id)
  const effectiveRating = getEffectiveRecipeRating(recipe)
  const numericRating = Number(effectiveRating)
  const filledStars = Number.isFinite(numericRating) && numericRating > 0 ? Math.round(numericRating) : 0
  const starsDisplay = Number.isFinite(numericRating) && numericRating > 0
    ? `${'★'.repeat(filledStars)}${'☆'.repeat(Math.max(0, 5 - filledStars))} ${numericRating} / 5`
    : '—'

  const handleToggleFav = () => {
    if (onToggleFavorite) {
      onToggleFavorite(recipe.id)
    } else {
      setLocalFavorite((prev) => !prev)
    }
  }

  const toggleIngredient = (idx) => {
    setCheckedIngredients((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }))
  }

  const handleAddToShopping = () => {
    ;(recipe.ingredients || []).forEach((ing) => {
      addItemToShoppingList({
        name: ing.name,
        quantity: [ing.quantity, ing.unit].filter(Boolean).join(' ') || '1 unité',
      })
    })
    setAddedToCart(true)
    window.setTimeout(() => setAddedToCart(false), 2500)
  }

  const handlePlanRecipe = () => {
    // La recette est mise en attente, puis l'utilisateur choisit lui-même
    // le jour, le repas et l'emplacement dans le planning manuel.
    setPendingPlanRecipe(recipe)
    goTo('/app/planning')
  }

  const handleShare = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(window.location.href).catch(() => {})
    }
    setShareCopied(true)
    window.setTimeout(() => setShareCopied(false), 2000)
  }

  const handleSubmitReview = (e) => {
    e.preventDefault()
    if (!reviewComment.trim()) {
      setReviewNotice('Veuillez saisir un commentaire avant de publier.')
      return
    }
    addRecipeReview(recipe.id, {
      authorName: currentUser.name,
      authorEmail: currentUser.email,
      authorAvatar: currentUser.avatar,
      rating: reviewRating,
      comment: reviewComment.trim(),
    })
    setReviewComment('')
    setReviewRating(5)
    setReviewNotice('Merci ! Votre avis a été publié.')
    window.setTimeout(() => setReviewNotice(''), 2500)
  }

  return (
    <AppShell activeTab="recettes" onNavigate={onNavigate} onLogout={onLogout}>
      <div className="mp-recipe-details-page">
        {/* Back Breadcrumb */}
        <button
          type="button"
          className="mp-back-link"
          onClick={() => goTo('/app/recipes')}
        >
          <ArrowLeftIcon size={16} />
          <span>Retour au catalogue de recettes</span>
        </button>

        {/* Recipe Hero Card */}
        <section className="mp-rdetails-hero">
          <div className="mp-rdetails-media">
            <img
              src={recipe.image || RECIPE_PLACEHOLDER_IMAGE}
              onError={(event) => { event.currentTarget.src = RECIPE_PLACEHOLDER_IMAGE }}
              alt={recipe.title}
              className="mp-rdetails-img"
            />
            <span className="mp-rdetails-cat-badge">{recipe.category}</span>
          </div>

          <div className="mp-rdetails-info">
            <div className="mp-rdetails-toprow">
              <div className="mp-rdetails-tags">
                {recipe.difficulty && (
                  <span className="mp-rdetails-tag">{recipe.difficulty}</span>
                )}
                {recipe.tags?.map((tag) => (
                  <span key={tag} className="mp-rdetails-tag">
                    {tag}
                  </span>
                ))}
              </div>

              <div className="mp-rpage-actions">
                <button
                  type="button"
                  className="mp-rbtn mp-rbtn--ghost mp-rbtn--icon"
                  onClick={handleToggleFav}
                  aria-label="Ajouter aux favoris"
                  aria-pressed={isFavorite}
                  style={{ color: isFavorite ? '#e05252' : undefined }}
                >
                  <HeartIcon size={19} filled={isFavorite} />
                </button>
                <button
                  type="button"
                  className="mp-rbtn mp-rbtn--ghost mp-rbtn--icon"
                  onClick={handleShare}
                  aria-label="Partager la recette"
                  title={shareCopied ? 'Lien copié !' : 'Partager'}
                >
                  {shareCopied ? <CheckIcon size={18} /> : <ShareIcon size={18} />}
                </button>
              </div>
            </div>

            <h1 className="mp-rdetails-title">{recipe.title}</h1>
            {recipe.description && (
              <p className="mp-rdetails-desc">{recipe.description}</p>
            )}
            {recipe.sourceUrl && (
              <p className="mp-rdetails-source">
                Source : <a href={recipe.sourceUrl} target="_blank" rel="noreferrer">{recipe.sourceName || 'recette originale'}</a>
              </p>
            )}

            {/* Quick Specs */}
            <div className="mp-rdetails-specs">
              <div className="mp-rspec-item">
                <span className="mp-rspec-label">Préparation</span>
                <span className="mp-rspec-val">
                  <ClockIcon size={15} /> {recipe.prepTime != null ? `${recipe.prepTime} min` : '—'}
                </span>
              </div>
              <div className="mp-rspec-item">
                <span className="mp-rspec-label">Cuisson</span>
                <span className="mp-rspec-val">
                  <ClockIcon size={15} /> {recipe.cookTime != null ? `${recipe.cookTime} min` : '—'}
                </span>
              </div>
              <div className="mp-rspec-item">
                <span className="mp-rspec-label">Portions</span>
                <span className="mp-rspec-val">
                  <UsersIcon size={15} /> {recipe.servings != null ? `${recipe.servings} pers.` : '—'}
                </span>
              </div>
              <div className="mp-rspec-item">
                <span className="mp-rspec-label">Note</span>
                <span className="mp-rspec-val">
                  {starsDisplay}
                  {recipe.calories ? ` · ${recipe.calories} kcal` : ''}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mp-rdetails-actions">
              <button
                type="button"
                className="mp-rbtn mp-rbtn--primary"
                onClick={handlePlanRecipe}
              >
                <CalendarIcon size={17} />
                <span>Planifier au planning</span>
              </button>
              <button
                type="button"
                className={`mp-rbtn ${
                  addedToCart ? 'mp-rbtn--sage' : 'mp-rbtn--secondary'
                }`}
                onClick={handleAddToShopping}
              >
                {addedToCart ? <CheckIcon size={17} /> : <BasketIcon size={17} />}
                <span>
                  {addedToCart
                    ? 'Ajouté à la liste !'
                    : 'Ajouter ingrédients à la liste'}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* Informations nutritionnelles par portion */}
        <section className="mp-rnutrition" aria-label="Informations nutritionnelles par portion">
          <div className="mp-rnutrition-heading">
            <h2>Valeurs nutritionnelles</h2>
            <span>Par portion · {calculatedNutrition?.note || (nutritionLoading ? 'Calcul en cours…' : recipe.nutritionSource ? `Source : ${recipe.nutritionSource}` : 'Données non disponibles')}</span>
          </div>
          <div className="mp-rnutrition-grid">
            <div className="mp-rnutrition-item mp-rnutrition-calories">
              <strong>{calculatedNutrition?.calories ?? recipe.calories ?? '—'}</strong><span>kcal</span><small>Calories</small>
            </div>
            <div className="mp-rnutrition-item">
              <strong>{calculatedNutrition?.carbs ?? recipe.carbs ?? '—'}{calculatedNutrition || recipe.carbs != null ? ' g' : ''}</strong><small>Glucides</small>
            </div>
            <div className="mp-rnutrition-item">
              <strong>{calculatedNutrition?.protein ?? recipe.protein ?? '—'}{calculatedNutrition || recipe.protein != null ? ' g' : ''}</strong><small>Protéines</small>
            </div>
            <div className="mp-rnutrition-item">
              <strong>{calculatedNutrition?.fat ?? recipe.fat ?? '—'}{calculatedNutrition || recipe.fat != null ? ' g' : ''}</strong><small>Lipides</small>
            </div>
            <div className="mp-rnutrition-item">
              <strong>{calculatedNutrition?.fiber ?? recipe.fiber ?? '—'}{calculatedNutrition?.fiber != null || recipe.fiber != null ? ' g' : ''}</strong><small>Fibres</small>
            </div>
          </div>
        </section>

        {/* Two Columns: Ingredients & Preparation Steps */}
        <div className="mp-rdetails-grid">
          <section className="mp-rwidget">
            <div className="mp-rwidget-header">
              <h2 className="mp-rwidget-title">Ingrédients nécessaires</h2>
              <span className="mp-rwidget-meta">
                {recipe.ingredients?.length || 0} article
                {(recipe.ingredients?.length || 0) !== 1 ? 's' : ''}
              </span>
            </div>

            <p className="mp-ring-hint">
              Cochez les ingrédients que vous avez déjà :
            </p>

            <ul className="mp-ring-list">
              {recipe.ingredients?.map((ing, idx) => (
                <li
                  key={`${ing.name}-${idx}`}
                  className={`mp-ring-row ${
                    checkedIngredients[idx] ? 'mp-ring-row--checked' : ''
                  }`}
                  onClick={() => toggleIngredient(idx)}
                >
                  <div className="mp-ring-left">
                    <input
                      type="checkbox"
                      checked={!!checkedIngredients[idx]}
                      onChange={() => {}}
                      aria-label={ing.name}
                    />
                    <span>{ing.name}</span>
                  </div>
                  {(ing.quantity || ing.unit) && (
                    <span className="mp-ring-qty">
                      {ing.quantity} {ing.unit}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="mp-rwidget">
            <div className="mp-rwidget-header">
              <h2 className="mp-rwidget-title">Étapes de préparation</h2>
              <span className="mp-rwidget-meta">
                {recipe.steps?.length || 0} étape
                {(recipe.steps?.length || 0) !== 1 ? 's' : ''}
              </span>
            </div>

            <ol className="mp-rsteps-list">
              {recipe.steps?.map((step, idx) => (
                <li key={idx} className="mp-rstep-item">
                  <span className="mp-rstep-num" aria-hidden="true">
                    {idx + 1}
                  </span>
                  <p className="mp-rstep-text">{step}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Comments & Ratings Section */}
        <section className="mp-rwidget" style={{ marginTop: '22px' }}>
          <div className="mp-rwidget-header">
            <h2 className="mp-rwidget-title">
              Commentaires & Évaluations ({reviews.length})
            </h2>
            <span className="mp-rwidget-meta">
              Note moyenne : {starsDisplay}
            </span>
          </div>

          <form className="mp-review-form" onSubmit={handleSubmitReview}>
            <div className="mp-review-author-bar">
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="mp-review-avatar"
              />
              <div>
                <div className="mp-review-author-name">
                  Évaluer en tant que <strong>{currentUser.name}</strong>
                </div>
                <div className="mp-review-stars" role="group" aria-label="Note">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={`mp-review-star ${
                        star <= reviewRating ? 'active' : ''
                      }`}
                      onClick={() => setReviewRating(star)}
                      aria-label={`${star} étoile${star > 1 ? 's' : ''}`}
                    >
                      ★
                    </button>
                  ))}
                  <span className="mp-rwidget-meta" style={{ marginLeft: '6px' }}>
                    {reviewRating} / 5
                  </span>
                </div>
              </div>
            </div>

            <textarea
              className="mp-textarea"
              rows={3}
              placeholder="Partagez votre avis sur cette recette..."
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
            />

            {reviewNotice && (
              <div className="mp-review-notice" role="status">
                {reviewNotice}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="mp-rbtn mp-rbtn--primary mp-rbtn--sm">
                Publier l’avis
              </button>
            </div>
          </form>

          {reviews.length === 0 ? (
            <p className="mp-ring-hint">
              Aucun commentaire pour le moment. Soyez le premier à donner votre avis !
            </p>
          ) : (
            <ul className="mp-reviews-list">
              {reviews.map((rev) => {
                const revInitials = (rev.authorName || 'U')
                  .split(' ')
                  .filter(Boolean)
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()
                const isOwn =
                  rev.authorEmail &&
                  currentUser.email &&
                  rev.authorEmail.toLowerCase() === currentUser.email.toLowerCase()
                return (
                  <li key={rev.id} className="mp-review-item">
                    <div className="mp-review-item-head">
                      <div className="mp-review-item-user">
                        <img
                          src={rev.authorAvatar || initialsAvatar(revInitials)}
                          alt={rev.authorName}
                          className="mp-review-avatar mp-review-avatar--sm"
                        />
                        <div>
                          <div className="mp-review-author-name">{rev.authorName}</div>
                          <div className="mp-rwidget-meta">{rev.createdAt}</div>
                        </div>
                      </div>
                      <div className="mp-review-item-right">
                        <span className="mp-review-badge">
                          {'★'.repeat(rev.rating)}
                          {'☆'.repeat(Math.max(0, 5 - rev.rating))}
                        </span>
                        {isOwn && (
                          <button
                            type="button"
                            className="mp-rbtn mp-rbtn--ghost mp-rbtn--icon"
                            onClick={() => deleteRecipeReview(recipe.id, rev.id)}
                            aria-label="Supprimer mon commentaire"
                            title="Supprimer"
                          >
                            <TrashIcon size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="mp-review-text">{rev.comment}</p>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  )
}
