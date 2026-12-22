# Kahoot bots

Envoie des bots sur un Kahoot depuis GitHub Actions.

## Lancer une vague

1. Onglet **Actions** → **kahoot-bots** (colonne de gauche)
2. **Run workflow** → remplir :

   | Champ | Valeur |
   |---|---|
   | pin | le code de la partie |
   | base | `nom` (→ nom1, nom2, nom3…) |
   | count | 12 (max 40) |
   | mode | voir plus bas |
   | mins | durée en minutes |

3. **Run workflow**. Attendre 1–2 min (installation de Chromium), puis les lignes `[+] nom1 — 1 en jeu` défilent.

Couper avant la fin : page du run → **Cancel workflow**.

## Modes

- `random` — répond au hasard. Le plus crédible.
- `smart` — répond juste. Scores parfaits, très repérables.
- `mute` — ne répond pas. Invisible au classement.

## Règles

- Ne pas dépasser 20 bots sur un run.
- Le lobby doit être **ouvert** au moment du lancement.
- PIN expiré / lobby fermé = tous les joins échouent (`pseudo refusé` dans le log).
- Tous les bots en `champ PIN absent` = IP bloquée par Kahoot → réduire à 6–8, sinon passer en 4G sur téléphone.
- GitHub coupe les Actions après 60 jours d'inactivité : un commit ou un run réactive.
