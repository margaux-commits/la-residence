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

    /** Adresse de l'image, ou null si elle n'a pas encore été préparée. */
    private static function image(string $chemin): ?string
    {
        return is_file(public_path($chemin)) ? asset($chemin) : null;
    }
}
