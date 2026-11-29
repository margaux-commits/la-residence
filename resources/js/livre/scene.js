import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// La scène : rendu, caméra et lumière. Le fond est celui de la page (CSS).
export function creerScene(conteneur) {
    const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    rendu.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    rendu.outputColorSpace = THREE.SRGBColorSpace;
    rendu.toneMapping = THREE.NeutralToneMapping;
    rendu.shadowMap.enabled = true;
    rendu.shadowMap.type = THREE.PCFSoftShadowMap;
    conteneur.appendChild(rendu.domElement);

    const scene = new THREE.Scene();

    // Reflets doux d'une pièce neutre (utile surtout pour la finition brillante).
    const pmrem = new THREE.PMREMGenerator(rendu);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.35;

    // Unité : 1 = 1 cm.
    const camera = new THREE.PerspectiveCamera(28, 1, 1, 500);
    camera.position.set(0, 0, 58);

    // Lumière principale : douce, en haut à gauche, avec des ombres floues.
    const principale = new THREE.DirectionalLight(0xfff6ea, 2.2);
    principale.position.set(-18, 26, 30);
    principale.castShadow = true;
    principale.shadow.mapSize.set(2048, 2048);
    principale.shadow.radius = 6;
    principale.shadow.bias = -0.0004;
    Object.assign(principale.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 100 });
    scene.add(principale);

    // Lumière d'ambiance : éclaire les faces à l'ombre sans les aplatir.
    scene.add(new THREE.HemisphereLight(0xfffaf2, 0xd9d2c8, 0.9));

    // Cadrage : la caméra recule ou avance pour que l'objet (largeur × hauteur, en cm)
    // occupe une part de l'écran (remplissage, entre 0 et 1).
    const demiAngle = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    function distancePour(largeurObjet, hauteurObjet, remplissage) {
        const enHauteur = hauteurObjet / remplissage / (2 * demiAngle);
        const enLargeur = largeurObjet / remplissage / (2 * demiAngle * camera.aspect);
        return Math.max(enHauteur, enLargeur);
    }

    let cadrage = () => 58;
    function cadrer(fonction = cadrage) {
        cadrage = fonction;
        camera.position.z = cadrage(distancePour);
    }

    function redimensionner() {
        const { clientWidth: largeur, clientHeight: hauteur } = conteneur;
        rendu.setSize(largeur, hauteur);
        camera.aspect = largeur / hauteur;
        camera.updateProjectionMatrix();
        cadrer();
    }
    redimensionner();
    window.addEventListener('resize', redimensionner);

    return { rendu, scene, camera, principale, cadrer };
}
