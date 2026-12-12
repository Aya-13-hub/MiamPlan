import React from 'react'
import './PublicMenu.css'

const DAYS = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi']
const SLOTS = [['dejeuner','Déjeuner'],['dinner','Dîner']]

function getSharedMenu(id) {
  try {
    const token = new URLSearchParams(window.location.search).get('data')
    if (token) { const normalized = token.replace(/-/g, '+').replace(/_/g, '/'); const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4); return JSON.parse(decodeURIComponent(escape(atob(padded)))) }
    const all = JSON.parse(localStorage.getItem('miamplan_public_menus_v1') || '{}')
    return all[id] || null
  } catch { return null }
}

export default function PublicMenu({ id, onNavigate }) {
  const entry = getSharedMenu(id)
  if (!entry) return <main className="mp-public-menu"><div className="mp-public-card"><h1>Menu introuvable</h1><p>Ce lien de partage est invalide ou n’est plus disponible.</p><a href="/" onClick={(e) => { e.preventDefault(); onNavigate?.('/') }}>Retour à l’accueil</a></div></main>
  const data = entry.snapshot || {}
  const source = data.mode === 'manuel' ? data.manualMeals : data.meals
  return <main className="mp-public-menu">
    <header className="mp-public-header"><a href="/" onClick={(e) => { e.preventDefault(); onNavigate?.('/') }}>MiamPlan</a><span>Menu partagé · Lecture seule</span></header>
    <section className="mp-public-card">
      <p className="mp-public-kicker">MENU DE LA SEMAINE</p><h1>{data.weekLabel || 'Mon menu hebdomadaire'}</h1>
      <p className="mp-public-sub">Partagé depuis MiamPlan · {new Date(entry.createdAt).toLocaleDateString('fr-FR')}</p>
      <div className="mp-public-days">{DAYS.map(day => <article className="mp-public-day" key={day}><h2>{day}</h2>{SLOTS.map(([slot,label]) => { const meals = source?.[day]?.[slot]; const list = Array.isArray(meals) ? meals : meals ? [meals] : []; return <div className="mp-public-slot" key={slot}><h3>{label}</h3>{list.length ? list.map((meal,i) => <div className="mp-public-meal" key={meal.id || `${slot}-${i}`}><span>{meal.tag || 'Repas'}</span><b>{meal.title || meal.name || 'Repas prévu'}</b></div>) : <p className="mp-public-empty">Aucun repas prévu</p>}</div>})}</article>)}</div>
      <p className="mp-public-readonly">Ce menu est consultable publiquement. Aucune connexion n’est nécessaire.</p>
    </section>
  </main>
}
