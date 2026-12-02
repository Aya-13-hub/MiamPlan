import React, { useState } from "react";

// Nhawlo n importer l-composants li f les dossiers dial src.
// Bedli l-masar ila kan sm l-fichier ldakhel mkhtalef (matalan: './Ingredients/Ingredients').
let IngredientsComponent = null;
let PlanningComponent = null;
let ListeCoursesComponent = null;

try {
  // eslint-disable-next-line global-require
  IngredientsComponent = require("./Ingredients").default || require("./Ingredients");
} catch (e) {
  // Yb9a null ila l-masar makanch exact
}

try {
  PlanningComponent = require("./Planning/Planning").default || require("./Planning/Planning");
} catch (e) {
  // Yb9a null ila l-masar makanch exact
}

try {
  ListeCoursesComponent = require("./ListeCourses").default || require("./ListeCourses");
} catch (e) {
  // Yb9a null ila l-masar makanch exact
}

function DefaultView({ title, subtitle, pageId, onNavigate, onLogout, shoppingList }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        fontFamily: "Inter, sans-serif",
        backgroundColor: "#F1F6EC",
        color: "#4A5C61",
      }}
    >
      {/* Sidebar basita bach t9deri ttesti l-navigation dirctement */}
      <aside
        style={{
          width: "230px",
          backgroundColor: "#5DB31B",
          color: "#FFFFFF",
          padding: "24px 16px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div>
          <h3 style={{ margin: "0 0 24px 8px", fontSize: "1.1rem", fontWeight: 700 }}>
            MiamPlan
          </h3>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <button
              type="button"
              onClick={() => onNavigate("ingredients")}
              style={{
                textAlign: "left",
                padding: "10px 12px",
                borderRadius: "8px",
                border: "none",
                cursor: "pointer",
                fontWeight: 600,
                backgroundColor: pageId === "ingredients" ? "#0B5B2A" : "transparent",
                color: "#FFFFFF",
              }}
            >
              Ingrédients
            </button>

            <button
              type="button"
              onClick={() => onNavigate("planning")}
              style={{
                textAlign: "left",
                padding: "10px 12px",
                borderRadius: "8px",
                border: "none",
                cursor: "pointer",
                fontWeight: 600,
                backgroundColor: pageId === "planning" ? "#0B5B2A" : "transparent",
                color: "#FFFFFF",
              }}
            >
              Planning
            </button>

            <button
              type="button"
              onClick={() => onNavigate("courses")}
              style={{
                textAlign: "left",
                padding: "10px 12px",
                borderRadius: "8px",
                border: "none",
                cursor: "pointer",
                fontWeight: 600,
                backgroundColor: pageId === "courses" ? "#0B5B2A" : "transparent",
                color: "#FFFFFF",
              }}
            >
              Liste des courses ({shoppingList.length})
            </button>
          </div>
        </div>

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            style={{
              padding: "10px 12px",
              borderRadius: "8px",
              border: "1px solid rgba(255,255,255,0.4)",
              backgroundColor: "transparent",
              color: "#FFFFFF",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            Déconnexion
          </button>
        )}
      </aside>

      {/* Contenu principal */}
      <main style={{ flex: 1, padding: "32px" }}>
        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: "14px",
            padding: "24px",
            boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
          }}
        >
          <h1 style={{ margin: "0 0 8px", color: "#0B5B2A", fontSize: "1.5rem" }}>
            {title}
          </h1>
          <p style={{ margin: "0 0 20px", color: "#7A807A" }}>{subtitle}</p>

          {pageId === "courses" && (
            <div>
              <h3 style={{ margin: "0 0 10px", fontSize: "1rem", color: "#4A5C61" }}>
                Éléments ajoutés :
              </h3>
              {shoppingList.length === 0 ? (
                <p style={{ color: "#7A807A" }}>
                  Mazal ma tzad walo f la liste des courses.
                </p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: "20px" }}>
                  {shoppingList.map((item, idx) => (
                    <li key={idx} style={{ marginBottom: "6px" }}>
                      {typeof item === "string" ? item : item.name || JSON.stringify(item)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div style={{ display: "flex", gap: "12px", marginTop: "24px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => onNavigate("ingredients")}
              style={{
                padding: "9px 16px",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#5DB31B",
                color: "#FFFFFF",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Ingrédients
            </button>
            <button
              type="button"
              onClick={() => onNavigate("planning")}
              style={{
                padding: "9px 16px",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#0B5B2A",
                color: "#FFFFFF",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Planning
            </button>
            <button
              type="button"
              onClick={() => onNavigate("courses")}
              style={{
                padding: "9px 16px",
                borderRadius: "8px",
                border: "1px solid #0B5B2A",
                backgroundColor: "#FFFFFF",
                color: "#0B5B2A",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Liste des courses
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function WorkspaceRouter({ initialPage = "ingredients", onLogout }) {
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [shoppingList, setShoppingList] = useState([]);

  const handleNavigate = (pageId) => {
    if (pageId === "ingredients" || pageId === "planning" || pageId === "courses") {
      setCurrentPage(pageId);
    }
  };

  if (currentPage === "planning") {
    if (PlanningComponent) {
      const Planning = PlanningComponent;
      return (
        <Planning
          activeNav="planning"
          onNavigate={handleNavigate}
          onLogout={onLogout}
          shoppingList={shoppingList}
          onChangeShoppingList={setShoppingList}
        />
      );
    }
    return (
      <DefaultView
        title="Planning"
        subtitle="Tna9li men hna l Ingrédients wla Liste des courses. (Ila 3andek composant Planning, t2akdi mn sm l-fichier f src/Planning)."
        pageId="planning"
        onNavigate={handleNavigate}
        onLogout={onLogout}
        shoppingList={shoppingList}
      />
    );
  }

  if (currentPage === "courses") {
    if (ListeCoursesComponent) {
      const ListeCourses = ListeCoursesComponent;
      return (
        <ListeCourses
          activeNav="courses"
          onNavigate={handleNavigate}
          onLogout={onLogout}
          shoppingList={shoppingList}
          onChangeShoppingList={setShoppingList}
        />
      );
    }
    return (
      <DefaultView
        title="Liste des courses"
        subtitle="Hadi page Liste des courses bach t9dri tchoufi l-items w t3awdi t rou7i l Planning wla Ingrédients."
        pageId="courses"
        onNavigate={handleNavigate}
        onLogout={onLogout}
        shoppingList={shoppingList}
      />
    );
  }

  if (IngredientsComponent) {
    const Ingredients = IngredientsComponent;
    return (
      <Ingredients
        activeNav="ingredients"
        onNavigate={handleNavigate}
        onLogout={onLogout}
        shoppingList={shoppingList}
        onChangeShoppingList={setShoppingList}
      />
    );
  }

  return (
    <DefaultView
      title="Ingrédients"
      subtitle="Hadi page Ingrédients. T9dri t3abzi 3la Planning wla Liste des courses f l-sidebar."
      pageId="ingredients"
      onNavigate={handleNavigate}
      onLogout={onLogout}
      shoppingList={shoppingList}
    />
  );
}