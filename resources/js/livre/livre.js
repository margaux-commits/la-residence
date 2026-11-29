import * as THREE from 'three';
import { textureGrain, textureTranche, textureToile } from './textures.js';
import { creerPile } from './pile.js';
import { creerFeuille } from './feuille.js';

// Construit le livre à partir de config/livre.php.
// Unité : 1 = 1 cm. Livre fermé : le dos est à gauche (x = 0), la tranche à droite,
// la 1re de couverture face à nous (z positif).
//
// Le livre est fait de deux moitiés :
// - à droite : 4e de couverture + pages de la page d'ouverture jusqu'à la fin ;
// - à gauche : 1re de couverture + pages du début, qui pivotent autour du dos
//   pour ouvrir le livre.

const EPAISSEUR_COUVERTURE = 0.03; // carton souple d'un poche, ≈ 0,3 mm
const RETRAIT_PAGES = 0.04; // les pages sont un tout petit peu en retrait de la couverture
const CREUX_OUVERT = 0.5; // profondeur de la courbe des pages vers la reliure, livre ouvert (cm)
const ANGLE_V = 0.12; // inclinaison de chaque moitié du livre ouvert (radians, ≈ 7°)
const SOUPLESSE = 0.05; // courbure maximale de la couverture pendant l'ouverture
const COULEUR_BORD_COUVERTURE = '#1b1511';
const COULEUR_INTERIEUR_COUVERTURE = '#f4f1ea';
const COULEUR_FOND_DU_PLI = '#7d746a'; // l'intérieur du dos, vu au fond du pli quand le livre est ouvert

// Les trois finitions possibles de la couverture.
const FINITIONS = {
    mat: { roughness: 0.72, clearcoat: 0, reflets: 1 },
    brillant: { roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, reflets: 4 },
    toile: { roughness: 0.92, clearcoat: 0, reflets: 0.8, relief: true },
};

