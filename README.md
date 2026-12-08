# FisiLab — Aplicación móvil de Física

Aplicación educativa independiente de Física, desarrollada en **React Native + Expo**. Es el proyecto de la **raíz del repositorio**; la carpeta histórica `mobile/` no se usa para ejecutar FisiLab.

## Funcionalidades

- Inicio de sesión y separación de estudiantes/docentes.
- Estudiantes: unidades, detalle de lecciones, marcado como estudiado, progreso y glosario con búsqueda.
- Cuestionarios, retroalimentación, resultado y reintentos cuando el backend proporciona cuestionarios para una lección.
- Docentes: cursos asignados, estudiantes, avance y resultados por lección en **solo lectura**.
- Estados de carga, mensajes de error y reintentos para las consultas.

**Videos educativos fuera de alcance:** no se incluye reproductor ni botones de video. El ticket FIS-16 original fue retirado; las tarjetas posteriores se renumeraron. Consultar Trello para la numeración final.

## Tecnología y API

- Expo SDK: consultar `package.json` (en el ZIP revisado: Expo 58).
- React Native y React Navigation; almacenamiento seguro de token con `expo-secure-store` en plataformas nativas.
- Backend compartido: `https://backend-virtu.onrender.com/api` (configuración en `src/config/apiConfig.js`).
- Materia fija: `APP_SLUG = 'fisica'` en `src/config/appConfig.js`.
- La app **no incluye un backend propio** ni crea contenido. Si faltan cuestionarios, cursos o términos, dependerá de los datos publicados por la API.

## Requisitos

- Node.js compatible con Expo y React Native especificados; para esta versión se recomienda **Node 22.13 o superior**.
- npm.
- Expo Go compatible con el SDK para pruebas durante el desarrollo.
- Conectividad con la API para funcionalidades remotas.
- Para APK por EAS Build: cuenta de Expo, acceso a Internet y EAS CLI.

## Instalación y ejecución

Desde la **raíz**, donde están `App.js`, `app.json` y `package.json` (no entrar a `mobile/`):

```bash
npm ci
npx expo start -c
```

Abrir el código QR con Expo Go. Para Android desde el entorno de desarrollo, también está disponible `npm run android` si se cuenta con dispositivo/emulador configurado.

## Pruebas

```bash
npm test
npm run lint
```

Las pruebas automatizadas están en `tests/` y cubren autenticación, lección, cuestionario y flujos docentes con respuestas simuladas. **No sustituyen** una prueba de extremo a extremo contra la API ni en un dispositivo real.

Matriz manual y evidencias de FIS-22: [`docs/FIS-22_Matriz_Pruebas.md`](docs/FIS-22_Matriz_Pruebas.md) y su versión editable CSV.

**Estado de la entrega de esta documentación:** la matriz se proporciona con estado `NO EJECUTADO`; registrar resultados reales después de probar.

## APK Android (FIS-23)

El paquete Android configurado para este proyecto es `com.fisilab.educacion`. Verificar con el equipo que sea el identificador definitivo y que no esté reservado por otra app antes del build. El archivo `app.json` fija `android.versionCode` en 1; incrementarlo en compilaciones posteriores que vayan a distribuirse como nueva versión.

La configuración `eas.json` incluye un perfil `preview` con `android.buildType = apk` para producir un archivo instalable en Android.

1. Instalar EAS CLI y acceder a la cuenta:

   ```bash
   npm install --global eas-cli
   eas login
   eas whoami
   ```

2. Desde la raíz, vincular FisiLab con un proyecto Expo/EAS cuando la CLI lo pida. Si aún no existe vinculación, ejecutar:

   ```bash
   eas build:configure -p android
   ```

   Revisar que no se reemplace involuntariamente el perfil `preview` de `eas.json`. EAS puede agregar el campo `extra.eas.projectId` a `app.json`.

3. Generar el APK:

   ```bash
   eas build -p android --profile preview
   ```

   Al configurar credenciales Android, seguir el asistente de EAS. **No subir archivos de claves o keystores al repositorio.**

4. Descargar el `.apk` desde el enlace de la compilación. Instalarlo en un dispositivo Android físico y comprobar que abre sin Expo Go y que puede iniciar sesión y navegar. Puede ser necesario permitir la instalación desde la fuente del archivo en el teléfono.

5. Registrar evidencia de la instalación y las pruebas `APK-01` a `APK-04` en la matriz.

> Un APK de `preview` sirve para instalación y demostración interna. Para una publicación formal en Play Store se requiere otra preparación y perfil de distribución. Una compilación EAS cloud **no se ha ejecutado automáticamente** al actualizar estos archivos.

## Versión y trazabilidad

Antes de entregar:

```bash
git rev-parse --short HEAD
git status
```

- Versión de FisiLab: `1.0.0` en el código revisado; confirmar antes de liberar.
- Commit exacto de la APK: **PENDIENTE**.
- Fecha del build y enlace: **PENDIENTE**.
- Dispositivo y resultado de instalación: **PENDIENTE**.
- Responsable de la validación: **PENDIENTE**.

## Estructura principal

```text
App.js, index.js       Entrada de Expo
app.json, eas.json     Configuración y build
src/app/               Inicio de sesión y pantallas docentes
src/navigation/        Navegación por rol
src/modules/fisica/    Física, lecciones, cuestionario, glosario, progreso
src/shared/            Componentes, autenticación, cliente HTTP y hooks
tests/                 Pruebas automatizadas
docs/                  Matriz y documentación de pruebas
```

## Colaboración y Registro de Interacción con IA

Cada PR debe incluir herramienta, prompt/descripción, fragmentos generados o ajustes, problemas encontrados y validación **realmente realizada**. Registrar la misma información al mover la tarjeta a Done. No declarar pruebas manuales, builds o instalaciones que aún no se hayan efectuado.
