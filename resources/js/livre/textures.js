import * as THREE from 'three';

// Textures dessinées en code : la tranche des pages et le grain de la toile.
// Aucune image à fournir, et elles suivent la teinte du papier de la config.

// Tranche des pages : une fine ligne par feuille, légèrement irrégulière.
// Les lignes sont horizontales ; la texture contient LIGNES_TRANCHE feuilles
// et se répète sur toute l'épaisseur du livre.
export const LIGNES_TRANCHE = 64;

export function textureTranche(couleurPapier) {
    const pas = 8;
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = LIGNES_TRANCHE * pas;
    const ctx = canvas.getContext('2d');

    const base = new THREE.Color(couleurPapier).multiplyScalar(0.94);

    for (let i = 0; i < LIGNES_TRANCHE; i++) {
        // Chaque feuille un peu plus claire ou plus sombre que sa voisine.
        const couleur = base.clone().multiplyScalar(0.9 + Math.random() * 0.12);
        ctx.fillStyle = couleur.getStyle();
        ctx.fillRect(0, i * pas, canvas.width, pas);

        // Le léger creux entre deux feuilles.
        ctx.fillStyle = 'rgba(60, 45, 30, 0.12)';
        ctx.fillRect(0, i * pas, canvas.width, 1);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;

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

// Grain du papier : un bruit très fin, utilisé comme relief sur les pages.
export function textureGrain() {
    const taille = 512;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = taille;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(taille, taille);

    for (let i = 0; i < taille * taille; i++) {
        // Bruit fin + quelques fibres plus marquées.
        const fibre = Math.random() < 0.015 ? -40 : 0;
        const v = 128 + (Math.random() - 0.5) * 50 + fibre;
        pixels.data.set([v, v, v, 255], i * 4);
    }
    ctx.putImageData(pixels, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 5);

    return texture;
}
