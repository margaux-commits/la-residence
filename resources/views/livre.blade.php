@extends('layouts.site')

@section('contenu')
    <main class="scene" data-livre aria-label="{{ $livre['titre'] }}, livre en 3D. Glisser pour le tourner.">
        <h1 class="visuellement-cache">{{ $livre['titre'] }}</h1>
    </main>

    {{-- Les réglages de config/livre.php, lus par le JavaScript. --}}
    <script type="application/json" id="livre-config">@json($livre)</script>
@endsection
