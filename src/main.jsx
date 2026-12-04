import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

/*
  Pages du site :
    /          → accueil                       (src/pages/home.jsx)
    /login     → connexion                     (src/App.jsx, onglet Connexion)
    /register  → inscription                   (src/App.jsx, onglet Inscription)
    /dashboard → tableau de bord utilisateur   (src/UserDashboard.jsx)
    /planning, /ingredients, /courses → pages de la branche 101

  Le dashboard ADMIN s'ouvre depuis /login : l'e-mail admin entre dans le formulaire normal.
  Chaque page est chargée séparément, donc App.css et home.css ne se mélangent pas.
*/
const path = window.location.pathname.replace(/\/+$/, '') || '/'

// Pages « optionnelles » : si un de ces fichiers n'existe pas, le reste du site continue de fonctionner
const optional = import.meta.glob([
  './UserDashboard.jsx',
  './Planning/Planning.jsx',
  './PreviewIngredients.jsx',
  './ListeCourses/ListeCourses.jsx',
])

const pages = {
  '/': () => import('./pages/home.jsx'),
  '/login': () => import('./App.jsx'),
  '/register': () => import('./App.jsx'),
  '/dashboard': optional['./UserDashboard.jsx'],
  '/planning': optional['./Planning/Planning.jsx'],
  '/ingredients': optional['./PreviewIngredients.jsx'],
  '/courses': optional['./ListeCourses/ListeCourses.jsx'],
}

function Unavailable() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem', fontFamily: 'sans-serif', color: '#0B5B2A', background: '#F1F6EC' }}>
      <h1>Cette page n'est pas encore disponible</h1>
      <a href="/" style={{ color: '#0B5B2A', fontWeight: 700 }}>← Retour à l'accueil</a>
    </div>
  )
}

const isKnownPath = path in pages
const loadPage = !isKnownPath
  ? pages['/']()
  : pages[path]
    ? pages[path]()
    : Promise.resolve({ default: Unavailable })

// Accueil : les liens « Connexion » et « Inscription » du menu pointent déjà vers /login et /register.
// Cette fonction relie en plus les deux boutons du bloc principal.
function linkHeroButtons() {
  document.addEventListener('click', (event) => {
    const el = event.target.closest('a, button')
    if (!el) return
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase()

    let target = null
    if (text.startsWith('commencer gratuitement')) target = '/register'
    else if (text.includes('déjà un compte')) target = '/login'

    if (target) {
      event.preventDefault()
      window.location.assign(target)
    }
  })
}

loadPage.then(({ default: Page }) => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <Page />
    </StrictMode>,
  )
  if (path === '/' || !isKnownPath) linkHeroButtons()
})