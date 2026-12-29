# Siam MCP · Rust

Servidor opcional por stdio. No abre sesiones, lee páginas ni instala diseños. El asistente puede listar los widgets y proponer un tablero que tú revisas en Creator. Las cinco herramientas funcionan en Rust. El servidor JavaScript sigue disponible por compatibilidad. El adaptador nativo rechaza estilos fuera de rango.

Desde la raíz del repositorio, ejecuta `cargo build --locked --release --manifest-path native/siam-mcp/Cargo.toml` y después `node tests/native-mcp.mjs native/siam-mcp/target/release/siam-mcp.exe` (omite .exe fuera de Windows). Usa la ruta absoluta del binario como command en tu cliente MCP, sin argumentos. Ejecuta el prompt plan-workspace.

El catálogo incluido debe coincidir con WIDGETS en core/appearance.mjs. La prueba comprueba cada entrada y valida la propuesta con el SDK del navegador.
