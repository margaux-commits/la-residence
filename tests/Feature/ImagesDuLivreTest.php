<?php

namespace Tests\Feature;

use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use Tests\TestCase;

/**
 * Garde-fous sur les images du livre.
 * Lancer avec : php artisan test
 */
class ImagesDuLivreTest extends TestCase
{
    /** Dossiers du projet qui ne sont jamais publiés ni commités. */
    private const IGNORES = ['vendor', 'node_modules', '.git'];

    /** Écart toléré par canal de couleur (la compression WebP bouge un peu les teintes). */
    private const TOLERANCE = 6;

    public function test_aucun_png_dans_le_projet(): void
    {
        $png = array_filter(
            $this->fichiersDuProjet(),
            fn (string $chemin) => strtolower(pathinfo($chemin, PATHINFO_EXTENSION)) === 'png',
        );

        $this->assertSame([], array_values($png), 'Des PNG se trouvent dans le projet.');
    }

    public function test_public_livre_ne_contient_que_du_webp(): void
    {
        $autres = array_filter(
            $this->fichiersDuProjet(public_path('livre')),
            fn (string $chemin) => pathinfo($chemin, PATHINFO_EXTENSION) !== 'webp',
        );

        $this->assertSame([], array_values($autres), 'public/livre/ contient autre chose que du WebP.');
    }

    public function test_aucun_original_copie_dans_le_projet(): void
    {
        $sources = config('livre.sources');

        if (! $sources || ! is_dir($sources)) {
            $this->markTestSkipped('LIVRE_SOURCES absent : comparaison avec les originaux impossible.');
        }

        // Empreinte de chaque original, rangée par taille pour aller vite.
        $originaux = [];
        foreach ($this->fichiers($sources) as $chemin) {
            $originaux[filesize($chemin)][sha1_file($chemin)] = $chemin;
        }

        $copies = [];
        foreach ($this->fichiersDuProjet() as $chemin) {
            $taille = filesize($chemin);

            if (isset($originaux[$taille][sha1_file($chemin)])) {
                $copies[] = $chemin;
            }
        }

        $this->assertSame([], $copies, 'Des fichiers originaux du livre ont été copiés dans le projet.');
    }

    public function test_les_masques_sont_peints_dans_la_teinte_du_papier(): void
    {
        $papier = array_map('hexdec', str_split(ltrim(
            config('livre.papier.teintes.'.config('livre.papier.teinte')), '#'
        ), 2));

        foreach (config('livre.extraits') as $extrait) {
            foreach ($extrait['masques'] as $masque) {
                $fichier = public_path("livre/{$extrait['id']}/page-{$masque['page']}.webp");
                $this->assertFileExists($fichier, 'Lance d\'abord : php artisan livre:images');

                $image = imagecreatefromwebp($fichier);

                // On vérifie un pixel sur trois dans tout le rectangle masqué.
                for ($y = $masque['y']; $y < $masque['y'] + $masque['hauteur']; $y += 3) {
                    for ($x = $masque['x']; $x < $masque['x'] + $masque['largeur']; $x += 3) {
                        $rvb = imagecolorsforindex($image, imagecolorat($image, $x, $y));

                        foreach (['red', 'green', 'blue'] as $i => $canal) {
                            $ecart = abs($rvb[$canal] - $papier[$i]);

                            $this->assertLessThanOrEqual(
                                self::TOLERANCE,
                                $ecart,
                                "p. {$masque['page']} : pixel ({$x}, {$y}) n'est pas de la teinte du papier.",
                            );
                        }
                    }
                }
            }
        }
    }

    /** Tous les fichiers du projet, hors dossiers ignorés. */
    private function fichiersDuProjet(?string $dossier = null): array
    {
        return $this->fichiers($dossier ?? base_path(), self::IGNORES);
    }

    private function fichiers(string $dossier, array $ignores = []): array
    {
        if (! is_dir($dossier)) {
            return [];
        }

        $iterateur = new RecursiveIteratorIterator(
            new \RecursiveCallbackFilterIterator(
                new RecursiveDirectoryIterator($dossier, RecursiveDirectoryIterator::SKIP_DOTS),
                fn ($fichier) => ! ($fichier->isDir() && in_array($fichier->getFilename(), $ignores, true)),
            ),
        );

        $fichiers = [];
        foreach ($iterateur as $fichier) {
            if ($fichier->isFile()) {
                $fichiers[] = $fichier->getPathname();
            }
        }

        return $fichiers;
    }
}
