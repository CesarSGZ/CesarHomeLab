# Terra · geometría para el visor 3D y el CFD

- `build_geometry.py` escribe la sección `geometry` de `control/data/terra-thermal-summary.json`.
  Cada pieza lleva `role` (heat, fan, duct, structure, porous) y `certainty`
  (measured, official, photo, assumed), y su `basis` dice de dónde sale la cota.
  `--check` solo comprueba que nada macizo se solape ni se salga de la caja.
- `export_stl.py` saca un STL por pieza, zona porosa, disco de ventilador y ranuras de cada panel,
  en metros, más `manifest.json` con la condición de contorno prevista para cada uno.
  Por defecto escribe en `Escritorio\Claude\Datos\Terra\cfd-geometria`.

El visor (`control/thermal-viewer.js`) lee la misma geometría. Después de tocarlo hay que recompilar el bundle:

    esbuild control/thermal-viewer.js --bundle --minify --format=iife --target=es2020 \
      --alias:three=./control/vendor/three.module.min.js --outfile=control/thermal-viewer.bundle.js

Ejes (mm): x de delante (nogal, fuente) hacia atrás (I/O), y del panel de la gráfica al del procesador, z hacia arriba.
Las preguntas abiertas (lo que hay que medir antes del CFD) están en `geometry.open_questions`.

## CFD con OpenFOAM (carpeta `openfoam/`)

OpenFOAM v2512 para Windows (build MinGW de ESI/Keysight, en `C:\Program Files\ESI-OpenCFD`) y
ParaView 6.2 portable (`Escritorio\Claude\Cache\CFD\ParaView`).

```
python tools/terra-cfd/openfoam/make_case.py --config S07 --cell 3      # escribe el caso en Datos\Terra\cfd-casos
python tools/terra-cfd/openfoam/run_case.py <caso> --np 8 --loops 6     # malla, simula y ajusta los ventiladores
pvbatch tools/terra-cfd/openfoam/render.py <caso> <salida> Datos\Terra\cfd-geometria   # imágenes
```

- `foam.bat` prepara el entorno de OpenFOAM para una orden suelta (`foam.bat checkMesh`).
- Dominio: el aire de dentro de la caja. Sólidos recortados con topoSet + subsetMesh; `run_case.py` cambia
  el patch `oldInternalFaces` de `empty` a `wall` (si no, simpleFoam no resuelve la velocidad).
- Ventiladores: fuerza en su zona cilíndrica; el salto de presión se corrige en cada vuelta hacia su curva
  (Noctua oficial; gráfica y fuente estimadas). Rejillas, aletas, cables y memoria: zonas porosas.
- Temperatura: escalar pasivo (scalarTransport) con el calor medido en cada pieza. Paredes adiabáticas.
- En v2512 las fuentes `semiImplicitSource` van en `sources { U ((x y z) 0); }`; `injectionRateSuSp` se ignora sin avisar.
- Orientación: los ejes del modelo (x frontal→trasera, y panel gráfica→panel CPU, z arriba) forman una referencia
  reflejada respecto a la caja real. El visor de la web lo corrige con su cambio de ejes y `render.py` hace lo mismo
  (y → −y, vectores incluidos) para que las imágenes del CFD coincidan con el PC y con el visor. La física no cambia
  con el reflejo (los ventiladores no llevan giro en el modelo), así que los resultados valen igual.
- Aire en el visor 3D: `pvbatch tools/terra-cfd/openfoam/export_streams.py <caso> control/data/cfd/s07-streams.bin`
  exporta ~3.000 líneas de corriente (binario compacto, coordenadas del modelo). El visor las anima con un shader
  (pulsos a la velocidad real del aire, color por temperatura). Después de tocar `thermal-viewer.js`, recompilar el bundle.

### Modelo v5: predecir antes de medir

    python prereg.py --run                                    # 28 casos, ~25 min cada uno; se puede cortar y relanzar
    python prereg_eval.py --json Datos\Terra\modelo\prediccion.json    # a ciegas, predicciones y márgenes
    python ../../thermal-bench/dynfit.py --v5 --json Datos\Terra\modelo\dinamico-v5.json
    python prereg.py --streams                                # aire del visor
    python publish_prereg.py --written AAAA-MM-DD --dyn Datos\Terra\modelo\dinamico-v5.json

Las vueltas del ventilador de arriba (~1.400) se deducen de su señal, no están medidas: con ellas el error a ciegas es 1,9 °C; con las
2.200 de noviembre, 1,5. No se elige la que mejor nota da: el margen de S08, S09 y S10 cubre las dos (`widen_top_rpm`). Para salir de dudas,
conectar cinco minutos el de arriba en el conector del de abajo, que sí da una lectura válida.

La prueba real: `thermal-bench/run_session.py --plan ab --change "..."` (95 min, normal y cambio alternados) y
`thermal-bench/ab_analyze.py`, que dice si la predicción acierta. `publish_final.py` queda como registro de noviembre.

`openfoam/render_story.py` hace el vídeo del CV: cámara fija de frente, líneas sembradas solo en los ventiladores
y trazos que avanzan a la velocidad real del aire (a cámara lenta), coloreados de 19 a 36 °C. `export_streams.py`
siembra igual para el visor (700 semillas, cada línea en el sentido del aire y sin las vueltas de fuera de la caja).
