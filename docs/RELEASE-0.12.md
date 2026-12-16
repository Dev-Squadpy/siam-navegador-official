# Siam 0.12.0 · Pestañas y control

Interfaz minimalista con marcas originales de sitios incluidas localmente, favicons del sitio visitado e iconos estándar de herramientas. Conserva temas, fondos propios, audio, Studio y edición gamer.

- Pestañas en árbol, pilas plegables en acordeón, búsqueda, desplazamiento sin encoger, pestañas fijadas protegidas contra cierre accidental, hibernación, silenciado, recarga periódica con cuenta atrás, recuperar cierres y sesiones con nombre. Ctrl/⌘+Tab cambia de pestaña y Ctrl/⌘+Shift+T recupera un cierre normal.
- Bóveda cifrada local: importa CSV exportados por uno o más perfiles de Chrome, Edge o Firefox, con revisión previa y etiquetas. Cifrado del sistema o frase propia con scrypt/AES-256-GCM; bloqueo por inactividad. Rellenado manual solo en el origen HTTPS exacto, sin enviar el formulario. No descifra bases de otros navegadores ni sincroniza cuentas de Siam.
- Instala y exporta ZIP de extensiones locales Manifest V3 de contenido: muestra orígenes y huella antes de instalar y verifica archivos al iniciar. Compatibilidad limitada a scripts/CSS aislados y storage, sin background ni APIs privilegiadas; no instalación directa de tiendas ni compatibilidad universal Chrome/Firefox/Opera.
- Compartir pestaña o ventana por HTTPS con certificado temporal y huella visible, puerto elegido, acceso local por defecto y LAN explícita. Solo vista o solicitudes de control que el propietario aprueba una por una. Caduca a los 15 minutos y Detener revoca el enlace. No comparte privadas/Tor ni paneles abiertos. El control se limita al contenido web; no permite administrar el navegador o autorizar agentes. Requiere conectividad y comprobar la huella del certificado, sin túnel automático.
- Políticas de empresa con permisos expresos para contraseñas, extensiones, compartir y agentes. Pausa y revocación de propuestas, lectura vinculada al documento aprobado y comprobación de procedencia de fuentes (origen, estado HTTP y SHA-256). No certifica la verdad de las afirmaciones.
- Accesos de cuentas a proveedores, correo web, agenda local y lector RSS ya integrados. Los proveedores pueden rechazar Electron; no hay inicio de sesión propio de Siam, IMAP/SMTP ni sincronización automática.
- Arranque desde terminal con URL, modo gamer y archivo de política: `npm run siam -- https://example.com --gamer`.

Instaladores EXE, DEB/AppImage y DMG Intel/Apple Silicon, además de portables. Publicación condicionada a pruebas y verificación de los nueve paquetes y checksums. Alfa sin firma ni notarización; no desactives las protecciones del sistema. El repositorio es privado y requiere acceso.

[Uso y límites](https://github.com/Dev-Squadpy/navegador/blob/main/docs/SIAM-0.12.md).
