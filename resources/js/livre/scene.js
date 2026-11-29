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

    function redimensionner() {
        const { clientWidth: largeur, clientHeight: hauteur } = conteneur;
        rendu.setSize(largeur, hauteur);
        camera.aspect = largeur / hauteur;
        // Sur un écran étroit, on recule pour que le livre tienne en largeur.
        camera.position.z = camera.aspect < 0.8 ? 58 / camera.aspect * 0.8 : 58;
        camera.updateProjectionMatrix();
    }
    redimensionner();
    window.addEventListener('resize', redimensionner);

    return { rendu, scene, camera, principale };
}
