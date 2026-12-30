# One Click School, démo web

Démo interactive de One Click School : **https://iishutdown.github.io/oneclickschool-demo/**

L’école, les personnes, les paiements, le plan et le trajet du bus sont fictifs. Il n’y a ni serveur, ni vrai compte, ni mesure d’audience. Ce que vous tapez reste dans l’onglet du navigateur et s’efface quand vous le fermez.

## À essayer en 5 minutes

1. **Voir la démo sans compte**, puis **Enseignant** > Classes > 3e année collège > Présence. Marquez Yasmine absente et enregistrez.
2. Touchez **Voir côté Parent** : l’alerte est là. Confirmez avec **J’ai vu**.
3. Comme **Parent**, ouvrez Transport et simulez un trajet du bus. Puis Frais > Adam et simulez le paiement.
4. Comme **Administration**, ouvrez Frais : le paiement d’Adam apparaît.
5. Comme **Chauffeur**, démarrez le trajet, faites monter les élèves et terminez à l’école.
6. Dans **Profil et réglages**, passez en arabe, essayez le thème sombre, puis donnez votre avis.

## Deux mises en page

Dans **Profil et réglages > Mise en page**, choisissez **Actuelle** ou **Maquette** (grandes icônes sans cartes, comme sur les maquettes). Le lien https://iishutdown.github.io/oneclickschool-demo/?ui=maquette ouvre directement la seconde.

Pour repartir de zéro : Profil et réglages > Réinitialiser la démo.

## Code

Du HTML, du CSS et des modules JavaScript, sans étape de construction. Pour le lancer en local : `python3 -m http.server`, puis http://localhost:8000.

| Fichier | Rôle |
| --- | --- |
| `js/data.js` | Données de départ fictives |
| `js/store.js` | État de la démo et calculs (moyennes, frais, messages) |
| `js/bus.js` | Plan dessiné et simulation du bus |
| `js/screens.js` | Écrans de chaque profil |
| `js/mock-screens.js`, `js/mock-icons.js` | Écrans et icônes de la mise en page Maquette |
| `js/app.js` | Navigation, actions et formulaires |
| `js/strings.js`, `js/strings-app.js` | Textes en français et en arabe |

Icônes : [Material Symbols](https://github.com/google/material-design-icons) (Apache 2.0). Lettres du logo : Oswald (SIL Open Font License 1.1). Titres de la mise en page Maquette : Josefin Sans (SIL Open Font License 1.1, voir `fonts/`). Les icônes de cette mise en page sont dessinées pour la démo.
