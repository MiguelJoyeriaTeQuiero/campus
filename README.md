# TQ Formación

Campus para el equipo de Te Quiero con gestión manual de formación y concurso multijugador en directo.

## Contenido de los cursos e imagen de perfil

En **Catálogo**, Personas puede abrir un curso y pulsar **Añadir contenido** para publicar un archivo de hasta 50 MB, un enlace o una lección de texto. Al crear un curso se abre su ficha. Los materiales se leen desde **Contenido del curso** y Personas puede ocultarlos o volver a mostrarlos. La subida de archivos usa la URL de Supabase y la clave privada del servidor para preparar un espacio privado en Storage al subir el primer archivo. En instalaciones que solo usan `DATABASE_URL`, configura también el acceso por API a ese mismo proyecto para habilitar las subidas.

En el menú de cuenta, **Cambiar imagen de perfil** permite generar un avatar, elegir una foto o usar la cámara del móvil. La vista previa muestra el recorte circular antes de **Guardar imagen**. También se puede volver a las iniciales.

El alumno puede abrir **Mi cuenta · Apariencia** desde su avatar o desde el menú móvil. En **Aspecto** elige el tema, el color, la portada, el tamaño del texto, el espacio y el movimiento. En **Inicio** puede reordenar seis bloques y fijar hasta tres secciones o procedimientos publicados. En **Insignias** puede exponer tres logros conseguidos y elegir una medalla favorita junto a su avatar. **Guardar mi aspecto** aplica la vista previa a su cuenta en todos sus dispositivos. **Volver al estilo TQ** restaura el diseño inicial.

## Aprendizaje desde la tienda

- **El escaparate de cinco segundos.** Desde Inicio, abre «Montar mi vitrina». Un montaje nuevo empieza con cuatro expositores vacíos. Arrastra una joya desde la bandeja hasta su soporte, o toca la joya y después el expositor. Puedes acercar los soportes al cristal, llevarlos al fondo y devolver joyas a la bandeja. Guarda el borrador en cualquier momento. Cuando tengas una pieza protagonista, ensaya el montaje o publícalo para que otra persona lo vea durante cinco segundos y elija la joya que recuerda primero. Cada cuenta aporta una respuesta por montaje publicado.
  - En **Bandeja de joyas → Subir joya**, elige una foto o hazla con el móvil, escribe el nombre y selecciona el expositor. Revisa cómo queda sobre el soporte antes de añadirla. Las joyas que sube el Departamento de Personas aparecen en la bandeja de todo el equipo. Las que sube un alumno quedan en su bandeja personal y se ven en las vitrinas que publique con ellas.
- **Ojo de joyera.** En Inicio, el alumno abre una pieza, amplía sus fotografías y marca el detalle que revisaría. Después puede comparar su marca con la del taller, leer la explicación y escucharla. Al resolver seis piezas distintas obtiene la insignia en su expediente. Desde **Inicio → Gestión del equipo → Ojo de joyera**, Personas puede preparar sus propios casos con hasta tres fotos, señalar la zona que se quiere enseñar, añadir una explicación y grabar o cargar su voz. Cada caso publicado tiene una etiqueta QR imprimible para colocar junto a la pieza de práctica.
- **Continuar donde lo dejé.** Al reproducir un MP4 o WebM dentro del campus, el alumno guarda su posición en su cuenta. Al regresar a Inicio, **Continuar** abre el último vídeo pendiente en ese punto. Los enlaces a YouTube se reproducen fuera del campus. En **Catálogo → curso → Organizar por lecciones**, Personas agrupa materiales y ordena las lecciones. Las flechas junto a cada material permiten moverlo dentro de su lección.
- **Modo mostrador.** Desde Inicio o el menú del campus se puede buscar un procedimiento por título, palabras clave o contenido de los pasos. Personas crea la ficha, puede guardarla como borrador y la publica para todas las tiendas. Cada actualización identifica su versión. Al archivar la ficha deja de estar disponible para el alumnado. Un procedimiento puede enlazar a un vídeo del catálogo en un minuto y segundo concretos.
- **Retos por turnos.** En Inicio o en TQ en directo, abre **Retos por turnos**. Personas selecciona tres preguntas de un cuestionario, asigna las fechas y puede vincular material de repaso. Cada alumno puede contestar en distintos turnos y revisar sus respuestas al terminar. Personas ve participación y aciertos por pregunta. El plazo sigue la hora de Canarias.
- **Validación en tienda.** Desde Inicio, abre **Validación en tienda**. Personas configura tres pasos observables por curso y designa responsables por centro. Cada responsable puede registrar una observación de otra persona inscrita de su centro. Si algún paso necesita apoyo, puede volver a observarlo en otro turno. El expediente conserva los resultados y las notas de cada observación. La acreditación del curso y la validación práctica se consultan por separado.

