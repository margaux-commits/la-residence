<?php

namespace App\Support;

/**
 * Transforme config/livre.php en données pour le JavaScript.
 * Seules les informations utiles à l'affichage partent vers le navigateur
 * (jamais le chemin des originaux).
 */
class Livre
{
    public static function pourJavascript(): array
    {
        $config = config('livre');

        return [
            'titre' => $config['titre'],
            'format_cm' => $config['format_cm'],
            'epaisseur_cm' => $config['epaisseur_cm'],
            'pages' => $config['pages'],
            // Le livre s'ouvre sur la double page qui contient le début de l'extrait :
            // la page de gauche est toujours paire (ex. 160 | 161).
            'page_ouverture' => self::pageGauche($config['extraits'][0]['premiere_page']),
            // Dernière double page feuilletable : celle qui suit la fin de l'extrait
            // (ex. 172 | 173, pages neutres), pour qu'on voie l'extrait se terminer.
            'page_fin' => self::pageGauche($config['extraits'][0]['derniere_page']) + 2,
            'finition' => $config['couverture']['finition'],
            'papier' => $config['papier']['teintes'][$config['papier']['teinte']],
            'couverture' => [
                'premiere' => self::image('livre/couverture/premiere.webp'),
                'quatrieme' => self::image('livre/couverture/quatrieme.webp'),
                'dos' => self::image('livre/couverture/dos.webp'),
            ],
            'extraits' => array_map(fn (array $extrait) => [
                'id' => $extrait['id'],
                'premiere_page' => $extrait['premiere_page'],
                'derniere_page' => $extrait['derniere_page'],
                'images' => collect(range($extrait['premiere_page'], $extrait['derniere_page']))
                    ->mapWithKeys(fn (int $n) => [$n => self::image("livre/{$extrait['id']}/page-{$n}.webp")])
                    ->all(),
            ], $config['extraits']),
        ];
    }

    /** Numéro de la page de gauche (paire) de la double page qui contient $page. */
    private static function pageGauche(int $page): int
    {
        return $page % 2 === 0 ? $page : $page - 1;
    }

    /** Adresse de l'image, ou null si elle n'a pas encore été préparée. */
    private static function image(string $chemin): ?string
    {
        return is_file(public_path($chemin)) ? asset($chemin) : null;
    }
}
