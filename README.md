# Chatarra Furiosa

Framework de carreras de karts con combate (Three.js, módulos ES).

## Estructura
- `src/config.js`: pilotos y reglas
- `data/tracks.json`: pistas (puntos, cajas, prensas, turbos y barro)
- `src/track.js`: construcción de la pista
- `src/kart.js`: física y modelos (.glb opcional)
- `src/weapons.js`: armas
- `src/input.js`: teclado, táctil e IA
- `src/main.js`: bucle de juego
- `src/fx.js`: sombras, bloom, partículas y calidad

## Ejecutar
Necesita un servidor (no funciona abriendo el archivo): GitHub Pages o `python -m http.server`.

## Versiones
Al publicar cambios, sube el número de `version` en `version.json` para que los navegadores descarguen la versión nueva.