export function creerLivre(config, rendu, environnement = null) {
    const largeur = config.format_cm.largeur;
    const hauteur = config.format_cm.hauteur;
    const epaisseur = config.epaisseur_cm;
    const c = EPAISSEUR_COUVERTURE;

    // Répartition des feuilles de part et d'autre de la page d'ouverture.
    const epaisseurPages = epaisseur - c * 2;
    const feuilles = config.pages / 2;
    const feuillesParCm = feuilles / epaisseurPages;
    const epaisseurGauche = epaisseurPages * (config.page_ouverture / 2) / feuilles;
    const epaisseurDroite = epaisseurPages - epaisseurGauche;
    const zOuverture = -epaisseur / 2 + c + epaisseurDroite; // le plan où le livre s'ouvre

    // --- Images ------------------------------------------------------------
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

    // Pages de l'extrait : chargées une fois, gardées en mémoire.
    const imagesPages = Object.assign({}, ...config.extraits.map((e) => e.images));
    const texturesPages = {};
    function texturePage(numero) {
        if (!imagesPages[numero]) return null; // page neutre
        texturesPages[numero] ??= image(imagesPages[numero]);
        return texturesPages[numero];
    }

    // --- Matières ----------------------------------------------------------
    const finition = FINITIONS[config.finition] ?? FINITIONS.mat;
    const relief = finition.relief ? textureToile() : null;

    function matiereCouverture(texture, couleur = '#ffffff') {
        return new THREE.MeshPhysicalMaterial({
            map: texture,
            color: texture ? '#ffffff' : couleur,
            roughness: finition.roughness,
            clearcoat: finition.clearcoat,
            clearcoatRoughness: finition.clearcoatRoughness ?? 0,
            // Reflets de la pièce autour du livre : forts sur une couverture brillante.
            envMap: environnement,
            envMapIntensity: finition.reflets * 0.35,
            bumpMap: relief,
            bumpScale: relief ? 0.6 : 0,
        });
    }

    const bord = new THREE.MeshStandardMaterial({ color: COULEUR_BORD_COUVERTURE, roughness: 0.8 });
    const interieur = new THREE.MeshStandardMaterial({ color: COULEUR_INTERIEUR_COUVERTURE, roughness: 0.9 });
    const fondDuPli = new THREE.MeshStandardMaterial({ color: COULEUR_FOND_DU_PLI, roughness: 1 });
    const grain = textureGrain();
    const tranche = new THREE.MeshStandardMaterial({
        map: textureTranche(config.papier),
        roughness: 0.95,
        side: THREE.DoubleSide,
    });

    // Le dos est coupé en deux au plan d'ouverture : chaque moitié garde sa part d'image.
    const imageDos = image(config.couverture.dos);
    function partDuDos(debut, fin) {
        if (!imageDos) return matiereCouverture(null, COULEUR_BORD_COUVERTURE);
        const texture = imageDos.clone();
        texture.offset.x = debut;
        texture.repeat.x = fin - debut;
        return matiereCouverture(texture);
    }

    // L'ordre des faces d'une boîte : droite, gauche, haut, bas, avant, arrière.
    function boite(l, h, p, matieres) {
        const maillage = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), matieres);
        maillage.castShadow = true;
        maillage.receiveShadow = true;
        return maillage;
    }

    function pile(epaisseurPile, retournee, deformer) {
        return creerPile({
            largeur: largeur - RETRAIT_PAGES,
            hauteur: hauteur - RETRAIT_PAGES * 2,
            epaisseur: epaisseurPile,
            papier: config.papier,
            tranche,
            grain,
            feuillesParCm,
            retournee,
            deformer,
        });
    }

    // --- Souplesse ---------------------------------------------------------
    // Pendant l'ouverture, la moitié qui tourne se courbe un peu : le bord
    // extérieur suit avec retard, comme une couverture souple.
    // `courbure` = 0 : tout droit. Positive ou négative selon le sens du mouvement.
    let courbure = 0;
    let creuxActuel = 0; // creux actuel des pages vers la reliure (suivi pour la feuille qui tourne)

    // Courbe un point (x, z) du repère du pivot autour d'un cercle de rayon 1 / courbure.
    function plier(x, z) {
        if (Math.abs(courbure) < 1e-5) return [x, z];
        const rayon = 1 / courbure;
        const angle = x * courbure;
        const r = rayon - z;
        return [r * Math.sin(angle), rayon - r * Math.cos(angle)];
    }

    // --- Assemblage --------------------------------------------------------
    const livre = new THREE.Group();
    const corps = new THREE.Group(); // décalé pour que le livre tourne autour de son centre
    livre.add(corps);

    // Les deux moitiés pivotent autour du dos, au plan d'ouverture (entre p. 160 et 161).
    // Dans chaque pivot, z = 0 est ce plan.
    const pivotDroit = new THREE.Group();
    const pivotGauche = new THREE.Group();
    pivotDroit.position.z = pivotGauche.position.z = zOuverture;
    corps.add(pivotDroit, pivotGauche);

    // Moitié droite : 4e de couverture, pages de droite, bas du dos.
    const quatrieme = boite(largeur, hauteur, c, [
        bord, bord, bord, bord, interieur, matiereCouverture(image(config.couverture.quatrieme)),
    ]);
    quatrieme.position.set(largeur / 2, 0, -epaisseurDroite - c / 2);

    const pileDroite = pile(epaisseurDroite, false);
    pileDroite.groupe.position.z = -epaisseurDroite;

    const partDroite = (epaisseurDroite + c) / epaisseur;
    // Faces du dos : l'extérieur porte l'image, l'intérieur (côté pages) se fond dans l'ombre du pli.
    const dosBas = boite(c, hauteur, epaisseurDroite + c, [
        fondDuPli, partDuDos(0, partDroite), bord, bord, fondDuPli, fondDuPli,
    ]);
    dosBas.position.set(-c / 2, 0, -(epaisseurDroite + c) / 2);

    pivotDroit.add(quatrieme, pileDroite.groupe, dosBas);

    // Moitié gauche : 1re de couverture, pages du début, haut du dos.
    // Sa pile est retournée (sa page visible regarde vers la moitié droite) :
    // on convertit ses points dans le repère du pivot pour la courber.
    const pileGauche = pile(epaisseurGauche, true, (x, z) => {
        const [xp, zp] = plier(x, epaisseurGauche - z);
        return [xp, epaisseurGauche - zp];
    });
    pileGauche.groupe.rotation.x = Math.PI;
    pileGauche.groupe.position.z = epaisseurGauche;

    // La 1re de couverture est découpée dans sa largeur pour pouvoir se courber.
    const premiere = new THREE.Mesh(
        new THREE.BoxGeometry(largeur, hauteur, c, 32, 1, 1),
        [bord, bord, bord, bord, matiereCouverture(image(config.couverture.premiere)), interieur],
    );
    premiere.castShadow = premiere.receiveShadow = true;
    premiere.position.set(largeur / 2, 0, epaisseurGauche + c / 2);
    const formePremiere = premiere.geometry.attributes.position.array.slice();

    function courberPremiere() {
        const pos = premiere.geometry.attributes.position;
        const { x: ox, z: oz } = premiere.position;
        for (let k = 0; k < pos.count; k++) {
            const [xp, zp] = plier(formePremiere[k * 3] + ox, formePremiere[k * 3 + 2] + oz);
            pos.setXYZ(k, xp - ox, formePremiere[k * 3 + 1], zp - oz);
        }
        pos.needsUpdate = true;
        premiere.geometry.computeVertexNormals();
        premiere.geometry.computeBoundingSphere();
    }

    const dosHaut = boite(c, hauteur, epaisseurGauche + c, [
        fondDuPli, partDuDos(partDroite, 1), bord, bord, fondDuPli, fondDuPli,
    ]);
    dosHaut.position.set(-c / 2, 0, (epaisseurGauche + c) / 2);

    pivotGauche.add(pileGauche.groupe, premiere, dosHaut);

    // --- Ouverture ---------------------------------------------------------
    // progres : 0 = fermé, 1 = ouvert. sens : +1 pendant qu'on ouvre, -1 pendant qu'on ferme.
    function definirOuverture(progres, sens = 1) {
        // Ouvert, les deux moitiés forment un léger V, comme un livre tenu en main.
        pivotGauche.rotation.y = -(Math.PI - ANGLE_V) * progres;
        pivotDroit.rotation.y = -ANGLE_V * progres;

        // Fermé, le livre tourne autour de son centre ; ouvert, autour du dos.
        corps.position.x = -largeur / 2 * (1 - progres);

        // Souplesse : la courbure est la plus forte au milieu du mouvement, nulle aux deux bouts.
        const nouvelle = -sens * SOUPLESSE * Math.sin(Math.PI * progres);
        const aCourber = nouvelle !== courbure;
        courbure = nouvelle;

        // Les pages se creusent vers la reliure à mesure que le livre s'ouvre.
        const creux = CREUX_OUVERT * Math.sin(Math.min(1, progres) * Math.PI / 2);
        creuxActuel = creux;
        pileDroite.definirCreux(creux);
        pileGauche.definirCreux(creux);
        if (aCourber) {
            pileGauche.actualiser();
            courberPremiere();
        }

        // Le dos s'abaisse d'autant, pour ne pas dépasser des pages au fond du pli.
        raccourcir(dosBas, epaisseurDroite + c, creux, -1);
        raccourcir(dosHaut, epaisseurGauche + c, creux, +1);
    }

    // Raccourcit une moitié du dos de `creux` côté pages (z = 0 dans le pivot).
    // `sens` : +1 si la moitié s'étend vers z positif, -1 vers z négatif.
    // On l'abaisse un peu plus que le creux, pour qu'il reste caché quand on penche le livre.
    function raccourcir(partie, longueur, creux, sens) {
        const reste = longueur - Math.min(longueur * 0.85, creux * 2);
        partie.scale.z = reste / longueur;
        partie.position.z = sens * (longueur - reste / 2);
    }
    definirOuverture(0);

    // --- Feuilletage -------------------------------------------------------
    let pageGauche = config.page_ouverture; // page de gauche de la double page affichée

    // Affiche une double page (gauche paire, droite impaire).
    // Chaque page reçoit aussi son verso, qu'on devine par transparence.
    function afficherDoublePage(gauche) {
        pageGauche = gauche;
        pileGauche.definirPage(texturePage(gauche), texturePage(gauche - 1));
        pileDroite.definirPage(texturePage(gauche + 1), texturePage(gauche + 2));
    }
    afficherDoublePage(config.page_ouverture);

    // La feuille qui tourne, placée au dos, dans le repère de la moitié droite.
    const feuille = creerFeuille({
        largeur: largeur - RETRAIT_PAGES,
        hauteur: hauteur - RETRAIT_PAGES * 2,
        papier: config.papier,
        grain,
        angleOuvert: ANGLE_V,
    });
    feuille.groupe.position.z = zOuverture;
    corps.add(feuille.groupe);

    // Prépare le tour d'une feuille. sens : +1 = page suivante, -1 = page précédente.
    // Pendant le tour, la page qui apparaît dessous est déjà affichée sur la pile.
    function commencerTour(sens) {
        const g = pageGauche;
        if (sens > 0) {
            feuille.definirPages(texturePage(g + 1), texturePage(g + 2));
            pileDroite.definirPage(texturePage(g + 3), texturePage(g + 4));
        } else {
            feuille.definirPages(texturePage(g - 1), texturePage(g));
            pileGauche.definirPage(texturePage(g - 2), texturePage(g - 3));
        }
        feuille.groupe.rotation.y = pivotDroit.rotation.y;
        feuille.groupe.visible = true;
        poserTour(sens > 0 ? 0 : 1, sens);
    }

    // progres : 0 = feuille à droite, 1 = feuille à gauche.
    function poserTour(progres, sens) {
        feuille.poser(progres, sens, creuxActuel);
    }

    function finirTour(sens) {
        feuille.groupe.visible = false;
        afficherDoublePage(pageGauche + 2 * sens);
    }

    // Charge à l'avance toutes les pages de l'extrait (pour que le feuilletage soit fluide).
    function prechargerPages() {
        Object.keys(imagesPages).forEach((n) => texturePage(Number(n)));
    }

    // Côté du livre ouvert sous un point (en coordonnées du monde) : 'gauche' ou 'droite'.
    function cote(pointMonde) {
        return corps.worldToLocal(pointMonde.clone()).x < 0 ? 'gauche' : 'droite';
    }

    return {
        groupe: livre,
        dimensions: { largeur, hauteur, epaisseur },
        pret: Promise.all(chargements),
        definirOuverture,
        afficherDoublePage,
        commencerTour,
        poserTour,
        finirTour,
        prechargerPages,
        cote,
        pageGauche: () => pageGauche,
    };
}
