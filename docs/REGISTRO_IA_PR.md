# Plantilla de registro de interacción con IA — PR

**Herramienta:** ChatGPT (OpenAI).

**Prompt/descripción:** Solicité revisar el ZIP completo de FisiLab, ajustar el código al cambio de alcance sin videos, preparar una matriz de pruebas funcionales FIS-22 y la configuración/documentación de APK Android FIS-23.

**Fragmentos o ajustes:** Eliminación del componente de video en el glosario; configuración Android (`android.package`, `versionCode`) y `eas.json` con perfil `preview`; actualización del README y documentación de casos de prueba en CSV/Markdown.

**Problemas encontrados:** Persistía una referencia a `VideoLinkButton` pese a eliminar videos; README conservaba texto heredado de Virtu; faltaban `android.package`, `eas.json` y matriz documentada. La funcionalidad de cuestionarios puede depender de contenido no existente en la API.

**Validación realizada:** Se inspeccionaron los archivos del ZIP y se comprobó la estructura de configuración. **PENDIENTE:** ejecutar `npm test`, `npm run lint`, pruebas manuales en dispositivo y EAS Build. Actualizar este apartado con resultados reales antes del merge/Done.
