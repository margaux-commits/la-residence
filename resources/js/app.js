import * as THREE from 'three';
import { creerScene } from './livre/scene.js';
import { creerLivre } from './livre/livre.js';
import { creerControles, POSE_DEPART, POSE_OUVERT } from './livre/controles.js';
import { creerAnimateur, fondu, reduireAnimations, surChangement } from './livre/mouvement.js';

const DUREE_OUVERTURE = 1.3; // secondes
const DUREE_PAGE = 0.95; // durée d'un tour de page, en secondes
const INDICES = {
    ferme: 'Glisser pour tourner · Cliquer pour ouvrir',
    ouvert: 'Cliquer sur une page pour la tourner',
};
const REMPLISSAGE_FERME = 0.62; // part de l'écran occupée par le livre fermé
const REMPLISSAGE_OUVERT = 0.74; // … et par le livre ouvert

// Les réglages de config/livre.php, écrits dans la page par Laravel.
const config = JSON.parse(document.getElementById('livre-config')?.textContent ?? 'null');
const conteneur = document.querySelector('[data-livre]');

if (config && conteneur) {
    const { rendu, scene, camera, cadrer } = creerScene(conteneur);
    const livre = creerLivre(config, rendu, scene.environment);
    scene.add(livre.groupe);

    // La caméra s'approche à mesure que le livre s'ouvre.
    const { largeur, hauteur } = livre.dimensions;
    let ouverture = 0;
    function ouvrirA(progres, sens = 1) {
        ouverture = progres;
        livre.definirOuverture(progres, sens);
        cadrer((distance) => {
            const ferme = distance(largeur * 1.15, hauteur, REMPLISSAGE_FERME);
            const ouvert = distance(largeur * 2, hauteur, REMPLISSAGE_OUVERT);
            return ferme + (ouvert - ferme) * ouverture;
        });
    }
    ouvrirA(0);

    const animateur = creerAnimateur();
    const boutonFermer = document.querySelector('[data-fermer]');
    const indice = document.querySelector('[data-indice]');

    // --- État du livre : 'ferme', 'ouvert', ou 'en-mouvement' --------------
    let etat = 'ferme';

    // Le point du livre sous la souris (ou null).
    const rayon = new THREE.Raycaster();
    function pointSousLaSouris(e) {
        const rect = rendu.domElement.getBoundingClientRect();
        const souris = new THREE.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1,
        );
        rayon.setFromCamera(souris, camera);
        return rayon.intersectObject(livre.groupe, true)[0]?.point ?? null;
    }

    // Ouvre (vers = 1) ou ferme (vers = 0) le livre.
    async function basculer(vers) {
        etat = 'en-mouvement';
        const pose = vers === 1 ? POSE_OUVERT : POSE_DEPART;

        if (reduireAnimations()) {
            // Pas de mouvement : un simple fondu.
            await fondu(rendu.domElement, () => {
                ouvrirA(vers);
                controles.allerA(pose, true);
                redessiner();
            });
        } else {
            controles.allerA(pose);
            await animateur.lancer(DUREE_OUVERTURE, (p) => (vers === 1 ? ouvrirA(p, 1) : ouvrirA(1 - p, -1)));
        }

        etat = vers === 1 ? 'ouvert' : 'ferme';
        boutonFermer.hidden = etat !== 'ouvert';
        indice.textContent = INDICES[etat];
    }

    // --- Feuilletage --------------------------------------------------------
    // sens : +1 = page suivante, -1 = page précédente.
    const peutTourner = (sens) => {
        const g = livre.pageGauche() + 2 * sens;
        return g >= config.page_ouverture && g <= config.page_fin;
    };

    let tourEnAttente = 0; // un clic pendant qu'une page tourne est gardé pour juste après

    async function tournerPage(sens) {
        if (!peutTourner(sens)) return;
        etat = 'feuillette';

        if (reduireAnimations()) {
            // Pas de mouvement : la double page change en fondu.
            await fondu(rendu.domElement, () => {
                livre.afficherDoublePage(livre.pageGauche() + 2 * sens);
                redessiner();
            });
        } else {
            livre.commencerTour(sens);
            await animateur.lancer(DUREE_PAGE, (p) => livre.poserTour(sens > 0 ? p : 1 - p, sens));
            livre.finirTour(sens);
        }

        redessiner();
        etat = 'ouvert';

        if (tourEnAttente) {
            const suivant = Math.sign(tourEnAttente);
            tourEnAttente = 0;
            tournerPage(suivant);
        }
    }

    const actions = {
        ouvrir: () => etat === 'ferme' && basculer(1),
        fermer: () => etat === 'ouvert' && basculer(0),
        pageSuivante: () => (etat === 'ouvert' ? tournerPage(1) : etat === 'feuillette' && (tourEnAttente = 1)),
        pagePrecedente: () => (etat === 'ouvert' ? tournerPage(-1) : etat === 'feuillette' && (tourEnAttente = -1)),
    };

    const controles = creerControles(rendu.domElement, livre.groupe, {
        surClic: (e) => {
            const point = pointSousLaSouris(e);
            if (!point) return;
            if (etat === 'ferme') actions.ouvrir();
            else if (livre.cote(point) === 'droite') actions.pageSuivante();
            else actions.pagePrecedente();
        },
    });
    boutonFermer.addEventListener('click', actions.fermer);

    // --- Boucle de rendu : on ne redessine que lorsque quelque chose bouge --
    const horloge = new THREE.Timer();
    let aRedessiner = true;
    const redessiner = () => (aRedessiner = true);
    window.addEventListener('resize', redessiner);
    surChangement(redessiner);

    rendu.setAnimationLoop((temps) => {
        horloge.update(temps);
        const dt = Math.min(horloge.getDelta(), 0.05);
        if (animateur.mettreAJour(dt)) aRedessiner = true;
        if (controles.mettreAJour(dt)) aRedessiner = true;
        if (!aRedessiner) return;
        rendu.render(scene, camera);
        aRedessiner = false;
    });

    // Le livre apparaît quand ses images sont chargées.
    livre.pret.then(() => {
        redessiner();
        conteneur.classList.add('pret');
        indice.textContent = INDICES.ferme;
        indice.hidden = false;
        livre.prechargerPages();
    });
}
