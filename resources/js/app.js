import * as THREE from 'three';
import { creerScene } from './livre/scene.js';
import { creerLivre } from './livre/livre.js';
import { creerControles } from './livre/controles.js';
import { surChangement } from './livre/mouvement.js';

// Les réglages de config/livre.php, écrits dans la page par Laravel.
const config = JSON.parse(document.getElementById('livre-config')?.textContent ?? 'null');
const conteneur = document.querySelector('[data-livre]');

if (config && conteneur) {
    const { rendu, scene, camera } = creerScene(conteneur);
    const livre = creerLivre(config, rendu);
    scene.add(livre.groupe);

    const controles = creerControles(rendu.domElement, livre.groupe);

    // On ne redessine que lorsque quelque chose bouge (économise la batterie).
    const horloge = new THREE.Clock();
    let aRedessiner = true;
    const redessiner = () => (aRedessiner = true);
    window.addEventListener('resize', redessiner);
    surChangement(redessiner);

    rendu.setAnimationLoop(() => {
        const dt = Math.min(horloge.getDelta(), 0.05);
        if (controles.mettreAJour(dt)) aRedessiner = true;
        if (!aRedessiner) return;
        rendu.render(scene, camera);
        aRedessiner = false;
    });

    // Le livre apparaît quand ses images sont chargées.
    livre.pret.then(() => {
        redessiner();
        conteneur.classList.add('pret');
    });
}
