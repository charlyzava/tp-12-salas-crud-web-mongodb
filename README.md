# TP 12 — Cambio parcial y eliminación de reservas

Aplicación web de reservas de salas hecha con **Node.js, Express, EJS y MongoDB**, correspondiente a la Unidad 12. Continúa el TP 11: mantiene la edición completa de siete campos y agrega dos decisiones nuevas y bien separadas:

- cambiar **solamente** `estado` desde una pantalla parcial;
- eliminar una reserva después de confirmarlo explícitamente.

La web y la API comparten la misma base y los mismos servicios. No hay llamadas HTTP de la app a su propia API ni operaciones de MongoDB dentro de los controladores.

- **Carpeta:** `tp12-salas-consultas-mongodb`
- **Base de datos:** `reservas_salas_u12`
- **Colección:** `reservas`
- **Modalidad:** individual; entrega por URL de GitHub (pendiente de subir).
- **Verificación:** 2026-11-28 contra `semana-12-trabajo-practico-12.pdf`, `unidad-12-clase-01-lunes-teoria.pdf` y `http://localhost:3000`.

## 1. Estado del trabajo

Las tres observaciones del docente están corregidas y comprobadas en vivo:

1. Existen `GET` y `POST /reservas/:id/estado`, con precarga, Cancelar de lectura, contexto en `res.locals` y escritura compartida con `PATCH`.
2. `POST /reservas/:id/eliminar` exige un único `confirmar=si` textual y comprueba el resultado de `eliminar`.
3. `GET /api/reservas` volvió a ser paginado y `GET /estado` cuenta todo MongoDB, sin filtros.

La base de prueba quedó con un solo documento después de las verificaciones (Ana Ejemplo, `confirmada`). Bruno Ejemplo y los registros descartables creados para las pruebas fueron eliminados, como pide la consigna. Los IDs reales usados se registran en la sección 9.

## 2. Tecnologías y versiones

| Componente          | Versión                       |
| ------------------- | ----------------------------- |
| Node.js             | `v24.19.0` (mínimo `20.19.0`) |
| npm                 | `11.17.0`                     |
| Express             | `5.2.1`                       |
| Mongoose            | `9.12.1`                      |
| EJS                 | `7.0.2`                       |
| express-ejs-layouts | `2.5.1`                       |
| morgan              | `1.12.1`                      |
| Prettier / ESLint   | `3.9.9` / `9.39.5`            |

El manifiesto y el lockfile se llaman `tp12-salas-consultas-mongodb` y están sincronizados.

## 3. Preparación

```bash
# 1. Instalar dependencias desde el lockfile.
npm ci

# 2. Crear el entorno privado a partir del ejemplo.
cp .env.example .env          # en PowerShell: Copy-Item .env.example .env
# Completar MONGODB_URI con la URI real de Atlas (base reservas_salas_u12).

# 3. Calidad y conexión.
npm run check
node --env-file=.env scripts/comprobar-conexion.js

# 4. Arranque: primero conecta MongoDB y después escucha peticiones.
node --env-file=.env src/index.js
# También disponible: npm start (usa --env-file-if-exists=.env).
```

La aplicación queda en `http://localhost:3000`. No se cargan ni se borran documentos automáticamente al iniciar.

Si la colección está vacía, crear desde el formulario existente los dos registros reconocibles de la consigna. Estado inicial: `pendiente`, asignado por el default del esquema.

| estudiante    | email             | sala       | fecha      | turno  | personas |
| ------------- | ----------------- | ---------- | ---------- | ------ | -------- |
| Ana Ejemplo   | ana@example.com   | Sala Norte | 2026-11-11 | Mañana | 2        |
| Bruno Ejemplo | bruno@example.com | Sala Sur   | 2026-11-11 | Tarde  | 3        |

Guardar ambos IDs: Ana se usa para cambios parciales y Bruno para la eliminación web. Crear un tercer registro ficticio para probar `DELETE` desde la API. No duplicar documentos ya existentes.

## 4. Variables de entorno

`.env.example` contiene solo marcadores:

```dotenv
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb+srv://USUARIO:CLAVE@HOST/reservas_salas_u12?retryWrites=true&w=majority
```

| Variable      | Uso                                                       |
| ------------- | --------------------------------------------------------- |
| `PORT`        | Puerto HTTP; predeterminado `3000`.                       |
| `NODE_ENV`    | `development` usa log `dev`; `production` usa `combined`. |
| `MONGODB_URI` | URI de Atlas apuntando a `reservas_salas_u12`.            |

