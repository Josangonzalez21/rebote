# REBOTE

Juego musical por equipos. La tele pone un fragmento de 30 segundos y cada móvil es un pulsador.

- **Título: 2 puntos. Artista: 1 punto.** El año no se pregunta.
- El primero que pulsa bloquea a los demás. Si falla el título, rebota al otro equipo.
- 350 canciones, de los 70 a los 2020, en español e internacionales. Filtros por década e idioma.
- Partidas de 10, 15 o 20 rondas, con revancha.

## 1. Jugar en casa (ordenador y móviles en la misma wifi)

1. Instala Node.js 18 o superior desde https://nodejs.org (versión LTS).
2. Descomprime el proyecto y abre una terminal dentro de la carpeta `rebote`.
3. Ejecuta:

       npm install
       npm start

4. La terminal muestra dos direcciones, por ejemplo `http://192.168.1.40:3000/tv`. Abre esa en la tele o en el ordenador.
5. Pulsa **Crear sala**. En los móviles, escanea el QR.

Si los móviles no entran, permite Node.js en el cortafuegos del ordenador y evita la wifi de invitados.

`npm test` juega partidas simuladas y comprueba las reglas.

## 2. Publicarlo gratis en internet (Render)

1. Crea una cuenta en https://github.com y un repositorio nuevo llamado `rebote`.
2. En el repositorio, **Add file > Upload files**. Arrastra todo el contenido de la carpeta, con las carpetas `public`, `scripts` y `tizen`. No subas `node_modules`.
3. Crea una cuenta en https://render.com entrando con GitHub.
4. **New > Blueprint**, elige el repositorio `rebote` y confirma. El archivo `render.yaml` ya lleva la configuración.
   Si prefieres **New > Web Service**: Build `npm install`, Start `npm start`, plan **Free**.
5. Al terminar tendrás una dirección como `https://rebote-xxxx.onrender.com`. En la tele abre el modo pantalla y en el móvil, el pulsador.
6. Abre `https://tu-direccion/prueba`. Deben aparecer cinco canciones que suenan al darles al play.

El plan gratuito se duerme tras 15 minutos sin uso y tarda alrededor de un minuto en despertar. Las salas se guardan en memoria: si el servidor se reinicia, hay que crear otra.

## 3. Abrirlo en el navegador de una tele Samsung

1. Pulsa **Inicio** en el mando y abre **Internet**. Si no aparece, búscalo en **Aplicaciones**.
2. Escribe la dirección de tu juego terminada en `/tv` y guárdala en favoritos.
3. Pulsa **Crear sala** con el mando. Esa pulsación también activa el sonido.
4. Si aparece "Activar el sonido", pulsa OK.
5. Lo demás se puede manejar desde el móvil del primer jugador que entre: ajustes, empezar, siguiente y revancha.

Si la tele es muy antigua (anterior a 2017) o el navegador va mal, conecta un ordenador por HDMI y abre la misma dirección.

## 4. Instalarlo como app en la tele (Tizen)

`rebote.wgt` es una app pequeña que abre tu juego a pantalla completa. **Va sin firmar**: Samsung exige firmarla con un certificado ligado a tu cuenta y a tu tele. Hace falta un ordenador en la misma red.

1. Instala **Tizen Studio** y, en su Package Manager, pestaña *Extension SDK*, **TV Extensions** y **Samsung Certificate Extension**.
2. En la tele abre **Aplicaciones**, pulsa `1 2 3 4 5` en el mando, activa **Developer mode**, escribe la IP del ordenador y reinicia la tele.
3. En Tizen Studio, **Tools > Device Manager > Remote Device Manager**, añade la IP de la tele y conéctala.
4. En **Tools > Certificate Manager**, crea un certificado de tipo **Samsung** (no *Tizen*) con tu cuenta Samsung. Con la tele conectada, coge su DUID automáticamente. Apunta el nombre del perfil.
5. En una terminal, dentro de la carpeta donde está `rebote.wgt`:

       tizen package -t wgt -s NOMBRE_DEL_PERFIL -- rebote.wgt
       sdb devices
       tizen install -n rebote.wgt -t NOMBRE_DE_LA_TELE

   `tizen` está en `tizen-studio/tools/ide/bin` y `sdb` en `tizen-studio/tools`. El nombre de la tele es la última columna de `sdb devices`.
6. Abre Rebote en la tele y escribe la dirección de tu servidor. Solo la pide una vez.

Para no teclearla, ponla en `SERVIDOR` dentro de `tizen/index.html` y vuelve a crear el paquete: comprime `config.xml`, `index.html` e `icon.png` en un zip y cámbiale la extensión a `.wgt`.

## Responder en voz alta

Por defecto, quien pulsa escribe la respuesta y el juego la corrige solo; perdona tildes y faltas pequeñas. Para responder hablando, alguien entra como **presentador**: ve la respuesta y marca qué se ha acertado.

## Varias casas a la vez

En la segunda casa, abre `/tv` y elige **Ver una sala en otra pantalla** con el mismo código. Los retrasos de audio entre casas pueden dar una pequeña ventaja.

## Canciones

Están en `canciones.js`, una por línea: `título|artista|año|otros títulos válidos|otros nombres del artista`.

`npm run comprobar` busca todas en iTunes, avisa de las que no tienen fragmento y guarda los enlaces en `fragmentos.json`. Tarda unos 20 minutos. Es opcional, pero si subes ese archivo a GitHub el juego casi no necesitará buscar.

Los fragmentos se reproducen desde los servidores de Apple; no se descarga ninguna canción. Son para uso promocional: si quieres publicar el juego comercialmente, revisa antes las condiciones de la API de iTunes.

## Archivos

| Archivo | Qué hace |
|---|---|
| `server.js` | Servidor web, WebSockets y QR |
| `juego.js` | Salas, turnos, rebote y puntos |
| `itunes.js` | Busca el fragmento oficial |
| `comparar.js` | Corrige las respuestas escritas |
| `canciones.js` | Catálogo |
| `public/` | Pantallas de la tele y del móvil |
| `tizen/` | Código de la app de Samsung |
