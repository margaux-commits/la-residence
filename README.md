# La Résidence - La fiancée · le livre en 3D

Prototype du site du livre : un livre poche en 3D qu'on tourne à la souris,
qu'on ouvre et qu'on feuillette (extrait 1, p. 161 à 171).

Laravel (Blade + Vite) et Three.js, sans React.

## Lancer le site en local

1. Ouvrir **Herd**. Le site est servi sur http://la-residence.test
2. Herd lance d'habitude Vite tout seul. Si la page reste vide ou sans mise en forme,
   dans un terminal :

   ```bash
   cd ~/Herd/la-residence
   npm run dev
   ```

   Laisser ce terminal ouvert ; `Ctrl + C` pour l'arrêter.

## Régler le livre : `config/livre.php`

C'est le seul fichier à modifier pour changer le livre. Après une modification, recharger la page.

| Réglage | Exemple | Effet |
|---|---|---|
| `format_cm` | `10.8` × `17.45` | Largeur et hauteur du livre |
| `epaisseur_cm` | `2.4` | Épaisseur du dos |
| `pages` | `376` | Nombre de pages (répartit l'épaisseur gauche / droite) |
| `couverture.finition` | `'mat'`, `'brillant'`, `'toile'` | Rendu de la couverture |
| `papier.teinte` | `'creme'`, `'blanc'` | Couleur de toutes les pages |
| `papier.teintes` | `'#F3EBDA'` | Les couleurs exactes du papier |
| `extraits` | p. 161 à 171 | Pages feuilletables et leurs masques |

**Attention** : si tu changes la teinte du papier ou un masque, relance aussi :

```bash
php artisan livre:images
```

Les pages sont recalculées avec la nouvelle teinte. Tant que ce n'est pas fait, `php artisan test` échoue (c'est voulu).

## Les images du livre

- Les originaux restent **hors du projet**, dans le dossier indiqué par `LIVRE_SOURCES`
  dans le fichier `.env` (jamais commité).
- `php artisan livre:images` lit les originaux, pose les pages sur la teinte du papier,
  peint les masques dans le fichier lui-même, et écrit **uniquement des WebP** dans `public/livre/`.
- Elle refuse les PDF, le manuscrit et `_archive/`.

## Vérifier avant chaque commit

```bash
php artisan test
```

Les tests échouent si :
- un PNG se trouve dans le projet ;
- `public/livre/` contient autre chose que du WebP ;
- un fichier original du livre a été copié dans le projet, même renommé ;
- les zones masquées des p. 161 et 171 ne sont pas de la teinte du papier.

## Où est quoi

| Fichier | Rôle |
|---|---|
| `config/livre.php` | Tous les réglages du livre |
| `app/Console/Commands/PreparerImages.php` | La commande `livre:images` |
| `app/Support/Livre.php` | Transforme la config en données pour le JavaScript |
| `resources/views/livre.blade.php` | La page |
| `resources/js/app.js` | Chef d'orchestre : ouvrir, fermer, feuilleter ; durées |
| `resources/js/livre/scene.js` | Lumière, caméra, cadrage |
| `resources/js/livre/livre.js` | Construction du livre, ouverture, souplesse, V |
| `resources/js/livre/pile.js` | Une pile de pages, creux et ombre du pli |
| `resources/js/livre/feuille.js` | La feuille qui tourne (courbure, poids) |
| `resources/js/livre/matiere-papier.js` | Papier : grain, transparence du verso |
| `resources/js/livre/controles.js` | Souris : tourner le livre, clics |
| `resources/js/livre/mouvement.js` | « Réduire les animations », animations, fondus |
| `resources/js/livre/textures.js` | Tranche, grain et toile dessinés en code |

Les petits réglages de sensation sont en haut de chaque fichier JavaScript, en majuscules
(par exemple `DUREE_PAGE`, `SOUPLESSE`, `RETARD`, `TRANSPARENCE`), avec une phrase d'explication.

## Prêt pour la suite (pas encore fait)

- **Clavier et tactile** : les gestes passent par des actions nommées dans `app.js`
  (`ouvrir`, `fermer`, `pageSuivante`, `pagePrecedente`) ; il suffira d'y brancher les touches.
- **Fausses pages** : une page vient de `texturePage()` dans `livre.js` ; une page générée
  en code pourra y être renvoyée à la place d'une image.
- **Autres extraits** : ajouter une entrée dans `extraits` de `config/livre.php`.
- Mode lecture à plat, repli sans WebGL : à faire.

## Accessibilité

- « Réduire les animations » (réglage du système) : pas d'élan sur la rotation,
  ouverture et pages en fondu.
- La page n'est pas indexée (`noindex`, `robots.txt`).
