@extends('layouts.site')

@section('contenu')
    <main class="scene" aria-label="{{ $livre['titre'] }}, livre en 3D">
        <h1 class="titre">{{ $livre['titre'] }}</h1>
    </main>

    {{-- Les réglages de config/livre.php, lus par le JavaScript. --}}
    <script type="application/json" id="livre-config">@json($livre)</script>
@endsection
