# FIS-22 — Matriz de pruebas funcionales

> Proyecto: FisiLab · Estado inicial: **NO EJECUTADO**. Completar después de probar el APK/Expo Go y la API real.

## Datos de ejecución

- Fecha: PENDIENTE
- Responsable: PENDIENTE
- Rama y commit: PENDIENTE
- Dispositivo, Android/iOS y versión: PENDIENTE
- Versión Expo/FisiLab: PENDIENTE
- Red y backend: PENDIENTE

## Casos

| ID     | Área               | Acción                                                      | Resultado esperado                                          | Estado       |
| ------ | ------------------ | ----------------------------------------------------------- | ----------------------------------------------------------- | ------------ |
| AUT-01 | Sin sesión         | Abrir app sin token                                         | Aparece login                                               | NO EJECUTADO |
| AUT-02 | Estudiante         | Iniciar sesión con usuario estudiante válido                | Abre Física y no panel docente                              | NO EJECUTADO |
| AUT-03 | Docente            | Iniciar sesión con usuario docente válido                   | Abre cursos docente y no Física                             | NO EJECUTADO |
| AUT-04 | Login inválido     | Ingresar credenciales incorrectas                           | Error visible, sin ingresar                                 | NO EJECUTADO |
| AUT-05 | Validación         | Intentar login con campos vacíos                            | No inicia sesión y muestra validación                       | NO EJECUTADO |
| AUT-06 | Persistencia       | Login, cerrar app, volver a abrir                           | Recupera sesión válida mediante /auth/me                    | NO EJECUTADO |
| AUT-07 | Logout             | Cerrar sesión y pulsar atrás                                | Regresa al login y no recupera pantallas privadas           | NO EJECUTADO |
| AUT-08 | Sin red al iniciar | Desconectar internet al recuperar sesión                    | Error y posibilidad de reintento sin perder token por corte | NO EJECUTADO |
| FIS-01 | Inicio Física      | Entrar como estudiante con conexión                         | Lista datos reales de /contenidos/fisica                    | NO EJECUTADO |
| FIS-02 | Unidades           | Revisar unidades disponibles                                | Títulos, estados y lecciones coherentes con API             | NO EJECUTADO |
| FIS-03 | Lección            | Abrir Segunda Ley de Newton                                 | Carga definición y ejemplo de API                           | NO EJECUTADO |
| FIS-04 | Marcar estudio     | Abrir lección pendiente sin cuestionario y marcar estudiada | POST registra estado; botón deshabilita al estudiar         | NO EJECUTADO |
| FIS-05 | Refresco           | Marcar lección y regresar a Física                          | Refleja nuevo estado al regresar                            | NO EJECUTADO |
| FIS-06 | Progreso           | Abrir Ver mi progreso                                       | Conteos y porcentaje coherentes con lecciones disponibles   | NO EJECUTADO |
| FIS-07 | Aislamiento        | Iniciar con otro estudiante sin progreso                    | Muestra progreso de ese estudiante, no del anterior         | NO EJECUTADO |
| GLO-01 | Glosario           | Abrir glosario de Física                                    | Muestra conceptos desde /glosarios/fisica                   | NO EJECUTADO |
| GLO-02 | Búsqueda           | Buscar un término existente                                 | Aparecen resultados relacionados y definiciones             | NO EJECUTADO |
| GLO-03 | Sin resultados     | Buscar término inexistente                                  | Muestra mensaje sin resultados                              | NO EJECUTADO |
| GLO-04 | Limpiar            | Buscar y pulsar Limpiar búsqueda                            | Regresa al listado sin filtro                               | NO EJECUTADO |
| GLO-05 | Sin conexión       | Abrir glosario sin internet y luego reconectar              | Error claro y Reintentar funciona                           | NO EJECUTADO |
| CUE-01 | Disponibilidad     | Abrir lección sin cuestionario                              | No muestra botón de cuestionario; permite estudiar          | NO EJECUTADO |
| CUE-02 | Inicio quiz        | Abrir lección que sí tenga cuestionario                     | Crea intento y carga cinco preguntas reales                 | NO EJECUTADO |
| CUE-03 | Selección          | Elegir alternativa y confirmar                              | Una sola selección, confirmación enviada                    | NO EJECUTADO |
| CUE-04 | Feedback           | Confirmar respuesta y continuar                             | Muestra correcto/incorrecto antes de avanzar                | NO EJECUTADO |
| CUE-05 | Final              | Completar cinco preguntas                                   | Muestra nota, aciertos y estado aprobado/no aprobado        | NO EJECUTADO |
| CUE-06 | Revisión           | Responder alguna pregunta incorrectamente                   | Permite revisar opciones correctas/explicación              | NO EJECUTADO |
| CUE-07 | Reintento          | Pulsar Reintentar cuestionario                              | Se genera un intento nuevo                                  | NO EJECUTADO |
| CUE-08 | Temporizador       | Dejar acabar el tiempo con preguntas pendientes             | Gestiona vencimiento sin bloqueo o cierre inesperado        | NO EJECUTADO |
| DOC-01 | Cursos             | Entrar como docente                                         | GET /docente/cursos, lista en solo lectura                  | NO EJECUTADO |
| DOC-02 | Estudiantes        | Abrir curso del docente                                     | Lista estudiantes con avance y promedio                     | NO EJECUTADO |
| DOC-03 | Curso vacío        | Abrir curso sin estudiantes si existe                       | Mensaje de lista vacía sin error                            | NO EJECUTADO |
| DOC-04 | Detalle estudiante | Abrir estudiante de curso                                   | Muestra métricas y lecciones del estudiante                 | NO EJECUTADO |
| DOC-05 | Detalle lección    | Abrir informe de lección del alumno                         | Muestra nota vigente, aciertos y errores si existen         | NO EJECUTADO |
| DOC-06 | Permisos           | Intentar acceder a datos docentes con estudiante            | Acceso denegado (403) y sin datos privados                  | NO EJECUTADO |
| API-01 | 401                | Simular sesión vencida                                      | Solicita nuevo login/gestiona sesión                        | NO EJECUTADO |
| API-02 | 403                | Consultar recurso sin permisos                              | Informa que está prohibido; no crashea                      | NO EJECUTADO |
| API-03 | 404                | Solicitar ID inexistente                                    | Mensaje claro de no encontrado                              | NO EJECUTADO |
| API-04 | Red                | Activar modo avión durante consulta                         | Mensaje de conexión y Reintentar                            | NO EJECUTADO |
| UI-01  | Pantalla pequeña   | Probar ancho cercano a 360dp                                | Texto no se corta ni aparece scroll horizontal              | NO EJECUTADO |
| UI-02  | Accesibilidad      | Aumentar tamaño de fuente del sistema                       | Controles e información principales legibles                | NO EJECUTADO |
| APK-01 | Build              | Generar APK con perfil preview de EAS                       | Compilación exitosa y URL de artefacto                      | NO EJECUTADO |
| APK-02 | Instalación        | Instalar APK en Android físico                              | Se instala y abre sin Expo Go                               | NO EJECUTADO |
| APK-03 | Independencia      | Reiniciar y abrir FisiLab instalada                         | Login y navegación funcionan de forma independiente         | NO EJECUTADO |
| APK-04 | Versión            | Registrar commit y versión instalada                        | Evidencia de versión, SHA y enlace APK                      | NO EJECUTADO |

## Pruebas automatizadas

Ejecutar en la raíz del proyecto:

```bash
npm ci
npm test
npm run lint
```

**Registrar aquí la salida real**, cantidad de pruebas aprobadas/rechazadas y errores (no afirmar aprobación antes de ejecutar).

## Evidencias y defectos

- Capturas o video de ejecución (no incluir credenciales ni tokens).
- Para fallas: ID, pasos de reproducción, esperado/observado, entorno, captura, enlace de issue y corrección.
- Después de corregir: registrar una nueva ejecución del mismo caso.

## Criterio de cierre

FIS-22 solo debe pasar a Done cuando se ejecuten los casos aplicables, se documente lo no disponible (por ejemplo, ausencia de cuestionarios reales), se registren los fallos y se acuerde el criterio de aceptación de los bloqueados.

## Limitaciones conocidas

- Los cuestionarios de Física pueden no existir todavía en la API. Marcar los casos CUE-02 a CUE-08 como **BLOQUEADO POR DATOS**, no como aprobados.
- Las cuentas y cursos de prueba pueden cambiar. No poner claves reales en capturas ni repositorios.
- El contenido disponible puede cambiar; evaluar contra los datos actuales, no contra un porcentaje prefijado.
