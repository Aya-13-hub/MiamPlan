// Génère une photo IA pour chaque recette du catalogue qui n'a pas d'image.
// Usage (à la racine du projet MiamPlan, Node 18+) :
//   OPENAI_API_KEY=sk-... node scripts/generate-recipe-images.mjs            # toutes les recettes sans photo
//   OPENAI_API_KEY=sk-... node scripts/generate-recipe-images.mjs --limit 5  # test sur 5 recettes
//   node scripts/generate-recipe-images.mjs --dry-run                        # affiche les prompts sans appeler l'API
// Les images sont écrites dans public/recipes/ et le champ "image" du catalogue est mis à jour.
import fs from "node:fs/promises";
import path from "node:path";

const CATALOG = "src/data/recipeCatalog.json";
const OUT_DIR = "public/recipes";
const MODEL = process.env.IMAGE_MODEL || "gpt-image-1";
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const limit = args.includes("--limit") ? Number(args[args.indexOf("--limit") + 1]) : Infinity;
const CONCURRENCY = 3;

const key = process.env.OPENAI_API_KEY;
if (!key && !dryRun) { console.error("OPENAI_API_KEY manquante."); process.exit(1); }

const catalog = JSON.parse(await fs.readFile(CATALOG, "utf8"));
await fs.mkdir(OUT_DIR, { recursive: true });

const safe = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const exists = (p) => fs.access(p).then(() => true, () => false);

const promptFor = (r) =>
  `Photographie culinaire réaliste d'un plat : "${r.title}" ${r.country ? `(cuisine ${r.country}) ` : "(dessert) "}` +
  `Plat servi dans une vaisselle traditionnelle, vue 3/4 depuis le dessus, lumière naturelle douce, ` +
  `arrière-plan de table en bois, faible profondeur de champ, appétissant, style magazine de cuisine. ` +
  `Aucun texte, aucun logo, aucune main, aucune personne.`;

const todo = [];
for (const r of catalog.recipes) {
  const file = `${safe(r.id)}.jpg`;
  const target = path.join(OUT_DIR, file);
  if (await exists(target)) { r.image = `/recipes/${file}`; continue; }  // déjà généré
  if (r.image) continue;                                                  // photo déjà fournie par la source
  todo.push({ r, file, target });
}
const batch = todo.slice(0, limit);
console.log(`${batch.length} image(s) à générer (sur ${todo.length} manquantes).`);

async function generate({ r, file, target }) {
  const prompt = promptFor(r);
  if (dryRun) { console.log(`[dry-run] ${file}: ${prompt}`); return; }
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: MODEL, prompt, size: "1024x1024", quality: "low", output_format: "jpeg", output_compression: 80, n: 1 }),
    });
    if (res.ok) {
      const data = await res.json();
      await fs.writeFile(target, Buffer.from(data.data[0].b64_json, "base64"));
      r.image = `/recipes/${file}`;
      console.log(`OK  ${file}`);
      return;
    }
    const msg = await res.text();
    console.warn(`ERR ${file} (essai ${attempt}) : ${res.status} ${msg.slice(0, 200)}`);
    if (res.status === 400) return; // prompt refusé : inutile de réessayer
    await new Promise((s) => setTimeout(s, 2000 * attempt));
  }
}

let i = 0;
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  while (i < batch.length) {
    await generate(batch[i++]);
    if (!dryRun) await fs.writeFile(CATALOG, JSON.stringify(catalog)); // sauvegarde progressive
  }
}));
console.log("Terminé.");
