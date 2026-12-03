<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::redirect('/alumni/{any?}', '/')->where('any', '.*');

Route::get('/reset-password/{token}', function (string $token) {
    return view('welcome', ['resetToken' => $token]);
})->name('password.reset');
