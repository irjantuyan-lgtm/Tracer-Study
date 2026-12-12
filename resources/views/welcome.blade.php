<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" translate="no">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Tracer Study - Universitas Hindu Negeri I Gusti Bagus Sugriwa Denpasar</title>
        <link rel="icon" type="image/png" href="/logo_saintek.png">
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/main.tsx'])
    </head>
    <body class="antialiased notranslate" translate="no">
        <div id="root" class="notranslate" translate="no"></div>
        <div id="app" class="notranslate" translate="no"></div>
    </body>
</html>
