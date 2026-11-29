import { reduireAnimations } from './mouvement.js';

// Manipulation à la souris : glisser pour tourner le livre.
// Les gestes passent par des « actions » nommées, pour brancher plus tard
// le clavier et le tactile sans réécrire cette partie.

const SENSIBILITE = 0.006; // radians par pixel glissé
const INCLINAISON_MAX = 0.6; // le livre ne bascule pas plus de ±35° vers l'avant ou l'arrière
const SOUPLESSE = 10; // plus c'est grand, plus le livre suit la souris de près
const FROTTEMENT = 6; // vitesse à laquelle l'élan s'arrête après avoir lâché
const ELAN_MAX = 3; // élan maximal après avoir lâché (radians par seconde)

// Pose de départ : de trois quarts, on voit la 1re de couverture et le dos.
export const POSE_DEPART = { x: 0.12, y: 0.45 };
// Pose du livre ouvert : de face, légèrement penché vers l'arrière, comme posé devant soi.
export const POSE_OUVERT = { x: -0.32, y: 0 };

const SEUIL_CLIC = 5; // en pixels : en dessous, c'est un clic ; au-dessus, on tourne le livre

export function creerControles(element, livre, { surClic } = {}) {
    const cible = { ...POSE_DEPART };
    const actuelle = { ...POSE_DEPART };
    const elan = { x: 0, y: 0 };
    let tenu = false;
    let dernier = null;
    let depart = null;

    const actions = {
        tourner(dx, dy) {
            cible.y += dx;
            cible.x = Math.max(-INCLINAISON_MAX, Math.min(INCLINAISON_MAX, cible.x + dy));
        },

        // Amène le livre vers une pose ; `immediat` = sans transition.
        allerA(pose, immediat = false) {
            elan.x = elan.y = 0;
            // On repart du tour le plus proche, pour ne pas faire tourner le livre plusieurs fois.
            const tours = Math.round((actuelle.y - pose.y) / (Math.PI * 2));
            cible.x = pose.x;
            cible.y = pose.y + tours * Math.PI * 2;
            if (immediat) Object.assign(actuelle, cible);
        },
    };

    element.addEventListener('pointerdown', (e) => {
        tenu = true;
        dernier = { x: e.clientX, y: e.clientY, t: e.timeStamp };
        depart = { x: e.clientX, y: e.clientY };
        elan.x = elan.y = 0;
        element.setPointerCapture(e.pointerId);
        element.classList.add('tenu');
    });

    element.addEventListener('pointermove', (e) => {
        if (!tenu) return;
        const dx = (e.clientX - dernier.x) * SENSIBILITE;
        const dy = (e.clientY - dernier.y) * SENSIBILITE;
        const dt = Math.max(1, e.timeStamp - dernier.t) / 1000;
        actions.tourner(dx, dy);
        const borne = (v) => Math.max(-ELAN_MAX, Math.min(ELAN_MAX, v));
        elan.y = borne(dx / dt);
        elan.x = borne(dy / dt);
        dernier = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    });

    function lacher(e) {
        if (!tenu) return;
        tenu = false;
        element.classList.remove('tenu');
        // Si la souris était immobile avant de lâcher, pas d'élan.
        if (e.timeStamp - dernier.t > 80 || reduireAnimations()) elan.x = elan.y = 0;
        // Presque pas bougé : c'est un clic.
        const distance = Math.hypot(e.clientX - depart.x, e.clientY - depart.y);
        if (e.type === 'pointerup' && distance < SEUIL_CLIC) surClic?.(e);
    }
    element.addEventListener('pointerup', lacher);
    element.addEventListener('pointercancel', lacher);

    // Appelé à chaque image. Renvoie true tant que le livre bouge.
    function mettreAJour(dt) {
        if (reduireAnimations()) {
            // Pas d'inertie : le livre suit exactement la souris.
            actuelle.x = cible.x;
            actuelle.y = cible.y;
        } else {
            if (!tenu && (elan.x || elan.y)) {
                actions.tourner(elan.y * dt, elan.x * dt);
                const amorti = Math.exp(-FROTTEMENT * dt);
                elan.x *= amorti;
                elan.y *= amorti;
                if (Math.abs(elan.x) + Math.abs(elan.y) < 0.01) elan.x = elan.y = 0;
            }
            const suivi = 1 - Math.exp(-SOUPLESSE * dt);
            actuelle.x += (cible.x - actuelle.x) * suivi;
            actuelle.y += (cible.y - actuelle.y) * suivi;
        }

        livre.rotation.set(actuelle.x, actuelle.y, 0, 'YXZ');

        const reste = Math.abs(cible.x - actuelle.x) + Math.abs(cible.y - actuelle.y);
        return tenu || reste > 0.0005 || elan.x !== 0 || elan.y !== 0;
    }

    return { actions, allerA: actions.allerA, mettreAJour };
}
