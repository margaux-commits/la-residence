// « Réduire les animations » (réglage du système : Accessibilité → Affichage).
// Tout le code d'animation demande ici s'il doit animer ou non.

const requete = window.matchMedia('(prefers-reduced-motion: reduce)');

export function reduireAnimations() {
    return requete.matches;
}

// Prévient quand le réglage change pendant que la page est ouverte.
export function surChangement(rappel) {
    requete.addEventListener('change', () => rappel(requete.matches));
}

// Courbe douce : démarre lentement, accélère, puis ralentit avant l'arrivée.
export function douceur(p) {
    return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}

// Petites animations jouées image par image dans la boucle de rendu.
export function creerAnimateur() {
    const actives = new Set();

    return {
        // Fait varier un progrès de 0 à 1 pendant `duree` secondes.
        lancer(duree, surProgres, courbe = douceur) {
            return new Promise((fin) => actives.add({ temps: 0, duree, surProgres, courbe, fin }));
        },

        // Appelé à chaque image. Renvoie true tant qu'une animation tourne.
        mettreAJour(dt) {
            for (const a of actives) {
                a.temps += dt;
                const p = Math.min(1, a.temps / a.duree);
                a.surProgres(a.courbe(p));
                if (p >= 1) {
                    actives.delete(a);
                    a.fin();
                }
            }
            return actives.size > 0;
        },
    };
}

// Fondu enchaîné de l'élément : disparaît, `changer()` est appelé, puis réapparaît.
export async function fondu(element, changer, duree = 180) {
    await element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: duree, fill: 'forwards' }).finished;
    changer();
    await new Promise(requestAnimationFrame);
    await element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duree, fill: 'forwards' }).finished;
}