**No publicar** `.env`, la URI real, contraseñas ni `node_modules`. El `.gitignore` incluido excluye ambos; en GitHub solo se sube `.env.example` con marcadores.

## 5. Estructura y responsabilidades

```text
src/
├── app.js                      Middlewares, rutas /, /estado, /api y /reservas.
├── index.js                    Conecta MongoDB y después inicia el servidor.
├── config/                     Entorno y conexión Mongoose.
├── controladores/reservas.js   Acciones web y API; decide vista, validación y respuesta.
├── middleware/
│   ├── reservas.js             prepararAreaReservas y validarReserva (alta).
│   ├── cambios-reservas.js     Validación de PUT y PATCH de la API.
│   ├── errores.js              HTML/JSON de errores; recupera res.locals.
│   └── solicitudes.js          ID de solicitud y duración.
├── modelos/reserva.js          Esquema, enums y default de estado.
├── rutas/
│   ├── reservas.js             Rutas web, incluidas /:id/estado y /:id/eliminar.
│   └── reservas-api.js         Rutas /api/reservas.
└── servicios/reservas-mongo.js listar, consultar, contar, crear, reemplazar,
                                actualizar y eliminar (único acceso a MongoDB).
views/reservas/
├── lista.ejs                   Tarjetas con enlaces a detalle, estado y eliminar.
├── detalle.ejs                 Mismo ID con tres acciones: editar, estado, eliminar.
├── estado.ejs                  Formulario parcial: solo estado, precargado.
├── eliminar.ejs                Confirmación; el GET no escribe.
├── editar.ejs                  Edición completa de siete campos (TP 11).
└── nueva.ejs                   Alta con los campos de la reserva.
scripts/                        Utilidades de conexión, alta, listado y validación.
```

Archivos heredados como referencia de la clase (`reservas_clase.js`, `errores1.js`, `reservas_old.js` y `disponibilidad.ejs`) **no están montados**: la aplicación usa `reservas.js`, `errores.js` y `estado.ejs`. Los dos primeros tienen el código incompleto del ejemplo original y están excluidos de ESLint en `eslint.config.js` para que `npm run check` valide solo el código activo; se conservan únicamente como material de consulta.

## 6. Modelo de reserva

| Campo        | Tipo y reglas                                    |
| ------------ | ------------------------------------------------ |
| `estudiante` | Texto obligatorio.                               |
| `email`      | Texto obligatorio con `@`.                       |
| `sala`       | `Sala Norte`, `Sala Sur` o `Sala Multimedia`.    |
| `fecha`      | Fecha válida `AAAA-MM-DD`.                       |
| `turno`      | `Mañana`, `Tarde` o `Noche`.                     |
| `personas`   | Entero entre 1 y 6.                              |
| `estado`     | `pendiente` o `confirmada`; default `pendiente`. |

El formulario de alta envía un `estado`, pero **se ignora**: `validarReserva` no copia ese campo y `Reserva.create()` aplica el default del esquema. Por eso un `POST` sin `estado` también crea la reserva como `pendiente`. El `_id` nunca se toma del cliente y se expone como `id`.

La edición completa y `PUT` exigen los siete campos. `PATCH` admite únicamente `personas` y `estado`. El formulario parcial de esta unidad admite **solo** `estado`, en minúsculas.

## 7. Rutas web

| Método | Ruta                     | Respuesta y destino                                                             |
| ------ | ------------------------ | ------------------------------------------------------------------------------- |
| `GET`  | `/`                      | Inicio; `200` HTML.                                                             |
| `GET`  | `/estado`                | `200` JSON: `{ "estado": "ok", "baseDatos": "conectada", "totalReservas": N }`. |
| `GET`  | `/reservas`              | `200` HTML; cada tarjeta enlaza detalle, estado y eliminar.                     |
| `GET`  | `/reservas/nueva`        | `200` HTML; formulario de alta.                                                 |
| `POST` | `/reservas`              | Crea; `302` a `/reservas`. Estado default `pendiente`.                          |
| `GET`  | `/reservas/:id`          | `200` HTML; muestra el ID y las tres acciones.                                  |
| `GET`  | `/reservas/:id/editar`   | `200` HTML; edición completa heredada del TP 11.                                |
| `POST` | `/reservas/:id/editar`   | Guarda siete campos; `303` al detalle del mismo ID.                             |
| `GET`  | `/reservas/:id/estado`   | `200` HTML; lee y precarga el estado actual.                                    |
| `POST` | `/reservas/:id/estado`   | Cambia **solo** `estado`; `303` al detalle del mismo ID.                        |
| `GET`  | `/reservas/:id/eliminar` | `200` HTML; solo lee y advierte que es permanente.                              |
| `POST` | `/reservas/:id/eliminar` | Elimina; `303` a `/reservas`.                                                   |

