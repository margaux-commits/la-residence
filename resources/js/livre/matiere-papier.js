import * as THREE from 'three';

// La matière d'une page : la couleur du papier, son grain, et une très légère
// transparence qui laisse deviner l'encre de l'autre face (le verso).

const TRANSPARENCE = 0.07; // 0 = papier opaque ; 0,07 = on devine à peine le verso

// Page sans texte : une image d'un seul pixel, de la couleur du papier.
const pagesNeutres = {};
export function textureNeutre(papier) {
    if (pagesNeutres[papier]) return pagesNeutres[papier];
    const couleur = new THREE.Color(papier);
    const rvb = couleur.getHex(THREE.SRGBColorSpace);
    const texture = new THREE.DataTexture(
        new Uint8Array([(rvb >> 16) & 255, (rvb >> 8) & 255, rvb & 255, 255]), 1, 1,
    );
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    pagesNeutres[papier] = texture;
    return texture;
}

export function creerMatierePapier({ papier, grain, ombres = false, cote = THREE.FrontSide }) {
    const neutre = textureNeutre(papier);
    const couleurPapier = new THREE.Color(papier);
    const uniformes = {
        carteAutreFace: { value: neutre },
        transparence: { value: TRANSPARENCE },
        luminancePapier: { value: 0.299 * couleurPapier.r + 0.587 * couleurPapier.g + 0.114 * couleurPapier.b },
    };

    const matiere = new THREE.MeshStandardMaterial({
        map: neutre,
        roughness: 0.92,
        vertexColors: ombres,
        bumpMap: grain,
        bumpScale: 0.25,
        side: cote,
    });

    // On ajoute au rendu standard : l'encre de l'autre face, vue par transparence (en miroir).
    matiere.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniformes);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
                uniform sampler2D carteAutreFace;
                uniform float transparence;
                uniform float luminancePapier;`)
            .replace('#include <map_fragment>', `#include <map_fragment>
                #ifdef USE_MAP
                    vec3 autreFace = texture2D( carteAutreFace, vec2( 1.0 - vMapUv.x, vMapUv.y ) ).rgb;
                    float encre = clamp( ( luminancePapier - dot( autreFace, vec3( 0.299, 0.587, 0.114 ) ) ) / luminancePapier, 0.0, 1.0 );
                    diffuseColor.rgb *= 1.0 - transparence * encre;
                #endif`);
    };

    return {
        matiere,

        // recto : la face visible ; verso : l'autre face (vue par transparence). null = page neutre.
        definir(recto, verso) {
            matiere.map = recto ?? neutre;
            uniformes.carteAutreFace.value = verso ?? neutre;
        },
    };
}
