<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/alumni/{any?}', function () {
    return view('welcome');
})->where('any', '.*');

Route::get('/reset-password/{token}', function (string $token) {
    return view('welcome', ['resetToken' => $token]);
})->name('password.reset');
