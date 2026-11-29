// Point d'entrée du site. Le livre 3D arrive à l'étape 2.
const config = JSON.parse(document.getElementById('livre-config')?.textContent ?? 'null');

if (config) {
    console.info('Livre chargé depuis config/livre.php :', config);
}
