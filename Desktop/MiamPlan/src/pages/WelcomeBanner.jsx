import { getCurrentUser } from '../auth'
import salad from '../salad.png'
import './WelcomeBanner.css'

// Bannière « Bonjour [prénom] ! » : le prénom vient de l'inscription ou de la connexion (plus d'image fixe).
export default function WelcomeBanner({ onNavigate, ctaLabel = 'Voir mon planning' }) {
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