Los destinos de los `POST` correctos están documentados arriba: las dos acciones parciales vuelven al detalle del mismo ID y la eliminación vuelve al listado, porque el detalle del registro borrado ya no existe.

### 7.1 Cambio de estado (parcial)

`GET /reservas/:id/estado` busca la reserva, muestra su ID y deja seleccionado el valor actual en el `select`. `Cancelar y volver al detalle` es un enlace: navegar no escribe nada. Si el ID no existe responde `404`; si tiene formato inválido, `400`.

`POST /reservas/:id/estado` recibe `application/x-www-form-urlencoded` con **una sola fila**:

```text
estado=confirmada
```

Reglas del controlador:

- Se vuelve a buscar el ID antes de escribir: si desapareció, `404` y no se crea otro documento.
- Se rechazan con `400` HTML el cuerpo vacío, un valor inventado o con mayúsculas, campos extra (por ejemplo `personas=5`) y campos repetidos. Un campo repetido llega como arreglo y no es texto, por eso se rechaza.
- Con una entrada válida se construye `cambios = { estado }` y se llama a `servicio.actualizar(id, cambios)`, **la misma función que usa `PATCH`**. No se usa `reemplazar` ni se envían los otros seis campos vacíos.
- Antes de escribir se guarda `res.locals.formularioEstado = { id, valores }`. Si Mongoose produce un `ValidationError`, el manejador de errores vuelve a `views/reservas/estado.ejs` con ese ID y ese valor; no cae en el formulario de alta ni en la edición completa.
- Éxito: `303 See Other` con `Location: /reservas/<ID>`. El ID y los seis campos `estudiante`, `email`, `sala`, `fecha`, `turno` y `personas` quedan intactos.

### 7.2 Eliminación con confirmación

`GET /reservas/:id/eliminar` solo llama a `obtenerPorId` y renderiza los datos identificatorios. Recargarlo o cancelar no borra nada; el enlace Cancelar apunta al detalle.

`POST /reservas/:id/eliminar` exige **exactamente** un campo con el texto literal `si`:

```text
confirmar=si
```

- Cuerpo vacío, `confirmar=no`, `confirmar=si` repetido o `confirmar=si` junto a otra fila: `400` HTML, sin escritura.
- Se comprueba el valor devuelto por `servicio.eliminar(id)`: si es `false`, responde `404` (el registro desapareció mientras el formulario estaba abierto). No se recrea.
- Si se borró, `303` a `/reservas`. Repetir el `POST` da `404`.
- ID inválido: `400`. ID válido ausente: `404`.
- El campo oculto expresa la confirmación, no autentica ni protege contra CSRF; esa protección no se pide en esta unidad.

## 8. API REST

Prefijo `/api/reservas`. Las respuestas son JSON, también los errores.

| Método   | Ruta                      | Respuesta                                                     |
| -------- | ------------------------- | ------------------------------------------------------------- |
| `GET`    | `/api/reservas`           | `200` con objeto paginado.                                    |
| `GET`    | `/api/reservas/consultar` | Alias del listado paginado; mismo contrato.                   |
| `GET`    | `/api/reservas/:id`       | `200` con la reserva; `404` si no existe.                     |
| `POST`   | `/api/reservas`           | `201` con la reserva y header `Location: /api/reservas/<ID>`. |
| `PUT`    | `/api/reservas/:id`       | `200`; exige los siete campos.                                |
| `PATCH`  | `/api/reservas/:id`       | `200`; solo `personas` y `estado`.                            |
| `DELETE` | `/api/reservas/:id`       | `204` sin cuerpo; `404` si no existe o se repite.             |

### 8.1 Listado paginado

`GET /api/reservas` dejó de devolver un arreglo. Ahora responde:

```json
{
  "datos": [],
  "pagina": 1,
  "limite": 2,
  "total": 0,
  "paginas": 0
}
```

| Parámetro | Predeterminado | Regla                                           |
| --------- | -------------- | ----------------------------------------------- |
| `sala`    | —              | Texto no vacío; recortado e igualdad exacta.    |
| `orden`   | `estudiante`   | `estudiante`, `personas-asc` o `personas-desc`. |
| `pagina`  | `1`            | Entero de `1` a `1000`.                         |
| `limite`  | `2`            | Entero de `1` a `20`.                           |

