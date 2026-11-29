import * as THREE from 'three';
import { LIGNES_TRANCHE } from './textures.js';
import { creerMatierePapier } from './matiere-papier.js';

// Une pile de pages (la moitié gauche ou droite du bloc).
//
// Repère local : le dos est en x = 0, la tranche en x = largeur,
// la pile va de z = 0 (contre la couverture) à z = épaisseur (la page visible).
// Quand le livre est ouvert, la page du dessus se creuse vers la reliure :
// c'est le « creux », de 0 (livre fermé, tout plat) à quelques millimètres.
//
// `deformer(x, z)` (facultatif) plie toute la pile : il reçoit un point du repère
// local et renvoie sa nouvelle position [x, z]. Sert à la souplesse à l'ouverture.

const COLONNES = 40; // découpage de la page dans sa largeur (pour la courbe)
const OMBRE_RELIURE = 0.5; // force de l'ombre dans le pli (0 = aucune, 1 = noir)
const LARGEUR_OMBRE = 9; // plus c'est grand, plus l'ombre reste serrée contre le pli

// Luminosité de la page à la position s (0 = dos, 1 = tranche) : plus sombre dans le pli.
export function ombreReliure(s) {
    return 1 - OMBRE_RELIURE * Math.exp(-s * LARGEUR_OMBRE);
}

// Hauteur de la page du dessus par rapport au haut de la pile, à la position s :
// elle plonge vers la reliure de `creux` cm.
export function profilPage(s, creux) {
    return -creux * Math.pow(1 - s, 3);
}

export function creerPile({ largeur, hauteur, epaisseur, papier, tranche, grain, feuillesParCm, retournee = false, deformer = null }) {
    const groupe = new THREE.Group();
    // La texture de tranche contient LIGNES_TRANCHE feuilles et se répète.
    const lignesParCm = feuillesParCm / LIGNES_TRANCHE;
    let creux = 0;

    // Hauteur de la page du dessus à la position s (0 = dos, 1 = tranche).
    const profil = (s) => epaisseur + profilPage(s, creux);

    // --- La page du dessus -------------------------------------------------
    const nbSommets = (COLONNES + 1) * 2;
    const dessusGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(nbSommets * 3);
    const uvs = new Float32Array(nbSommets * 2);
    const couleurs = new Float32Array(nbSommets * 3);
    const indices = [];

    for (let i = 0; i <= COLONNES; i++) {
        const s = i / COLONNES;
        for (let j = 0; j < 2; j++) {
            const k = i * 2 + j;
            // La pile de gauche est retournée : on retourne l'image pour qu'elle se lise à l'endroit.
            uvs[k * 2] = retournee ? 1 - s : s;
            uvs[k * 2 + 1] = retournee ? 1 - j : j;
            // Ombre de la reliure : plus sombre près du dos, très vite atténuée.
            const ombre = ombreReliure(s);
            couleurs.set([ombre, ombre, ombre], k * 3);
        }
        if (i < COLONNES) {
            const a = i * 2;
            indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
    }

    dessusGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    dessusGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    dessusGeo.setAttribute('color', new THREE.BufferAttribute(couleurs, 3));
    dessusGeo.setIndex(indices);

    const papierPage = creerMatierePapier({ papier, grain, ombres: true });
    const dessus = new THREE.Mesh(dessusGeo, papierPage.matiere);
    dessus.receiveShadow = true;
    groupe.add(dessus);

    // --- La tête et le pied (haut et bas de la pile) -----------------------
    function bordCourbe(y) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nbSommets * 3), 3));
        const uv = new Float32Array(nbSommets * 2);
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geo.setIndex(indices);
        const maillage = new THREE.Mesh(geo, tranche);
        maillage.userData.y = y;
        maillage.castShadow = true;
        return maillage;
    }
    const tete = bordCourbe(hauteur / 2);
    const pied = bordCourbe(-hauteur / 2);
    groupe.add(tete, pied);

    // --- La tranche (côté opposé au dos) -----------------------------------
    const devantGeo = new THREE.BufferGeometry();
    devantGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
        largeur, -hauteur / 2, 0,
        largeur, hauteur / 2, 0,
        largeur, -hauteur / 2, epaisseur,
        largeur, hauteur / 2, epaisseur,
    ]), 3));
    // Les lignes de feuilles suivent l'épaisseur (v = hauteur dans la pile).
    devantGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([
        0, 0, 1, 0, 0, epaisseur * lignesParCm, 1, epaisseur * lignesParCm,
    ]), 2));
    devantGeo.setIndex([0, 2, 1, 1, 2, 3]);
    devantGeo.computeVertexNormals();
    const devant = new THREE.Mesh(devantGeo, tranche);
    devant.castShadow = true;
    groupe.add(devant);

    // Recalcule la forme selon le creux et la déformation actuels.
    const plier = (x, z) => (deformer ? deformer(x, z) : [x, z]);

    function mettreEnForme() {
        for (let i = 0; i <= COLONNES; i++) {
            const s = i / COLONNES;
            const x = s * largeur;
            const z = profil(s);
            const [xHaut, zHaut] = plier(x, z);
            const [xBas, zBas] = plier(x, 0);
            for (let j = 0; j < 2; j++) {
                positions.set([xHaut, (j - 0.5) * hauteur, zHaut], (i * 2 + j) * 3);
            }
            for (const bord of [tete, pied]) {
                const pos = bord.geometry.attributes.position;
                const uv = bord.geometry.attributes.uv;
                pos.setXYZ(i * 2, xBas, bord.userData.y, zBas);
                pos.setXYZ(i * 2 + 1, xHaut, bord.userData.y, zHaut);
                uv.setXY(i * 2, s, 0);
                uv.setXY(i * 2 + 1, s, z * lignesParCm);
            }
        }

        // La tranche suit le bord de la pile.
        const posDevant = devantGeo.attributes.position;
        const [xA, zA] = plier(largeur, 0);
        const [xB, zB] = plier(largeur, epaisseur);
        posDevant.setXYZ(0, xA, -hauteur / 2, zA);
        posDevant.setXYZ(1, xA, hauteur / 2, zA);
        posDevant.setXYZ(2, xB, -hauteur / 2, zB);
        posDevant.setXYZ(3, xB, hauteur / 2, zB);

        for (const geo of [dessusGeo, tete.geometry, pied.geometry, devantGeo]) {
            geo.attributes.position.needsUpdate = true;
            if (geo.attributes.uv) geo.attributes.uv.needsUpdate = true;
            geo.computeVertexNormals();
            geo.computeBoundingSphere();
        }
    }
    mettreEnForme();

    return {
        groupe,
        epaisseur,

        // Creux de la page vers la reliure (en cm), limité pour rester dans la pile.
        definirCreux(valeur) {
            const nouveau = Math.min(valeur, epaisseur * 0.8);
            if (nouveau === creux) return;
            creux = nouveau;
            mettreEnForme();
        },

        // À appeler quand la déformation change.
        actualiser: mettreEnForme,

        // Image de la page visible et de son verso (vu par transparence) ; null = page neutre.
        definirPage(recto, verso) {
            papierPage.definir(recto, verso);
        },
    };
}
