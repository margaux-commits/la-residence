import * as THREE from 'three';

// Textures dessinées en code : la tranche des pages et le grain de la toile.
// Aucune image à fournir, et elles suivent la teinte du papier de la config.

// Tranche des pages : une fine ligne par feuille, légèrement irrégulière.
// sens = 'vertical' (lignes verticales) ou 'horizontal'.
export function texturePapierTranche(couleurPapier, feuilles, sens) {
    const taille = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = taille;
    const ctx = canvas.getContext('2d');

    const base = new THREE.Color(couleurPapier).multiplyScalar(0.94);
    const pas = taille / feuilles;

    for (let i = 0; i < feuilles; i++) {
        // Chaque feuille un peu plus claire ou plus sombre que sa voisine.
        const variation = 0.9 + Math.random() * 0.12;
        const couleur = base.clone().multiplyScalar(variation);
        ctx.fillStyle = couleur.getStyle();
        ctx.fillRect(i * pas, 0, Math.ceil(pas), taille);

        // Le léger creux entre deux feuilles.
        ctx.fillStyle = 'rgba(60, 45, 30, 0.10)';
        ctx.fillRect(i * pas, 0, Math.max(1, pas * 0.18), taille);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;

    if (sens === 'horizontal') {
        texture.center.set(0.5, 0.5);
        texture.rotation = Math.PI / 2;
    }

    return texture;
}

// Relief de toile (finition « toile ») : un tissage fin en niveaux de gris.
export function textureToile() {
    const taille = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = taille;
    const ctx = canvas.getContext('2d');

    for (let y = 0; y < taille; y++) {
        for (let x = 0; x < taille; x++) {
            const fil = (x % 4 < 2) !== (y % 4 < 2) ? 150 : 105;
            const bruit = fil + (Math.random() - 0.5) * 40;
            ctx.fillStyle = `rgb(${bruit},${bruit},${bruit})`;
            ctx.fillRect(x, y, 1, 1);
        }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(12, 20);

    return texture;
}