`paginas = Math.ceil(total / limite)` y `salto = (pagina - 1) * limite`. Una página sin resultados responde `200` con `datos: []`, nunca `404`. Parámetros desconocidos, repetidos, vacíos o fuera de rango dan `400`.

`servicio.consultar({ sala, orden, pagina, limite })` hace dos consultas en paralelo: `find()` trae solo la página y `countDocuments(filtro)` cuenta las coincidencias completas. El listado HTML sigue usando `listar()`, que devuelve un arreglo; `GET /estado` usa `contar()`, que cuenta todo sin filtros.

### 8.2 PATCH y DELETE

Ejemplos con `Body > raw > JSON` y `Content-Type: application/json`:

```json
{ "estado": "confirmada" }
```

```json
{ "personas": 4 }
```

`PATCH {}` o `PATCH { "estado": "inventado" }` responden `400` y no modifican nada. `DELETE` no muestra confirmación: la decisión se toma antes de enviar la solicitud.

### 8.3 Diferencia entre formularios web y API

| Acción              | Web                                                          | API                                                         |
| ------------------- | ------------------------------------------------------------ | ----------------------------------------------------------- |
| Cambio parcial      | `POST /reservas/:id/estado`, un campo de formulario `estado` | `PATCH /api/reservas/:id`, JSON con `personas` y/o `estado` |
| Eliminación         | `GET` de confirmación + `POST` con `confirmar=si`            | `DELETE /api/reservas/:id`, sin cuerpo ni pantalla          |
| Éxito               | `303` y luego un `GET` del navegador                         | `200` con JSON, o `204` sin cuerpo                          |
| Servicio compartido | `servicio.actualizar` / `servicio.eliminar`                  | Los mismos                                                  |

## 9. Evidencia verificada

Pruebas realizadas el 2026-11-28 contra MongoDB Atlas con `AllowAutoRedirect = false` para observar los `303`. No se muestran credenciales ni URI.

IDs reales de la base de prueba:

| Reserva             | ID                         | Uso                                            |
| ------------------- | -------------------------- | ---------------------------------------------- |
| Ana Ejemplo         | `6b043cd612837dc6b3c74d44` | Cambio parcial, PATCH, edición y persistencia. |
| Bruno Ejemplo       | `6b043e3d0280ffb923275e3e` | Confirmación y eliminación web.                |
| Descartable Ejemplo | `6b0ad1f560a8121bdbb0a084` | `DELETE` de API y formulario abierto.          |
| Prueba Alta         | `6b0ad1f660a8121bdbb0a085` | Alta web; eliminada en la limpieza.            |

### 9.1 Cambio parcial con el mismo ID

Antes del cambio (formato previo del registro, con estado en mayúsculas):

```json
{
  "id": "6b043cd612837dc6b3c74d44",
  "estudiante": "Ana Ejemplo",
  "email": "ana@example.com",
  "sala": "Sala Norte",
  "fecha": "2026-11-11",
  "turno": "Mañana",
  "personas": 2,
  "estado": "Confirmada"
}
```

Después de `POST /reservas/6b043cd612837dc6b3c74d44/estado` con `estado=pendiente`, y luego de `PATCH` con `{"estado":"confirmada"}`:

```json
{
  "id": "6b043cd612837dc6b3c74d44",
  "estudiante": "Ana Ejemplo",
  "email": "ana@example.com",
  "sala": "Sala Norte",
  "fecha": "2026-11-11",
  "turno": "Mañana",
  "personas": 2,
  "estado": "confirmada"
}
```

El ID y los seis campos se compararon uno por uno: no cambiaron. Los registros anteriores con `Confirmada` en mayúsculas se leen sin problema; la primera escritura parcial los normaliza a `confirmada`.

### 9.2 Matriz de respuestas observadas