## Abrirlo en Windows

Para entrar con las cuentas de empresa, abre **Abrir-Campus.cmd** y elige **3**. Si el servidor necesita su clave de Supabase, el lanzador muestra el enlace al proyecto y permite pegar la clave de **Secret keys** en la consola de tu PC. Comprueba la conexión antes de guardarla en `.env.local`. Las opciones **1** y **2** abren la demo.

Instala Node.js 22.13 o posterior (se ha probado con Node 24). Descomprime el proyecto en una carpeta con permisos de escritura y abre **Abrir-Campus.cmd**. La primera ejecución instala las dependencias declaradas en el proyecto y necesita conexión a npm. Elige **1** para recorrer la app en tu ordenador o **2** para presentar desde el ordenador y participar con móviles conectados a su misma red. Conserva abierta la ventana mientras utilizas el campus.

Pulsa **Entrar al campus** y elige **Personas**, **Celia** o **Marta**. En una demostración nueva, el inicio de Personas muestra 6 personas activas, 13 convocatorias abiertas y 4 solicitudes pendientes. El catálogo contiene 72 formaciones. El lanzador abre la dirección correspondiente al puerto disponible en tu PC.

El lanzador prepara las pantallas antes de abrir el navegador y reutiliza esa compilación al volver a abrir el campus en la misma dirección y puerto. Si cambian el código o la configuración, vuelve a prepararlas automáticamente. Para trabajar con recarga en directo, utiliza `npm run dev` o `npm run demo`.

## Qué probar con cada perfil

- **Personas**. Busca *Gestión de equipos* en el catálogo y abre su convocatoria. Verás los tres módulos de 10 horas y la asistencia de Sara, Hugo y Celia. En Solicitudes puedes revisar la petición de Daniel Ruiz sobre Excel/Sheets.
- **Celia, tienda**. Abre **Mi camino** para ver las tres formaciones acreditadas de las cinco que cuentan para N2. En **Mi expediente** aparecen sus solicitudes, insignias y recomendaciones.
- **Marta, oficina**. En **Mi expediente** encontrarás el certificado de SAGE 200, los cierres mensuales y los modelos fiscales canarios. **Mi camino** muestra las dos acreditaciones de su itinerario de seis formaciones.

La demostración reproduce los datos ficticios de 06_Prototipo_navegable. Las fechas de mes o año se muestran con la precisión del prototipo. Los códigos que empiezan por DEMO identifican formaciones para las que el prototipo no proporcionaba código. Los cambios se conservan en `data/prototipo.sqlite`. La instalación de empresa y la demostración anterior conservan sus propias bases. Para abrir la demo anterior, establece `TQ_DEMO_DATA=anterior` antes de lanzar el campus.

## Primera vuelta con Personas

Para probar el campus con una cuenta de estudiante ya creada en la instalación local, abre su ficha en **Personas**. El último tramo de la dirección es su identificador. Tras cargar los datos del prototipo, ejecuta `npm run cargar:prototipo -- --estudiante IDENTIFICADOR` para incorporar a esa cuenta de prueba el recorrido de tienda. Desde el inicio de Personas, **Acceso de estudiante → Entrar con otra cuenta** abre el formulario de acceso. En la demo independiente puedes elegir a Celia o Marta.

Si ya utilizas el campus local y quieres añadir los ejemplos a la instalación abierta, ejecuta `npm run cargar:prototipo` dentro de `tq-campus` y actualiza **Inicio**. Esta acción incorpora los registros una sola vez a `data/campus.sqlite` y conserva las fichas existentes. Ante un código o correo duplicado, cancela la operación completa. El lanzador **Abrir-Campus.cmd** sigue abriendo la demostración independiente.

