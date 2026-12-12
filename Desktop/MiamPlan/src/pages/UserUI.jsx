import { getCurrentUser } from '../auth'
import salad from '../salad.png'
import './UserUI.css'

// Pastille ronde avec les initiales du nom saisi à l'inscription (remplace la photo).
// variant="green" : fond vert, texte blanc (sur fond clair) — variant="light" : fond blanc, texte vert (sur le menu vert)
export function UserAvatar({ size = 40, variant = 'green', className = '' }) {
  const { initials, name } = getCurrentUser()
  return (
    <span
      className={`mp-avatar mp-avatar--${variant} ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      role="img"
      aria-label={name}
    >
      {initials}
    </span>
  )
}

// Nom complet de la personne inscrite ou connectée
export function UserName() {
  return <>{getCurrentUser().name}</>
}

// Bannière « Bonjour [prénom] ! » en vrai texte (plus d'image fixe)
export function WelcomeBanner({ onNavigate, ctaLabel = 'Voir mon planning' }) {
  const { firstName } = getCurrentUser()
  return (
    <section className="mp-welcome" aria-label="Bienvenue">
      <div className="mp-welcome-text">
        <h2>Bonjour {firstName} !</h2>
        <h3>Votre menu de semaine</h3>
        <p>Manger équilibré n'a jamais été aussi simple</p>
        <button type="button" className="mp-welcome-cta" onClick={() => onNavigate('planning')}>
          {ctaLabel} <span aria-hidden="true">→</span>
        </button>
      </div>
      <img src={salad} alt="" className="mp-welcome-img" />
    </section>
  )
}