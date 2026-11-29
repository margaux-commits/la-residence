import * as THREE from 'three';
import { creerMatierePapier } from './matiere-papier.js';
import { ombreReliure } from './pile.js';

// La feuille qui tourne.
//
// Comment ça marche, en bref : la feuille est découpée en fines bandes depuis le dos.
// Chaque bande a un angle ; on les met bout à bout, donc la feuille garde toujours
// sa largeur (le papier ne s'étire pas). Près du dos, les bandes tournent tout de suite ;
// vers le bord, elles suivent avec retard : la feuille se courbe, comme du papier
// qui a un poids. Le coin du bas part un peu avant le haut, ce qui donne la courbe en biais.
//
// Repère : celui de la moitié droite du livre ouvert. x = 0 au dos, la feuille
// part à plat vers x positif et arrive retournée de l'autre côté du dos.

const BANDES = 48; // découpage dans la largeur
const RANGEES = 12; // découpage dans la hauteur (pour la courbe en biais)
const RETARD = 0.5; // retard du bord sur le dos (0 = feuille rigide ; plus grand = plus souple)
const AVANCE_DU_COIN = 0.35; // le bas de la feuille part avant le haut (0 = tout ensemble)
const DECOLLEMENT = 0.006; // la feuille flotte de 0,06 mm au-dessus de la page, pour ne pas se confondre avec elle

export function creerFeuille({ largeur, hauteur, papier, grain, angleOuvert }) {
    const groupe = new THREE.Group();
    groupe.visible = false;

    // --- Géométrie : une grille de (BANDES + 1) × (RANGEES + 1) points -----
    const nb = (BANDES + 1) * (RANGEES + 1);
    const positions = new THREE.BufferAttribute(new Float32Array(nb * 3), 3);
    const couleurs = new THREE.BufferAttribute(new Float32Array(nb * 3).fill(1), 3);
    const uvRecto = new Float32Array(nb * 2);
    const uvVerso = new Float32Array(nb * 2);
    const indices = [];

    const point = (i, j) => j * (BANDES + 1) + i; // i : bande (depuis le dos), j : rangée (depuis le bas)

    for (let j = 0; j <= RANGEES; j++) {
        for (let i = 0; i <= BANDES; i++) {
            const k = point(i, j);
            const s = i / BANDES;
            const v = j / RANGEES;
            uvRecto.set([s, v], k * 2);
            uvVerso.set([1 - s, v], k * 2); // le verso se lit de l'autre côté
            if (i < BANDES && j < RANGEES) {
                const a = point(i, j), b = point(i + 1, j), c = point(i, j + 1), d = point(i + 1, j + 1);
                indices.push(a, b, c, c, b, d);
            }
        }
    }

    // Deux faces qui partagent la même forme, chacune avec son image.
    function face(uv, cote) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', positions);
        geo.setAttribute('color', couleurs);
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geo.setIndex(indices);
        const papierFace = creerMatierePapier({ papier, grain, ombres: true, cote });
        const maillage = new THREE.Mesh(geo, papierFace.matiere);
        maillage.castShadow = true;
        maillage.receiveShadow = true;
        maillage.frustumCulled = false;
        groupe.add(maillage);
        return { geo, papierFace };
    }
    const recto = face(uvRecto, THREE.FrontSide);
    const verso = face(uvVerso, THREE.BackSide);

    // Angle d'arrivée : de l'autre côté du dos, en tenant compte du V du livre ouvert.
    const arrivee = Math.PI - 2 * angleOuvert;
    const pas = largeur / BANDES;
    const lissage = (x) => x * x * (3 - 2 * x);

    // Pose la feuille. progres : 0 = à plat à droite, 1 = posée à gauche.
    // sens : +1 si on tourne vers l'avant, -1 vers l'arrière (le bord est en retard dans le sens du mouvement).
    function poser(progres, sens, creux) {
        for (let j = 0; j <= RANGEES; j++) {
            const v = j / RANGEES;
            let x = 0;
            let z = -creux + DECOLLEMENT;

            for (let i = 0; i <= BANDES; i++) {
                const s = i / BANDES;

                // Où en est cette bande ? Le bord et le haut sont en retard.
                const retard = Math.pow(s, 1.3) * (1 - AVANCE_DU_COIN + AVANCE_DU_COIN * v);
                const t = sens > 0 ? progres : 1 - progres;
                const local = Math.min(1, Math.max(0, t * (1 + RETARD) - RETARD * retard));
                const avance = sens > 0 ? lissage(local) : 1 - lissage(local);

                // Angle de la bande : la pente de la page posée à droite (même creux que les piles),
                // puis la même pente en miroir une fois posée à gauche.
                const pente = Math.atan(3 * creux * Math.pow(1 - s, 2) / largeur);
                const angle = pente + (arrivee - 2 * pente) * avance;

                const k = point(i, j);
                positions.setXYZ(k, x, (v - 0.5) * hauteur, z);

                // L'ombre du pli s'efface quand la feuille se soulève, et revient quand elle se pose.
                const ombre = 1 - (1 - ombreReliure(s)) * (1 - Math.sin(Math.PI * avance));
                couleurs.setXYZ(k, ombre, ombre, ombre);

                x += Math.cos(angle) * pas;
                z += Math.sin(angle) * pas;
            }
        }
        positions.needsUpdate = true;
        couleurs.needsUpdate = true;
        recto.geo.computeVertexNormals();
        // Le verso partage la même forme, donc les mêmes normales.
        verso.geo.setAttribute('normal', recto.geo.attributes.normal);
    }

    return {
        groupe,
        poser,

        // Images des deux faces (null = page neutre).
        definirPages(imageRecto, imageVerso) {
            recto.papierFace.definir(imageRecto, imageVerso);
            verso.papierFace.definir(imageVerso, imageRecto);
        },
    };
}
