@extends('layouts.site')

@section('titre', 'Contrôle des images')

@section('contenu')
    <main class="controle">
        <h1>Contrôle des images</h1>
        <p>Papier : <code>{{ $livre['papier'] }}</code>. Vérifie le haut de la p. 161 et le bas de la p. 171.</p>

        <h2>Couverture</h2>
        <div class="controle-couverture">
            @foreach (['quatrieme' => '4ᵉ', 'dos' => 'Dos', 'premiere' => '1ʳᵉ'] as $face => $nom)
                <figure>
                    @if ($livre['couverture'][$face])
                        <img src="{{ $livre['couverture'][$face] }}" alt="{{ $nom }} de couverture">
                    @else
                        <div class="controle-manquant">Fichier manquant</div>
                    @endif
                    <figcaption>{{ $nom }}</figcaption>
                </figure>
            @endforeach
        </div>

        @foreach ($livre['extraits'] as $extrait)
            <h2>{{ $extrait['id'] }}</h2>
            <div class="controle-grille">
                @foreach ($extrait['images'] as $n => $image)
                    <figure>
                        <img src="{{ $image }}" alt="Page {{ $n }}" loading="lazy">
                        <figcaption>p. {{ $n }}</figcaption>
                    </figure>
                @endforeach
            </div>
        @endforeach
    </main>
@endsection
