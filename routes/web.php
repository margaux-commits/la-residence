<?php

use App\Support\Livre;
use Illuminate\Support\Facades\Route;

// La page du livre.
Route::get('/', fn () => view('livre', ['livre' => Livre::pourJavascript()]));