1. Desde **Personas**, crea una ficha con correo, centro y puesto. Usa la acción de habilitar acceso y establece una contraseña para la persona.
2. Crea una formación en el catálogo. Indica modalidad, duración, condiciones de acreditación y, si procede, el enlace al contenido o la vigencia de la acreditación.
3. Abre una convocatoria desde el curso. Define fechas y plazas, y selecciona personas o un colectivo por centro, departamento, puesto o nivel.
4. En la convocatoria, pasa asistencia en bloque y corrige las excepciones. Si la formación requiere una evaluación o una comprobación práctica, registra ese resultado para acreditar.
5. Abre el expediente de la persona para consultar su inscripción y el resultado. Desde su propio acceso puede ver el itinerario, solicitar formación y consultar las decisiones.

## Práctica y seguimiento del aprendizaje

**Guía Te Quiero**, en el menú de alumnos y Personas, adapta los 13 capítulos de la guía general de 100 páginas. Permite buscar por tema o código, leer una ficha, abrir las fotografías de los cierres y practicar con situaciones de tienda. Cada ficha identifica sus páginas de origen. Las marcas de lectura y las fichas guardadas se conservan en la cuenta del lector. El servidor entrega el contenido y las ilustraciones a sesiones activas del campus.

- **Inicio de alumno** da prioridad a un relevo de equipo pendiente, un refuerzo asignado, una actualización de curso o una simulación abierta. También permite retomar cuadernos y vídeos. **Así será tu primera semana** reúne el itinerario, la próxima sesión y un primer ensayo.
- **Ensayo general** propone un caso de inventario entre tres personas. Cada participante ocupa un puesto y decide qué información pasa al siguiente. Al terminar, el equipo y Personas pueden recorrer el historial y ver las consecuencias.
- **Gestión del equipo → ¿Dónde se atasca el equipo?** reúne las observaciones registradas en **Validación en tienda**. Personas puede abrir un curso, elegir un paso y asignar un refuerzo. El alumno lo practica desde **Mis refuerzos**. La siguiente observación compatible permite comparar el resultado.
- En **Mi camino → Prueba tu próximo puesto**, el alumno puede simular un turno de tienda o de logística. Cada recorrido tiene tres decisiones y conserva el progreso. El resultado orienta el desarrollo profesional. Las acreditaciones se conceden mediante el proceso de formación habitual.
- En la ficha de un curso, Personas puede publicar qué paso ha cambiado, la explicación y una pregunta de aplicación. **Cambios en mis cursos** muestra estas versiones a quienes ya tenían el curso acreditado al publicarse el cambio.
- **Mi expediente → Mi mapa de competencias** permite abrir la actividad, la práctica observada o la acreditación que respalda cada entrada y consultar el siguiente paso.

## Presentar un concurso

Entra como **Personas**, abre **TQ en directo** y utiliza uno de los cuestionarios de ejemplo o crea el tuyo. Puedes escribir las preguntas, editar las respuestas, señalar la correcta y ajustar el tiempo. La sesión conserva la versión de las preguntas con la que se lanzó.

**Para jugar tú**, elige un cuestionario y pulsa **Probar en solitario**. La primera pregunta se abre al momento. Responde en esa misma pantalla, avanza por las rondas y consulta tu puntuación. El mismo botón aparece en la sala de espera y en el podio de tus partidas finalizadas. El ensayo abre una copia privada de las preguntas que presentaste, y al terminar puedes volver a la partida original.

Pulsa **Invitar y presentar**. La sala se abre y cada empleado con ficha activa en ese momento recibe una invitación personal. Quien tiene el campus abierto ve el aviso y puede pulsar **Entrar en la partida**. Quien entra más tarde encuentra la invitación en la campana o en **TQ en directo**. Se puede entrar por primera vez mientras la sala espera. Al comenzar el concurso se cierra la admisión, y quienes ya han entrado pueden volver a su misma plaza.

En la pantalla de presentación verás cuántas personas han sido invitadas y cuántas han entrado. En cuanto el primer empleado acepte la invitación y aparezca en la sala, se habilitará **Empezar partida**. Al terminar quedan el podio y un resumen por pregunta.

