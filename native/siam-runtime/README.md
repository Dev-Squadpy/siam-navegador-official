# Núcleo portátil de Siam

El módulo Rust comparte cálculos de fechas, conversiones, prioridades de actividades y límites del estante y suspensión de pestañas entre las interfaces. No importa funciones del sistema ni recibe textos, nombres de archivos o direcciones. Se instancia al primer uso. El navegador mantiene las operaciones anteriores como respaldo cuando WebAssembly está deshabilitado.

Para regenerar el módulo incluido en el repositorio desde la raíz:

~~~sh
rustup target add wasm32-unknown-unknown
node scripts/compile-runtime.mjs
node --test tests/runtime.test.mjs tests/notch.test.mjs tests/life-tools.test.mjs tests/island-tools.test.mjs
~~~

La política de contenido de la interfaz local permite compilar WebAssembly. La política de las páginas remotas permanece intacta. No se admite código de widgets en este módulo.
