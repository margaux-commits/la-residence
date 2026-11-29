@extends('layouts.site')

@section('contenu')
    <main class="scene" data-livre aria-label="{{ $livre['titre'] }}, livre en 3D. Glisser pour le tourner, cliquer pour l'ouvrir.">
        <h1 class="visuellement-cache">{{ $livre['titre'] }}</h1>
    </main>

    <div class="commandes">
        <p class="indice" data-indice hidden>Glisser pour tourner · Cliquer pour ouvrir</p>
        <button class="bouton" type="button" data-fermer hidden>Fermer le livre</button>
    </div>

    {{-- Les réglages de config/livre.php, lus par le JavaScript. --}}
    <script type="application/json" id="livre-config">@json($livre)</script>
@endsection
