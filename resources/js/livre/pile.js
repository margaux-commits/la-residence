import * as THREE from 'three';
import { LIGNES_TRANCHE } from './textures.js';

// Une pile de pages (la moitié gauche ou droite du bloc).
//
// Repère local : le dos est en x = 0, la tranche en x = largeur,
// la pile va de z = 0 (contre la couverture) à z = épaisseur (la page visible).
// Quand le livre est ouvert, la page du dessus se creuse vers la reliure :
// c'est le « creux », de 0 (livre fermé, tout plat) à quelques millimètres.

const COLONNES = 40; // découpage de la page dans sa largeur (pour la courbe)
const OMBRE_RELIURE = 0.5; // force de l'ombre dans le pli (0 = aucune, 1 = noir)
const LARGEUR_OMBRE = 14; // plus c'est grand, plus l'ombre reste serrée contre le pli

export function creerPile({ largeur, hauteur, epaisseur, papier, tranche, feuillesParCm, retournee = false }) {
    const groupe = new THREE.Group();
    // La texture de tranche contient LIGNES_TRANCHE feuilles et se répète.
    const lignesParCm = feuillesParCm / LIGNES_TRANCHE;
    let creux = 0;

    // Hauteur de la page du dessus à la position s (0 = dos, 1 = tranche).
    const profil = (s) => epaisseur - creux * Math.pow(1 - s, 4);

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
            const ombre = 1 - OMBRE_RELIURE * Math.exp(-s * LARGEUR_OMBRE);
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

    const matierePage = new THREE.MeshStandardMaterial({ color: papier, roughness: 0.92, vertexColors: true });
    const dessus = new THREE.Mesh(dessusGeo, matierePage);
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

    // Recalcule la forme selon le creux actuel.
    function mettreEnForme() {
        for (let i = 0; i <= COLONNES; i++) {
            const s = i / COLONNES;
            const x = s * largeur;
            const z = profil(s);
            for (let j = 0; j < 2; j++) {
                positions.set([x, (j - 0.5) * hauteur, z], (i * 2 + j) * 3);
            }
            for (const bord of [tete, pied]) {
                const pos = bord.geometry.attributes.position;
                const uv = bord.geometry.attributes.uv;
                pos.setXYZ(i * 2, x, bord.userData.y, 0);
                pos.setXYZ(i * 2 + 1, x, bord.userData.y, z);
                uv.setXY(i * 2, s, 0);
                uv.setXY(i * 2 + 1, s, z * lignesParCm);
            }
        }
        dessusGeo.attributes.position.needsUpdate = true;
        dessusGeo.computeVertexNormals();
        for (const bord of [tete, pied]) {
            bord.geometry.attributes.position.needsUpdate = true;
            bord.geometry.attributes.uv.needsUpdate = true;
            bord.geometry.computeVertexNormals();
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

        // Image de la page visible ; null = page neutre (papier sans texte).
        definirPage(texture) {
            matierePage.map = texture;
            matierePage.color.set(texture ? '#ffffff' : papier);
            matierePage.needsUpdate = true;
        },
    };
}
