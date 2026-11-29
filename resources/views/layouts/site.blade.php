<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    {{-- Prototype : la page ne doit pas être indexée par les moteurs de recherche. --}}
    <meta name="robots" content="noindex, nofollow">
    <title>@yield('titre', config('livre.titre'))</title>
    @vite(['resources/css/app.css', 'resources/js/app.js'])
</head>
<body>
    @yield('contenu')
</body>
</html>
