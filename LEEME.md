# Mi garaje: cómo instalarla en el móvil y conectar Google Drive

La app es una web instalable: se publica una vez en internet (gratis), se instala en el móvil desde Chrome y funciona sin conexión. Los datos se guardan en el propio móvil. Con Google Drive se sincroniza con el ordenador.

## 1. Publicarla gratis en GitHub Pages (unos 5 minutos)

1. Crea una cuenta en github.com si no tienes.
2. Crea un repositorio nuevo llamado `mi-garaje`, de tipo **Public**.
3. Pulsa **Add file › Upload files** y arrastra todo el contenido de esta carpeta (index.html, style.css, sw.js, manifest.webmanifest, los iconos y la carpeta `js`). Pulsa **Commit changes**.
4. Ve a **Settings › Pages**. En «Branch» elige `main` y la carpeta `/ (root)`, y pulsa **Save**.
5. En un minuto tendrás la app en `https://TUUSUARIO.github.io/mi-garaje/`.

## 2. Instalarla en el móvil

1. Abre esa dirección en **Chrome** en tu Xiaomi.
2. En el menú (⋮), pulsa **Instalar aplicación** o **Añadir a pantalla de inicio**.
3. Ábrela desde el icono. Funciona sin conexión.
4. En **Ajustes › Notificaciones**, pulsa «Activar notificaciones» para recibir los avisos.

En el ordenador se hace igual: abre la dirección en Chrome y pulsa el icono de instalar de la barra de direcciones.

## 3. Conectar Google Drive (una sola vez, unos 10 minutos)

1. Entra en https://console.cloud.google.com y crea un proyecto llamado «Mi garaje».
2. En **APIs y servicios › Biblioteca**, busca **Google Drive API** y pulsa **Habilitar**.
3. Configura la **pantalla de consentimiento de OAuth** (en la consola nueva se llama «Google Auth Platform»):
   - Tipo de usuario: **Externo**.
   - Nombre de la app: «Mi garaje». Pon tu correo como contacto.
   - En **Público** o **Usuarios de prueba**, añade tu correo de Gmail.
4. En **Credenciales** (o **Clientes**), pulsa **Crear credenciales › ID de cliente de OAuth**:
   - Tipo: **Aplicación web**.
   - En **Orígenes de JavaScript autorizados**, añade `https://TUUSUARIO.github.io` (sin `/mi-garaje` al final).
   - Pulsa **Crear** y copia el **ID de cliente** (termina en `.apps.googleusercontent.com`).
5. En la app: **Ajustes › Nube**, pega el ID, pulsa **Guardar** y luego **Conectar con Google Drive**.
6. Haz lo mismo en el ordenador con la misma cuenta de Google. Verás los mismos coches y datos.

Truco: si pegas tu ID en `js/sync.js`, en la línea `const GCFG = { clientId: '' }`, y lo vuelves a subir a GitHub, no tendrás que escribirlo en cada dispositivo.

## Cómo funciona la sincronización

- En tu Drive aparece la carpeta **Mi garaje**, con el archivo de datos y la subcarpeta **Fotos** (facturas, fotos del coche y documentos).
- La app solo puede ver los archivos que ha creado ella; no toca el resto de tu Drive.
- Cada cambio se fusiona registro a registro: si apuntas un repostaje en el móvil y un mantenimiento en el ordenador, se juntan los dos.
- Mientras la app está abierta, sincroniza sola a los pocos segundos de cada cambio. Si la nube del menú superior tiene un punto naranja, tócala para ponerla al día (Google pide confirmar la sesión cada cierto tiempo).

## 4. Cómo actualizarla cuando cambiemos algo

La app se actualiza sola: cada vez que la abres con internet descarga la última versión que haya en GitHub. Tus datos no se tocan, porque viven en el móvil y en tu Drive, no en estos archivos. Para publicar una versión nueva tienes dos caminos:

**Lo más cómodo: que lo haga Claude.** Conecta GitHub en claude.ai (Ajustes › Conectores › GitHub) y dale acceso al repositorio `mi-garaje`. A partir de ahí, cuando pidas un cambio, Claude lo sube directamente y ya está.

**A mano (2 minutos):**
1. Descomprime el zip nuevo que te pase Claude.
2. En GitHub, entra en el repositorio `mi-garaje` y pulsa **Add file › Upload files**.
3. Arrastra todos los archivos y la carpeta `js` (se sustituyen los antiguos) y pulsa **Commit changes**.
4. Espera un minuto y abre la app: verás el aviso «Actualizada a la versión…». Si tienes prisa, ve a **Ajustes › Versión › Buscar actualización ahora**.

## Copias

En **Ajustes › Importar y copias** puedes descargar una copia completa (con fotos) y restaurarla cuando quieras.
