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
