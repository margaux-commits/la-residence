import * as THREE from 'three';
import { texturePapierTranche, textureToile } from './textures.js';

// Construit le livre fermé à partir de config/livre.php.
// Unité : 1 = 1 cm. Le dos est à gauche (x = 0), la tranche à droite (x = largeur).

const EPAISSEUR_COUVERTURE = 0.03; // carton souple d'un poche, ≈ 0,3 mm
const COULEUR_BORD_COUVERTURE = '#1b1511';
const COULEUR_INTERIEUR_COUVERTURE = '#f4f1ea';

// Les trois finitions possibles de la couverture.
const FINITIONS = {
    mat: { roughness: 0.72, clearcoat: 0 },
    brillant: { roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.08 },
    toile: { roughness: 0.92, clearcoat: 0, relief: true },
};

export function creerLivre(config, rendu) {
    const largeur = config.format_cm.largeur;
    const hauteur = config.format_cm.hauteur;
    const epaisseur = config.epaisseur_cm;
    const c = EPAISSEUR_COUVERTURE;
    const feuilles = Math.round(config.pages / 2);

    const chargeur = new THREE.TextureLoader();
    const anisotropie = rendu.capabilities.getMaxAnisotropy();
    const chargements = [];

    function image(url) {
        if (!url) return null;
        let texture;
        chargements.push(new Promise((fini) => {
            texture = chargeur.load(url, fini, undefined, fini);
        }));
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = anisotropie;
        return texture;
    }

    const finition = FINITIONS[config.finition] ?? FINITIONS.mat;
    const relief = finition.relief ? textureToile() : null;

    function matiereCouverture(texture, couleur = '#ffffff') {
        return new THREE.MeshPhysicalMaterial({
            map: texture,
            color: texture ? '#ffffff' : couleur,
            roughness: finition.roughness,
            clearcoat: finition.clearcoat,
            clearcoatRoughness: finition.clearcoatRoughness ?? 0,
            bumpMap: relief,
            bumpScale: relief ? 0.6 : 0,
        });
    }

    const bord = new THREE.MeshStandardMaterial({ color: COULEUR_BORD_COUVERTURE, roughness: 0.8 });
    const interieur = new THREE.MeshStandardMaterial({ color: COULEUR_INTERIEUR_COUVERTURE, roughness: 0.9 });
    const papier = new THREE.MeshStandardMaterial({ color: config.papier, roughness: 0.95 });
    const trancheVerticale = new THREE.MeshStandardMaterial({
        map: texturePapierTranche(config.papier, feuilles, 'vertical'),
        roughness: 0.95,
    });
    const trancheHorizontale = new THREE.MeshStandardMaterial({
        map: texturePapierTranche(config.papier, feuilles, 'horizontal'),
        roughness: 0.95,
    });

    // L'ordre des faces d'une boîte : droite, gauche, haut, bas, avant, arrière.
    function boite(l, h, p, matieres) {
        const maillage = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), matieres);
        maillage.castShadow = true;
        maillage.receiveShadow = true;
        return maillage;
    }

    const livre = new THREE.Group();
    const corps = new THREE.Group(); // décalé pour que le livre tourne autour de son centre
    corps.position.x = -largeur / 2;
    livre.add(corps);

    // Bloc de pages, un tout petit peu en retrait de la couverture.
    const retrait = 0.04;
    const bloc = boite(largeur - retrait, hauteur - retrait * 2, epaisseur - c * 2, [
        trancheVerticale, papier, trancheHorizontale, trancheHorizontale, papier, papier,
    ]);
    bloc.position.x = (largeur - retrait) / 2;
    corps.add(bloc);

    // 1re de couverture, dans un pivot placé au dos (pour l'ouverture à l'étape 3).
    const pivotPremiere = new THREE.Group();
    pivotPremiere.position.set(0, 0, epaisseur / 2 - c / 2);
    const premiere = boite(largeur, hauteur, c, [
        bord, bord, bord, bord, matiereCouverture(image(config.couverture.premiere)), interieur,
    ]);
    premiere.position.x = largeur / 2;
    pivotPremiere.add(premiere);
    corps.add(pivotPremiere);

    // 4e de couverture.
    const quatrieme = boite(largeur, hauteur, c, [
        bord, bord, bord, bord, interieur, matiereCouverture(image(config.couverture.quatrieme)),
    ]);
    quatrieme.position.set(largeur / 2, 0, -epaisseur / 2 + c / 2);
    corps.add(quatrieme);

    // Dos : son image se lit de bas en haut, 1re de couverture à droite.
    const dos = boite(c, hauteur, epaisseur, [
        bord, matiereCouverture(image(config.couverture.dos), COULEUR_BORD_COUVERTURE), bord, bord, bord, bord,
    ]);
    dos.position.x = -c / 2;
    corps.add(dos);

    return {
        groupe: livre,
        parties: { corps, bloc, pivotPremiere, premiere, quatrieme, dos },
        pret: Promise.all(chargements),
    };
}
