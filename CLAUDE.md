# Mi garaje (app-coche)

App web instalable (PWA) para llevar los coches del usuario: repostajes, taller con fotos, avisos (ITV por antigüedad), km reales y aproximados por viajes, informes, estadísticas y sincronización con Google Drive. Todo en español de España.

- Publicada con GitHub Pages desde `main` (raíz): https://jpachecopedro-byte.github.io/app-coche/
- Sin build: HTML, CSS y JS sueltos en la raíz. Orden de carga en `index.html`: core, ui, report, forms, sync, extra, main.
- Datos del usuario en IndexedDB del dispositivo y en su Drive (carpeta «Mi garaje»). Nunca guardar datos personales (matrícula, etc.) en el código: el repositorio es público.
- Al publicar cambios: subir `APP_VERSION` (y `NOVEDADES`) en `main.js`. El service worker (`sw.js`) va a la red primero, así que la app se actualiza sola al abrirla.
- Comprobar sintaxis con `node --check` antes de subir.
