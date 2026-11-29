<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use RuntimeException;

/**
 * Prépare les images du livre pour le web.
 *
 * Lit les originaux dans le dossier LIVRE_SOURCES (hors du projet),
 * teinte les pages dans la couleur du papier, peint les masques
 * dans cette même couleur, et écrit uniquement des WebP dans public/livre/.
 *
 * Utilisation : php artisan livre:images
 */
class PreparerImages extends Command
{
    protected $signature = 'livre:images';

    protected $description = 'Prépare les pages de l\'extrait et la couverture (WebP, papier, masques)';

    /** Fichiers qui ne doivent jamais être lus, même par erreur. */
    private const INTERDITS = ['manuscrit', '_archive', 'la-residence-la-fiancee-poche'];

    /** Seuls formats acceptés en entrée (pas de PDF). */
    private const FORMATS = ['png', 'jpg', 'jpeg'];

    public function handle(): int
    {
        try {
            $this->preparer();
        } catch (RuntimeException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        $this->info('Images prêtes. Lance `php artisan test` pour vérifier les masques.');

        return self::SUCCESS;
    }

    private function preparer(): void
    {
        $sources = $this->dossierSources();
        $papier = $this->couleurPapier();
        $qualite = (int) config('livre.qualite_webp', 90);

        $this->info('Papier : '.config('livre.papier.teinte').' '.$this->hex($papier));

        // Pages des extraits
        foreach (config('livre.extraits') as $extrait) {
            $sortie = public_path('livre/'.$extrait['id']);
            File::deleteDirectory($sortie);
            File::ensureDirectoryExists($sortie);

            for ($n = $extrait['premiere_page']; $n <= $extrait['derniere_page']; $n++) {
                $fichier = $extrait['dossier'].'/'.str_replace('{n}', $n, $extrait['fichier']);
                $image = $this->ouvrir($sources, $fichier);
                $page = $this->surPapier($image, $papier);

                foreach ($extrait['masques'] as $masque) {
                    if ($masque['page'] === $n) {
                        $this->masquer($page, $masque, $papier);
                    }
                }

                imagewebp($page, "{$sortie}/page-{$n}.webp", $qualite);
                $this->line("  p. {$n} → public/livre/{$extrait['id']}/page-{$n}.webp");
            }
        }

        // Couverture : 1re, 4e, dos
        $sortie = public_path('livre/couverture');
        File::deleteDirectory($sortie);
        File::ensureDirectoryExists($sortie);

        foreach (['premiere', 'quatrieme', 'dos'] as $face) {
            $fichier = config("livre.couverture.{$face}");

            if (! is_file($sources.'/'.$fichier)) {
                $this->warn("  {$face} : fichier « {$fichier} » absent, ignoré pour l'instant.");

                continue;
            }

            $image = $this->ouvrir($sources, $fichier);
            imagewebp($image, "{$sortie}/{$face}.webp", $qualite);
            $this->line("  {$face} → public/livre/couverture/{$face}.webp");
        }
    }

    /** Le dossier des originaux doit exister et rester hors du projet. */
    private function dossierSources(): string
    {
        $chemin = config('livre.sources');

        if (! $chemin || ! is_dir($chemin)) {
            throw new RuntimeException('LIVRE_SOURCES est vide ou introuvable dans le fichier .env.');
        }

        $chemin = realpath($chemin);

        if (str_starts_with($chemin, realpath(base_path()))) {
            throw new RuntimeException('Les originaux doivent rester hors du projet.');
        }

        return $chemin;
    }

    /** Ouvre un original avec les garde-fous : bon dossier, bon format, rien d'interdit. */
    private function ouvrir(string $sources, string $relatif): \GdImage
    {
        $chemin = realpath($sources.'/'.$relatif);
        $format = strtolower(pathinfo($relatif, PATHINFO_EXTENSION));

        if (! $chemin || ! str_starts_with($chemin, $sources.DIRECTORY_SEPARATOR)) {
            throw new RuntimeException("Fichier introuvable ou hors du dossier des originaux : {$relatif}");
        }

        if (! in_array($format, self::FORMATS, true)) {
            throw new RuntimeException("Format refusé ({$format}) : {$relatif}");
        }

        foreach (self::INTERDITS as $interdit) {
            if (str_contains($chemin, $interdit)) {
                throw new RuntimeException("Fichier interdit : {$relatif}");
            }
        }

        $image = $format === 'png' ? imagecreatefrompng($chemin) : imagecreatefromjpeg($chemin);

        if (! $image) {
            throw new RuntimeException("Impossible de lire : {$relatif}");
        }

        return $image;
    }

    /**
     * Pose la page sur le papier : le blanc devient la teinte du papier,
     * le noir du texte reste noir (comme de l'encre sur du papier crème).
     */
    private function surPapier(\GdImage $image, array $papier): \GdImage
    {
        $largeur = imagesx($image);
        $hauteur = imagesy($image);

        $page = imagecreatetruecolor($largeur, $hauteur);
        imagefill($page, 0, 0, imagecolorallocate($page, ...$papier));

        imagelayereffect($page, IMG_EFFECT_MULTIPLY);
        imagecopy($page, $image, 0, 0, 0, 0, $largeur, $hauteur);
        imagelayereffect($page, IMG_EFFECT_REPLACE);

        return $page;
    }

    /** Peint un rectangle de masque dans la teinte du papier, dans l'image elle-même. */
    private function masquer(\GdImage $page, array $masque, array $papier): void
    {
        imagefilledrectangle(
            $page,
            $masque['x'],
            $masque['y'],
            $masque['x'] + $masque['largeur'] - 1,
            $masque['y'] + $masque['hauteur'] - 1,
            imagecolorallocate($page, ...$papier),
        );
    }

    /** Teinte du papier en [rouge, vert, bleu]. */
    private function couleurPapier(): array
    {
        $hex = ltrim(config('livre.papier.teintes.'.config('livre.papier.teinte')), '#');

        return array_map('hexdec', str_split($hex, 2));
    }

    private function hex(array $rvb): string
    {
        return vsprintf('#%02X%02X%02X', $rvb);
    }
}