**Para probar las dos pantallas del concurso en un solo PC**, abre el campus con Celia o Marta en una ventana privada y presenta con el perfil Personas en la ventana principal. **Desde móviles de la misma Wi-Fi**, elige la opción 2 del lanzador. El equipo abre la dirección del campus que aparece en la consola y accede con su cuenta de empleado. La red debe permitir el acceso al puerto del campus.

**Avisos con el campus cerrado.** En la instalación de empresa, configura `TQ_PUBLIC_ORIGIN` con el origen público HTTPS. El servidor guarda sus claves de Web Push en la base de datos. Cada empleado que quiera recibir el aviso fuera del campus abre **TQ en directo → Activar avisos** en su dispositivo y concede el permiso del navegador. Debe conservar su sesión iniciada. En iPhone o iPad se añade el campus a la pantalla de inicio y se activa el aviso desde esa aplicación. En una demo HTTP de la red local, la campana funciona con la página abierta. Para desactivar los avisos del sistema en toda la instalación, establece `TQ_PUSH_DISABLED=1`.

## Comandos

```sh
npm ci
npm run demo
npm run demo:lan
```

Ejecuta un único modo de servidor a la vez por puerto. La consola muestra la dirección de acceso. En el lanzador de Windows se busca un puerto libre a partir de 3000. Con npm puedes establecer `PORT`.

## Configurar el campus de empresa

1. Copia `.env.example` como `.env.local`. Configura `TQ_ADMIN_EMAIL` y una contraseña inicial de 12 a 128 caracteres en `TQ_ADMIN_PASSWORD`. La aplicación inicializa la cuenta de Personas al primer acceso. El almacén de cuentas guarda un hash de la contraseña. Elimina el secreto inicial de la configuración después de inicializar la cuenta y conserva tu credencial de acceso.
2. En un proyecto Supabase nuevo, aplica las migraciones de `supabase/migrations/` en orden. Para conectar el servidor mediante la API, configura `NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SECRET_KEY` en `.env.local`. Mantén la clave secreta exclusivamente en el servidor. También se admite una conexión PostgreSQL mediante `DATABASE_URL` cuando se omiten las variables de la API. La aplicación gestiona sus propias cuentas y sesiones.
3. Para desarrollo local ejecuta `npm run dev`. Para el servicio compilado ejecuta `npm run build` y luego `npm start`. Ambos sirven la web y la API en el mismo puerto. En una base nueva, ejecuta `npm run cargar:plan` para incorporar el catálogo y los itinerarios de Personas. Puedes repetir la carga de la misma versión.
4. En un despliegue de empresa, sirve el proceso Node detrás de HTTPS, define la URL pública y conserva las copias de seguridad de la base. Las cookies de empresa llevan `Secure` en producción. Para comprobar un servidor compilado en HTTP privado durante una prueba se puede indicar `TQ_COOKIE_SECURE=0`.

## Plan de formación de Personas

En **Personas → Editar ficha**, selecciona el puesto del plan, el nivel reconocido, la fecha de incorporación al puesto y el acceso a sistemas. El alumno verá las obligaciones comunes y los requisitos de su nivel en **Mi camino**. El administrador puede consultar el mismo listado desde el expediente de la persona y comparar los requisitos de los 33 puestos en **Itinerarios**.

Una asignación queda pendiente hasta que Personas inscribe a la persona en una convocatoria. El campus contrasta las acreditaciones por curso y fecha, reconoce las vigentes y señala las renovaciones. Los puentes a otros puestos aparecen como formación solicitable o recomendada. Las formaciones del antiguo prototipo sin equivalencia confirmada se consultan con **Catálogo → Incluir archivadas**.

## Estructura y verificación

- **Next.js y React** sirven la portada, el campus, la sala de proyección y el mando móvil.
- **NestJS** atiende las rutas `/api/auth`, `/api/training` y `/api/game`. Comprueba permisos, valida los datos, controla el reloj del juego y calcula los puntos en el servidor.
- **Persistencia** con transacciones SQLite o PostgreSQL. Los módulos comparten la misma API de almacenamiento. Las invitaciones y la lista de participantes se mantienen al recargar la página.
- **Pruebas** con `npm test`. Cubren acceso, persistencia, convocatorias, acreditaciones, solicitudes, ejercicios y reglas del concurso.

El comando `npm run cargar:plan` utiliza la conexión de la instalación y conserva los identificadores de las convocatorias y las acreditaciones.

