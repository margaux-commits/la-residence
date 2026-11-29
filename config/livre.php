<?php

/*
|--------------------------------------------------------------------------
| Réglages du livre « La Résidence - La fiancée »
|--------------------------------------------------------------------------
|
| C'est le seul fichier à modifier pour changer le livre.
| Après une modification : recharge la page dans le navigateur.
|
| Exception : si tu changes la teinte du papier ou un masque,
| relance aussi `php artisan livre:images` (les pages sont recalculées
| avec la nouvelle teinte).
|
*/

return [

    'titre' => 'La Résidence - La fiancée',
    'auteur' => 'Alexis L. Hyde',

    // Format poche, en centimètres.
    'format_cm' => [
        'largeur' => 10.8,
        'hauteur' => 17.45,
    ],

    // Épaisseur du livre (dos), en centimètres. Cote finale à confirmer.
    'epaisseur_cm' => 2.4,

    // Nombre total de pages (sert à répartir l'épaisseur gauche / droite).
    'pages' => 376,

    /*
    | Couverture
    | finition : 'mat', 'brillant' ou 'toile'.
    */
    'couverture' => [
        'finition' => 'mat',

        // Fichiers dans le dossier des originaux (LIVRE_SOURCES).
        'premiere' => '1er-couv.jpeg',
        'quatrieme' => '4e-couv.jpeg',
        // Dos : image verticale, haut de l'image = haut du livre (texte lu de bas en haut).
        'dos' => 'dos.jpg',
    ],

    /*
    | Papier
    | teinte : 'creme' ou 'blanc'. S'applique à toutes les pages,
    | vraies et vierges, et à la couleur des masques.
    */
    'papier' => [
        'teinte' => 'creme',

        'teintes' => [
            'creme' => '#F3EBDA',
            'blanc' => '#F8F7F2',
        ],
    ],

    // Dossier des originaux, défini dans le fichier .env (hors du dépôt).
    'sources' => env('LIVRE_SOURCES'),

    /*
    | Extraits feuilletables
    | Les masques sont en pixels sur l'image d'origine (1275 × 2062).
    | Ils sont peints dans la teinte du papier, directement dans l'image.
    */
    'extraits' => [
        [
            'id' => 'extrait-1-thanksgiving',
            'titre' => 'Thanksgiving',
            'premiere_page' => 161,
            'derniere_page' => 171,
            'dossier' => 'extrait-1-thanksgiving',
            'fichier' => 'page-{n}.png',
            'masques' => [
                ['page' => 161, 'x' => 0, 'y' => 175, 'largeur' => 1275, 'hauteur' => 115],
                ['page' => 171, 'x' => 0, 'y' => 1010, 'largeur' => 1275, 'hauteur' => 890],
            ],
        ],
    ],

    // Qualité des images WebP produites (0 à 100).
    'qualite_webp' => 90,

];
