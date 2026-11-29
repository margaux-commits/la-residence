import * as THREE from 'three';
import { creerScene } from './livre/scene.js';
import { creerLivre } from './livre/livre.js';
import { creerControles, POSE_DEPART, POSE_OUVERT } from './livre/controles.js';
import { creerAnimateur, fondu, reduireAnimations, surChangement } from './livre/mouvement.js';

const DUREE_OUVERTURE = 1.3; // secondes
const REMPLISSAGE_FERME = 0.62; // part de l'écran occupée par le livre fermé
const REMPLISSAGE_OUVERT = 0.74; // … et par le livre ouvert

// Les réglages de config/livre.php, écrits dans la page par Laravel.
const config = JSON.parse(document.getElementById('livre-config')?.textContent ?? 'null');
const conteneur = document.querySelector('[data-livre]');

if (config && conteneur) {
    const { rendu, scene, camera, cadrer } = creerScene(conteneur);
    const livre = creerLivre(config, rendu);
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

    // Est-ce que le clic touche le livre ?
    const rayon = new THREE.Raycaster();
    function toucheLeLivre(e) {
        const rect = rendu.domElement.getBoundingClientRect();
        const souris = new THREE.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1,
        );
        rayon.setFromCamera(souris, camera);
        return rayon.intersectObject(livre.groupe, true).length > 0;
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
        indice.hidden = etat !== 'ferme';
    }

    const actions = {
        ouvrir: () => etat === 'ferme' && basculer(1),
        fermer: () => etat === 'ouvert' && basculer(0),
    };

    const controles = creerControles(rendu.domElement, livre.groupe, {
        surClic: (e) => {
            if (etat === 'ferme' && toucheLeLivre(e)) actions.ouvrir();
        },
    });
    boutonFermer.addEventListener('click', actions.fermer);

    // --- Boucle de rendu : on ne redessine que lorsque quelque chose bouge --
    const horloge = new THREE.Clock();
    let aRedessiner = true;
    const redessiner = () => (aRedessiner = true);
    window.addEventListener('resize', redessiner);
    surChangement(redessiner);

    rendu.setAnimationLoop(() => {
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
        indice.hidden = false;
    });
}
