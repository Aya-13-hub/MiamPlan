import { useState } from 'react'
import {
  ClockIcon,
  HeartIcon,
  StarIcon,
  UsersIcon,
} from '../dashboard/DashboardIcons'
import { getEffectiveRecipeRating } from '../../data/appStore'
import './RecipeCard.css'
import { RECIPE_PLACEHOLDER_IMAGE } from '../../data/recipeImage'

export default function RecipeCard({ recipe, onSelect, onToggleFavorite }) {
  const [localLiked, setLocalLiked] = useState(Boolean(recipe?.isFavorite))

  if (!recipe) return null

  const isLiked =
    typeof recipe.isFavorite === 'boolean' && onToggleFavorite
      ? recipe.isFavorite
      : localLiked

  const hasTime = recipe.prepTime != null || recipe.cookTime != null
  const totalTime = (Number(recipe.prepTime) || 0) + (Number(recipe.cookTime) || 0)

  const handleCardClick = () => {
    if (onSelect) {
      onSelect(recipe)
    } else {
      window.history.pushState({}, '', `/app/recipes/${recipe.id}`)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  }

  const handleFavClick = (e) => {
    e.stopPropagation()
    if (onToggleFavorite) {
      onToggleFavorite(recipe.id)
    } else {
      setLocalLiked((prev) => !prev)
    }
  }

  return (
    <article
      className="mp-rcard"
      onClick={handleCardClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          handleCardClick()
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={recipe.title}
    >
      <div className="mp-rcard__image-wrap">
        <img
          src={recipe.image || RECIPE_PLACEHOLDER_IMAGE}
          onError={(event) => { event.currentTarget.src = RECIPE_PLACEHOLDER_IMAGE }}
          alt={recipe.title}
          className="mp-rcard__image"
          loading="lazy"
        />

        <span className="mp-rcard__category">{recipe.category}</span>

        <button
          type="button"
          className={`mp-rcard__fav ${isLiked ? 'mp-rcard__fav--active' : ''}`}
          aria-label={isLiked ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          aria-pressed={isLiked}
          onClick={handleFavClick}
        >
          <HeartIcon size={17} filled={isLiked} />
        </button>
      </div>

      <div className="mp-rcard__body">
        <h3 className="mp-rcard__title">{recipe.title}</h3>

        {recipe.tags && recipe.tags.length > 0 && (
          <div className="mp-rcard__tags">
            {recipe.tags.map((tag) => (
              <span key={tag} className="mp-rcard__tag">
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="mp-rcard__meta">
          <span className="mp-rcard__meta-item">
            <ClockIcon size={14} />
            <span>{hasTime ? `${totalTime} min` : '—'}</span>
          </span>
          <span className="mp-rcard__meta-item">
            <UsersIcon size={14} />
            <span>{recipe.servings != null ? `${recipe.servings} pers.` : '—'}</span>
          </span>
          <span className="mp-rcard__meta-item mp-rcard__rating">
            {(() => {
              const rating = getEffectiveRecipeRating(recipe)
              const numeric = Number(rating)
              if (!Number.isFinite(numeric) || numeric <= 0) {
                return (
                  <>
                    <StarIcon size={14} />
                    <span>—</span>
                  </>
                )
              }
              const filledCount = Math.round(numeric)
              return (
                <>
                  <span className="mp-rcard__stars" aria-label={`Note ${numeric} sur 5`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <StarIcon key={star} size={12} filled={star <= filledCount} />
                    ))}
                  </span>
                  <span>{numeric}/5</span>
                </>
              )
            })()}
          </span>
        </div>
      </div>
    </article>
  )
}
