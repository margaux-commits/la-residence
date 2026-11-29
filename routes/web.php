<?php

use App\Support\Livre;
use Illuminate\Support\Facades\Route;

// La page du livre.
Route::get('/', fn () => view('livre', ['livre' => Livre::pourJavascript()]));

// Page de contrôle des images (en local seulement, supprimée à l'étape 2).
if (app()->isLocal()) {
    Route::get('/controle', fn () => view('controle', ['livre' => Livre::pourJavascript()]));
}
