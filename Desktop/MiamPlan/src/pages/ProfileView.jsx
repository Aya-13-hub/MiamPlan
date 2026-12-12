import { useRef, useState } from 'react'
import { CameraIcon } from '../components/dashboard/DashboardIcons'
import { getCurrentUser, initialsAvatar } from '../auth'
import {
  addFamilyMember,
  getFamilyMembers,
  getStoredRecipes,
  getUserProfile,
  removeFamilyMember,
  setActiveFamilyWorkspace,
  updateUserProfile,
  useAppStore,
} from '../data/appStore'

export default function ProfileView({
  onNavigate,
  onOpenResetPassword,
  showToast,
  onSwitchFamilyWorkspace,
}) {
  useAppStore()
  const currentUser = getCurrentUser()
  const profile = getUserProfile(currentUser.email, currentUser.name)
  const familyMembers = getFamilyMembers()
  const allRecipes = getStoredRecipes()

  const fileInputRef = useRef(null)

  const [nameInput, setNameInput] = useState(profile.name || currentUser.name)
  const [emailInput, setEmailInput] = useState(profile.email || currentUser.email)
  const [sexInput, setSexInput] = useState(profile.sex || 'Femme')

  const [newRegimeInput, setNewRegimeInput] = useState('')
  const [newAllergyInput, setNewAllergyInput] = useState('')

  // Aucun membre n'est sélectionné au chargement : la carte ne devient verte
  // qu'après une sélection explicite par l'utilisateur.
  const [selectedMemberId, setSelectedMemberId] = useState(null)
  const [newMemberName, setNewMemberName] = useState('')
  const [newMemberEmail, setNewMemberEmail] = useState('')
  const [newMemberRelation, setNewMemberRelation] = useState('Membre famille')

  // Sync form fields when switching active account
  const [lastEmailKey, setLastEmailKey] = useState(currentUser.email)
  if (currentUser.email !== lastEmailKey) {
    setLastEmailKey(currentUser.email)
    setNameInput(profile.name || currentUser.name)
    setEmailInput(profile.email || currentUser.email)
    setSexInput(profile.sex || 'Femme')
  }

  const regimeOptions = profile.regimeOptions || []
  const allergyOptions = profile.allergyOptions || []
  const selectedRegimes = profile.regimes || []
  const selectedAllergies = profile.allergies || []

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      showToast?.('Veuillez sélectionner une image valide.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      updateUserProfile(currentUser.email, { avatar: reader.result })
      showToast?.('Photo de profil mise à jour !')
    }
    reader.readAsDataURL(file)
  }

  const handleSavePersonalInfo = (e) => {
    e.preventDefault()
    if (!nameInput.trim() || !emailInput.trim()) {
      showToast?.('Le nom et l’adresse e-mail sont requis.')
      return
    }
    updateUserProfile(currentUser.email, {
      name: nameInput.trim(),
      email: emailInput.trim().toLowerCase(),
      sex: sexInput.trim() || 'Femme',
    })
    showToast?.('Informations personnelles modifiées avec succès !')
  }

  const toggleRegime = (item) => {
    const next = selectedRegimes.includes(item)
      ? selectedRegimes.filter((r) => r !== item)
      : [...selectedRegimes, item]
    updateUserProfile(currentUser.email, { regimes: next })
  }

  const toggleAllergy = (item) => {
    const next = selectedAllergies.includes(item)
      ? selectedAllergies.filter((a) => a !== item)
      : [...selectedAllergies, item]
    updateUserProfile(currentUser.email, { allergies: next })
  }

  const handleAddRegimeOption = (e) => {
    e.preventDefault()
    const clean = newRegimeInput.trim()
    if (!clean || regimeOptions.includes(clean)) return
    updateUserProfile(currentUser.email, {
      regimeOptions: [...regimeOptions, clean],
      regimes: [...selectedRegimes, clean],
    })
    setNewRegimeInput('')
    showToast?.(`Régime « ${clean} » ajouté.`)
  }

  const handleDeleteRegimeOption = (item) => {
    updateUserProfile(currentUser.email, {
      regimeOptions: regimeOptions.filter((r) => r !== item),
      regimes: selectedRegimes.filter((r) => r !== item),
    })
    showToast?.(`Élément « ${item} » supprimé.`)
  }

  const handleAddAllergyOption = (e) => {
    e.preventDefault()
    const clean = newAllergyInput.trim()
    if (!clean || allergyOptions.includes(clean)) return
    updateUserProfile(currentUser.email, {
      allergyOptions: [...allergyOptions, clean],
      allergies: [...selectedAllergies, clean],
    })
    setNewAllergyInput('')
    showToast?.(`Allergie « ${clean} » ajoutée.`)
  }

  const handleDeleteAllergyOption = (item) => {
    updateUserProfile(currentUser.email, {
      allergyOptions: allergyOptions.filter((a) => a !== item),
      allergies: selectedAllergies.filter((a) => a !== item),
    })
    showToast?.(`Élément « ${item} » supprimé.`)
  }

  const handleAddMember = (e) => {
    e.preventDefault()
    const added = addFamilyMember({
      name: newMemberName,
      email: newMemberEmail,
      relation: newMemberRelation,
    })
    if (!added) {
      showToast?.('Renseignez un nom et un e-mail unique pour le membre.')
      return
    }
    setNewMemberName('')
    setNewMemberEmail('')
    showToast?.(`${added.name} ajouté à l’espace familial !`)
  }

  const viewedMember =
    familyMembers.find((m) => m.id === selectedMemberId) || null

  const resolveMemberAvatar = (member) => {
    if (member.avatar) return member.avatar
    const init = (member.name || 'U')
      .split(' ')
      .filter(Boolean)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
    return initialsAvatar(init)
  }

  const handleOpenMemberRecipe = (recipeTitle) => {
    const match = allRecipes.find(
      (r) => r.title.toLowerCase() === recipeTitle.toLowerCase()
    )
    const targetId = match ? match.id : allRecipes[0]?.id || 1
    onNavigate?.(`/app/recipes/${targetId}`)
  }

  return (
    <div className="mp-prof-page">
      <div>
        <h1 className="mp-prof-head-title">Mon Profil</h1>
        <p className="mp-prof-head-sub">
          Gérez vos informations personnelles et vos préférences alimentaires
        </p>
      </div>

      {/* Top Banner Card matching screenshot */}
      <section className="mp-prof-banner-card">
        <div className="mp-prof-banner-left">
          <div className="mp-prof-avatar-wrap">
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="mp-prof-avatar-img"
            />
            <button
              type="button"
              className="mp-prof-camera-btn"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Changer la photo de profil"
              title="Changer la photo"
            >
              <CameraIcon size={14} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handlePhotoChange}
            />
          </div>

          <div>
            <h2 className="mp-prof-banner-name">{currentUser.name}</h2>
            <p className="mp-prof-banner-meta">
              {currentUser.email} &nbsp;.&nbsp; Membre depuis{' '}
              {profile.memberSince || 'juillet 2026'}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="mp-btn mp-btn--outline"
          onClick={() => {
            if (onOpenResetPassword) onOpenResetPassword()
            else onNavigate?.('reset-password')
          }}
        >
          Réinitialiser le mot de passe
        </button>
      </section>

      {/* Two Columns: Informations Personnelles & Régimes / Intolérances */}
      <div className="mp-prof-two-cols">
        <form className="mp-prof-card" onSubmit={handleSavePersonalInfo}>
          <h3 className="mp-prof-card-title">Informations Personnelles</h3>

          <div className="mp-prof-field">
            <label className="mp-prof-label" htmlFor="prof-name">
              Nom et Prénom
            </label>
            <input
              id="prof-name"
              type="text"
              className="mp-prof-input"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
            />
          </div>

          <div className="mp-prof-field">
            <label className="mp-prof-label" htmlFor="prof-email">
              Adresse email
            </label>
            <input
              id="prof-email"
              type="email"
              className="mp-prof-input"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
            />
          </div>

          <div className="mp-prof-field">
            <label className="mp-prof-label" htmlFor="prof-sex">
              Sexe
            </label>
            <input
              id="prof-sex"
              type="text"
              className="mp-prof-input"
              value={sexInput}
              onChange={(e) => setSexInput(e.target.value)}
              placeholder="Femme / Homme"
            />
          </div>

          <div className="mp-prof-save-row">
            <button type="submit" className="mp-prof-save-btn">
              Modifier
            </button>
          </div>
        </form>

        <section className="mp-prof-card">
          <h3 className="mp-prof-card-title">Régimes &amp; Intolérances</h3>
          <p className="mp-prof-card-sub">
            Les recettes recommandées seront filtrées selon ces critères:
          </p>

          <div className="mp-prof-pref-cols">
            <div>
              <h4 className="mp-prof-col-head">Régime</h4>
              <div className="mp-prof-check-list">
                {regimeOptions.map((item) => (
                  <div key={item} className="mp-prof-check-item">
                    <label className="mp-prof-check-label">
                      <input
                        type="checkbox"
                        checked={selectedRegimes.includes(item)}
                        onChange={() => toggleRegime(item)}
                      />
                      <span>{item}</span>
                    </label>
                    <button
                      type="button"
                      className="mp-prof-item-del"
                      onClick={() => handleDeleteRegimeOption(item)}
                      title={`Supprimer ${item}`}
                      aria-label={`Supprimer ${item}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <form
                className="mp-prof-add-inline"
                onSubmit={handleAddRegimeOption}
              >
                <input
                  type="text"
                  placeholder="Ajouter régime..."
                  value={newRegimeInput}
                  onChange={(e) => setNewRegimeInput(e.target.value)}
                />
                <button type="submit">+</button>
              </form>
            </div>

            <div>
              <h4 className="mp-prof-col-head">Allergies</h4>
              <div className="mp-prof-check-list">
                {allergyOptions.map((item) => (
                  <div key={item} className="mp-prof-check-item">
                    <label className="mp-prof-check-label">
                      <input
                        type="checkbox"
                        checked={selectedAllergies.includes(item)}
                        onChange={() => toggleAllergy(item)}
                      />
                      <span>{item}</span>
                    </label>
                    <button
                      type="button"
                      className="mp-prof-item-del"
                      onClick={() => handleDeleteAllergyOption(item)}
                      title={`Supprimer ${item}`}
                      aria-label={`Supprimer ${item}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <form
                className="mp-prof-add-inline"
                onSubmit={handleAddAllergyOption}
              >
                <input
                  type="text"
                  placeholder="Ajouter allergie..."
                  value={newAllergyInput}
                  onChange={(e) => setNewAllergyInput(e.target.value)}
                />
                <button type="submit">+</button>
              </form>
            </div>
          </div>
        </section>
      </div>

      {/* Espace Familial */}
      <section className="mp-prof-card">
        <div className="mp-panel-header" style={{ marginBottom: 0 }}>
          <div>
            <h3 className="mp-prof-card-title">Espace Familial</h3>
            <p className="mp-prof-card-sub" style={{ marginTop: '4px' }}>
              Consultez les plannings, listes de courses et recettes des autres
              membres, tout en gardant votre propre identité pour commenter (
              <strong>{currentUser.name}</strong>).
            </p>
          </div>
        </div>

        <form
          className="mp-plan-form"
          onSubmit={handleAddMember}
          style={{ marginBottom: '4px' }}
        >
          <input
            type="text"
            className="mp-form-control"
            placeholder="Nom du membre"
            value={newMemberName}
            onChange={(e) => setNewMemberName(e.target.value)}
          />
          <input
            type="email"
            className="mp-form-control mp-form-control--grow"
            placeholder="Adresse e-mail"
            value={newMemberEmail}
            onChange={(e) => setNewMemberEmail(e.target.value)}
          />
          <input
            type="text"
            className="mp-form-control"
            placeholder="Lien (ex: Conjoint)"
            value={newMemberRelation}
            onChange={(e) => setNewMemberRelation(e.target.value)}
          />
          <button type="submit" className="mp-pill-btn">
            + Ajouter un membre
          </button>
        </form>

        <div className="mp-family-grid">
          {familyMembers.map((member) => {
            const isCurrent =
              member.email.toLowerCase() === currentUser.email.toLowerCase()
            const isSelected = viewedMember?.id === member.id

            return (
              <article
                key={member.id}
                className={`mp-family-card ${
                  isSelected ? 'mp-family-card--active' : ''
                }`}
              >
                <div className="mp-family-card-top">
                  <img
                    src={resolveMemberAvatar(member)}
                    alt={member.name}
                    className="mp-family-avatar"
                  />
                  <div style={{ minWidth: 0 }}>
                    <div className="mp-family-name">{member.name}</div>
                    <div className="mp-family-rel">
                      {member.relation} · {isCurrent ? 'Compte actif' : member.email}
                    </div>
                  </div>
                </div>

                <div className="mp-family-actions">
                  <button
                    type="button"
                    className="mp-btn mp-btn--outline"
                    style={{ padding: '6px 12px', fontSize: '12px' }}
                    onClick={() => {
                      setSelectedMemberId(member.id)
                      if (onSwitchFamilyWorkspace) {
                        onSwitchFamilyWorkspace(isCurrent ? null : member.id)
                      } else {
                        setActiveFamilyWorkspace(isCurrent ? null : member.id)
                        onNavigate?.('dashboard')
                      }
                    }}
                  >
                    Consulter son espace
                  </button>


                  {familyMembers.length > 1 && !isCurrent && (
                    <button
                      type="button"
                      className="mp-prof-item-del"
                      onClick={() => {
                        removeFamilyMember(member.id)
                        showToast?.(`${member.name} retiré de la famille.`)
                      }}
                      title="Supprimer ce membre"
                    >
                      ×
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>

        {viewedMember && (
          <div className="mp-family-viewer">
            <div className="mp-panel-header" style={{ marginBottom: 0 }}>
              <h3 className="mp-prof-card-title">
                Éléments partagés de {viewedMember.name}
              </h3>
              <span className="mp-meal-tag">
                Vous commentez en tant que : {currentUser.name}
              </span>
            </div>

            <div className="mp-family-cols">
              <div className="mp-family-subpanel">
                <h4>Planning</h4>
                <ul className="mp-family-list">
                  {(viewedMember.planning || []).map((row) => (
                    <li key={row.day}>
                      <strong>{row.day} :</strong> {row.dejeuner} / {row.dinner}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mp-family-subpanel">
                <h4>Liste des courses</h4>
                <ul className="mp-family-list">
                  {(viewedMember.shoppingList || []).map((item, idx) => (
                    <li key={idx}>• {item}</li>
                  ))}
                </ul>
              </div>

              <div className="mp-family-subpanel">
                <h4>Recettes (commenter &amp; évaluer)</h4>
                <ul className="mp-family-list">
                  {(viewedMember.recipes || []).map((title, idx) => (
                    <li
                      key={idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <span>{title}</span>
                      <button
                        type="button"
                        className="mp-panel-link"
                        onClick={() => handleOpenMemberRecipe(title)}
                      >
                        Noter / Commenter →
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