| Solicitud                                                                     | HTTP          | Resultado observado                                                    |
| ----------------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------- |
| `GET /estado`                                                                 | 200           | `{"estado":"ok","baseDatos":"conectada","totalReservas":1}` al final.  |
| `GET /api/reservas?limite=1` y `?pagina=2&limite=1`                           | 200           | Una reserva por página; `total=2`, `paginas=2` con dos documentos.     |
| `GET /api/reservas?pagina=3&limite=1`                                         | 200           | `datos: []`, sin `404`.                                                |
| `GET /api/reservas?pagina=0`, `?select=email`                                 | 400           | Error de paginación / parámetro no permitido.                          |
| `GET /reservas/<ANA>/estado`                                                  | 200           | Select precargado con el estado actual.                                |
| `POST /reservas/<ANA>/estado` con `estado=pendiente`                          | 303           | `Location: /reservas/<ANA>`; seis campos conservados.                  |
| `POST` con `estado=inventado`, vacío, con `personas=5`, duplicado             | 400           | HTML de la pantalla parcial con ID y explicación; documento intacto.   |
| `GET /reservas/abc/estado`                                                    | 400           | ID inválido.                                                           |
| `GET /reservas/000000000000000000000000/estado`                               | 404           | ID válido ausente.                                                     |
| `PATCH /api/reservas/<ANA>` con `{"estado":"confirmada"}`                     | 200           | Mismo ID; seis campos conservados.                                     |
| `PATCH` con `{}` o `{"estado":"inventado"}`                                   | 400           | Sin cambios.                                                           |
| `GET /reservas/<BRUNO>/eliminar`                                              | 200           | Muestra los datos; `GET` del API sigue dando `200`.                    |
| Cancelar y recargar esa pantalla                                              | —             | Sin escritura; Bruno sigue existiendo.                                 |
| `POST /reservas/<BRUNO>/eliminar` vacío, `confirmar=no`, con extra, duplicado | 400           | Sin borrar; `GET` del API sigue `200`.                                 |
| `POST /reservas/<BRUNO>/eliminar` con `confirmar=si`                          | 303           | `Location: /reservas`; `GET` posterior del API da `404`.               |
| Repetir ese `POST`                                                            | 404           | No se recrea el documento.                                             |
| Abrir formulario de estado y borrar ese registro por API                      | 404 al enviar | Sin recrear.                                                           |
| `DELETE /api/reservas/<DESCARTABLE>`                                          | 204           | Sin cuerpo; repetir da `404`.                                          |
| `POST /reservas/<ANA>/editar` con siete campos                                | 303           | `Location` al detalle del mismo ID.                                    |
| `PUT /api/reservas/<ANA>` completo con `confirmada`                           | 200           | Reserva actualizada; con un campo menos, `400`.                        |
| Reiniciar con la misma base                                                   | —             | Ana persiste con `confirmada`; Bruno y los descartables no reaparecen. |

### 9.3 C?mo repetirlo (Postman)

Crear la colecci?n **TP 12 - Reservas** con la variable `baseUrl = http://localhost:3000`. Guardar tambi?n `idAna`, `idBruno` y `idDescartable` con IDs reales de la base.

Para ver los `303`, desactivar **Automatically follow redirects** en la configuraci?n de la solicitud (o general). Mirar `Status` y el header `Location`, y luego abrir esa ruta con un `GET`. Para formularios web usar `Body > x-www-form-urlencoded`; para la API usar `Body > raw > JSON`.

1. **Estado del servicio**
   - `GET {{baseUrl}}/estado`
   - Esperado: `200` con `estado`, `baseDatos` y `totalReservas`.

2. **Listado API paginado**
   - `GET {{baseUrl}}/api/reservas?pagina=1&limite=2`
   - Esperado: `200` con objeto `{ datos, pagina, limite, total, paginas }` (no un arreglo plano).
   - Extra: probar `?pagina=3&limite=1` (debe dar `200` con `datos: []`) y `?pagina=0` / `?select=email` (deben dar `400`).

3. **Consultar reserva por ID (antes del cambio)**
   - `GET {{baseUrl}}/api/reservas/{{idAna}}`
   - Esperado: `200` con el JSON completo. Guardar esta respuesta para comparar que el ID y los otros 6 campos se conservan.

4. **PATCH API (cambio parcial)**
   - `PATCH {{baseUrl}}/api/reservas/{{idAna}}`
   - Body > raw > JSON:
     ```json
     { "estado": "confirmada" }
     ```
   - Esperado: `200` con la reserva actualizada, mismo `id`; `estudiante`, `email`, `sala`, `fecha`, `turno` y `personas` sin cambios.
   - Casos de rechazo (esperar `400`, sin cambios): body `{}`, `{"estado":"inventado"}`, o un campo no permitido.

5. **Cambio de estado desde formulario web (POST parcial)**
   - `POST {{baseUrl}}/reservas/{{idAna}}/estado`
   - Body > `x-www-form-urlencoded`: clave `estado`, valor `pendiente`.
   - Esperado: `303` con `Location: /reservas/{{idAna}}`.
   - Luego `GET {{baseUrl}}/reservas/{{idAna}}` y verificar que solo cambi? `estado`.

6. **Rechazos del formulario de estado (sin escritura)**
   - `POST {{baseUrl}}/reservas/{{idAna}}/estado` con `estado=inventado` ? `400`.
   - Repetir con cuerpo vac?o, o agregando un campo extra `personas=5` ? `400`.
   - Despu?s de cada intento: `GET {{baseUrl}}/api/reservas/{{idAna}}` y confirmar que la reserva sigue intacta.

7. **Edici?n completa web (TP 11, heredada)**
   - `POST {{baseUrl}}/reservas/{{idAna}}/editar`
   - Body > `x-www-form-urlencoded` con los 7 campos: `estudiante`, `email`, `sala`, `fecha`, `turno`, `personas`, `estado`.
   - Esperado: `303` con `Location` al detalle del mismo ID.

8. **PUT API (reemplazo completo)**
   - `PUT {{baseUrl}}/api/reservas/{{idAna}}`
   - Body > raw > JSON con los 7 campos completos.
   - Esperado: `200` con la reserva actualizada. Con un campo faltante o extra, esperar `400`.

9. **Eliminaci?n web con confirmaci?n**
   - `GET {{baseUrl}}/reservas/{{idBruno}}/eliminar` ? `200` HTML (solo lee, no borra).
   - `POST {{baseUrl}}/reservas/{{idBruno}}/eliminar` con cuerpo vac?o / `confirmar=no` / campo extra / `confirmar` repetido ? `400`, sin borrar.
   - `POST {{baseUrl}}/reservas/{{idBruno}}/eliminar` con `x-www-form-urlencoded`: `confirmar=si` ? `303` con `Location: /reservas`.
   - `GET {{baseUrl}}/api/reservas/{{idBruno}}` ? `404`.
   - Repetir el `POST` de eliminaci?n ? `404` (no se recrea).

10. **DELETE API**
    - `DELETE {{baseUrl}}/api/reservas/{{idDescartable}}` ? `204` sin cuerpo.
    - Repetir el mismo DELETE ? `404`.

11. **IDs inv?lidos / inexistentes**
    - `GET {{baseUrl}}/api/reservas/abc` ? `400` (ID inv?lido).
    - `GET {{baseUrl}}/api/reservas/000000000000000000000000` ? `404` (ID v?lido pero inexistente).
    - Lo mismo aplica a rutas web/acciones de estado y eliminaci?n.

12. **Persistencia tras reinicio**
    - Reiniciar el servidor (`Ctrl+C` y volver a levantarlo con la misma base).
    - `GET {{baseUrl}}/api/reservas/{{idAna}}` ? debe conservar los cambios.
    - Confirmar que los registros eliminados no reaparecen.

Adjuntar capturas o este registro breve sin secretos: JSON antes y después del mismo ID, los seis campos conservados, un `400` con el documento intacto, la cancelación sin escritura, el `GET` de confirmación sin borrado, el `303` y el `404` posterior, el `204` de la API y la persistencia tras reiniciar.

## 10. Calidad y entrega

```bash
npm run format:check
npm run lint
npm run check      # ejecuta ambos
```

`npm run check` termina con `exit 0`.

- [x] `GET`/`POST /reservas/:id/estado` con precarga y Cancelar de lectura.
- [x] `res.locals.formularioEstado` para recuperar errores en la vista correcta.
- [x] Actualización de solo `estado` compartida con `PATCH`; `pendiente`/`confirmada`.
- [x] ID y seis campos conservados; `303` en el `POST` válido; `400` sin cambios.
- [x] Eliminación con un único `confirmar=si`; `400` sin borrar; `404` si desaparece.
- [x] Listado API paginado y conteo global de `/estado`.
- [x] Edición completa de siete campos y API `PUT`/`PATCH` conservadas.
- [x] `201` con `Location`, `204`/`404` en `DELETE`, respuestas HTML y JSON alineadas.
- [x] Persistencia verificada tras reiniciar con la misma base.
- [x] README reproducible con IDs y evidencia sin secretos.
- [x] `.env.example` con marcadores, sin `.env` ni `node_modules` publicados.
- [x] Subir a GitHub y comprobar que la URL sea accesible.

No se agregaron filtros HTML, sesiones, roles, bibliotecas nuevas ni borrado lógico: no forman parte de esta consigna.
