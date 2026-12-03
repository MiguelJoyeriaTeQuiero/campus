'use strict';

// Each attempt retains its case version so its decisions can be reviewed after a replay.
const next = {
  counter: {label:'Consultar procedimientos',route:'mostrador'},
  rehearsal: {label:'Ensayar un relevo en equipo',route:'ensayo'}
};

const manager = {
  id:'encargada-v1', title:'Encargada de tienda', setting:'Tienda', icon:'store',
  description:'Organiza la apertura, acompaña a una compañera y deja preparado el relevo.',
  photo:'/fotos/vitrina.webp', steps:[
    {id:'apertura',time:'09:45',title:'Quince minutos para abrir',
      prompt:'El terminal principal sigue actualizándose. Una compañera está en su primer día y hay una entrega por revisar. ¿Cómo repartes el trabajo?',
      skill:{id:'priorizacion',title:'Priorización',next:next.counter}, options:[
        {id:'terminal',label:'Me ocupo del terminal y pido al equipo que espere mis instrucciones.',outcome:'Resuelves la incidencia, pero recepción y acogida quedan paradas.',handoff:'La tienda abre con la entrega pendiente y sin un referente para la nueva compañera.',tip:'Antes de resolver una incidencia, asigna también las tareas que pueden avanzar en paralelo.'},
        {id:'reparto',label:'Asigno la entrega a una persona con experiencia y preparo con la nueva un puesto operativo.',outcome:'La tienda abre con un puesto disponible y una persona responsable de la entrega.',handoff:'El equipo conoce el reparto. La compañera nueva ya ha visto cómo preparar un puesto.',strong:true,tip:'Mantén una hora de revisión para las tareas delegadas.'},
        {id:'entrega',label:'Reunimos al equipo para revisar la entrega y después preparamos los puestos.',outcome:'Comprobáis la mercancía juntos. La apertura se retrasa al dejar todos los puestos para el final.',handoff:'La primera clienta espera mientras termináis de preparar un puesto.',tip:'Ordena las tareas por su impacto en la apertura y aprovecha las que admiten delegación.'}
      ]},
    {id:'acompanar',time:'12:10',title:'Una pregunta en el mostrador',
      prompt:'Una clienta pregunta si se puede ajustar una pulsera. Tu compañera duda y te busca con la mirada. ¿Cómo intervienes?',
      skill:{id:'acompanamiento',title:'Acompañamiento del equipo',next:next.rehearsal},options:[
        {id:'guiar',label:'Guío a mi compañera para comprobar la ficha y dejo que explique la respuesta.',outcome:'La clienta recibe una respuesta contrastada y la compañera practica cómo encontrarla.',handoff:'Tu compañera ya sabe dónde comprobar la ficha y puede explicarlo en el relevo.',strong:true,tip:'Pídele que te explique qué comprobará la próxima vez.'},
        {id:'resolver',label:'Respondo yo y le digo que la próxima vez observe cómo lo hago.',outcome:'La consulta se resuelve rápido, pero ella sigue dependiendo de ti para la siguiente.',handoff:'Tu compañera pide incluir en el relevo dónde consultar los ajustes.',tip:'Dale una tarea durante la consulta, como localizar la referencia o explicar el siguiente paso.'},
        {id:'aplazar',label:'Pido a la clienta que vuelva cuando esté la compañera que conoce esa colección.',outcome:'Evitas prometer un ajuste sin comprobarlo. La clienta se marcha sin un plazo para recibir respuesta.',handoff:'Queda pendiente confirmar el ajuste y contactar con la clienta.',tip:'Acuerda quién comprobará la respuesta y cuándo podrá contar con ella la clienta.'}
      ]},
    {id:'relevo',time:'15:45',title:'El relevo empieza en cinco minutos',
      prompt:'El segundo terminal ya funciona, pero queda por verificar una diferencia en la entrega. Llega el equipo de tarde. ¿Qué compartes?',
      skill:{id:'relevo',title:'Comunicación de relevo',next:next.counter},options:[
        {id:'verbal',label:'Cuento la mañana de principio a fin mientras el equipo se incorpora.',outcome:'El equipo conoce el contexto, aunque quien entra después se pierde el pendiente.',tip:'Deja por escrito lo pendiente y pide a quien lo recibe que confirme el siguiente paso.'},
        {id:'nota',label:'Dejo una nota con la diferencia en la entrega para que se revise por la tarde.',outcome:'La incidencia queda visible. Dos personas empiezan a revisarla por separado.',tip:'Añade una persona responsable y una hora de comprobación.'},
        {id:'responsable',label:'Dejo anotados la referencia y el estado. Acuerdo con una persona el siguiente paso y la hora.',outcome:'El turno de tarde puede continuar la revisión sin repetir el trabajo de la mañana.',strong:true,tip:'Usa el mismo formato en el próximo relevo real.'}
      ]}
  ]
};

const logistics = {
  id:'logistica-v1',title:'Coordinación logística',setting:'Operaciones',icon:'layers',
  description:'Sigue una pieza desde la recepción hasta la tienda y decide qué hacer cuando los datos no cuadran.',
  photo:'/fotos/joya-oro.webp',steps:[
    {id:'recepcion',time:'08:30',title:'Dos piezas con una referencia',
      prompt:'En la recepción de hoy, dos paquetes muestran la misma referencia y los acabados son distintos. La salida a tienda está prevista para media mañana. ¿Qué haces?',
      skill:{id:'trazabilidad',title:'Trazabilidad',next:next.counter},options:[
        {id:'separar',label:'Aparto las dos piezas, identifico los paquetes y contrasto el documento de origen.',outcome:'Puedes reconstruir la discrepancia y el resto de la recepción continúa.',handoff:'Las dos piezas están identificadas y el resto del envío puede prepararse.',strong:true,tip:'Conserva el vínculo entre la referencia, la etiqueta y el movimiento registrado.'},
        {id:'parecido',label:'Uso el aspecto de cada pieza para reasignar las etiquetas antes del envío.',outcome:'El envío gana tiempo, pero la etiqueta provisional puede acompañar a la pieza equivocada.',handoff:'La tienda ve etiquetas reasignadas sin confirmación y pide una comprobación.',tip:'Valida la identidad con una fuente contrastable antes de modificar el registro.'},
        {id:'parar',label:'Detengo todo el lote hasta que alguien del proveedor pueda revisar los paquetes.',outcome:'Evitas trasladar la duda a tienda, aunque varias piezas ya verificadas también quedan detenidas.',handoff:'Parte de la mercancía verificada queda en almacén mientras llega la aclaración.',tip:'Delimita qué unidades necesitan revisión para mantener el flujo de las demás.'}
      ]},
    {id:'aviso',time:'11:20',title:'La tienda espera noticias',
      prompt:'La responsable de tienda pregunta qué podrá recibir hoy. Aún falta la confirmación del proveedor. ¿Qué le comunicas?',
      skill:{id:'coordinacion',title:'Coordinación entre equipos',next:next.rehearsal},options:[
        {id:'hora',label:'Confirmo la hora habitual de entrega y trato la incidencia por separado.',outcome:'La tienda organiza el turno contando con piezas que siguen pendientes.',handoff:'La tienda necesita corregir la información que ha transmitido a su equipo.',tip:'Distingue las unidades confirmadas de las pendientes antes de comunicar un plazo.'},
        {id:'esperar',label:'Espero a tener la respuesta completa y entonces envío un único aviso.',outcome:'La información final será precisa, pero la tienda tiene que organizarse sin un primer aviso.',handoff:'El equipo de tienda pregunta de nuevo porque todavía no sabe qué parte está confirmada.',tip:'Comparte lo que sabes ahora y fija una hora para actualizarlo.'},
        {id:'parcial',label:'Detallo las unidades confirmadas, la duda pendiente y cuándo volveré a informar.',outcome:'La tienda prepara espacio para las piezas confirmadas y conoce la hora de la siguiente actualización.',handoff:'La tienda ya ha organizado la recepción parcial y espera confirmar las dos referencias.',strong:true,tip:'Mantén el compromiso de actualización incluso si la respuesta sigue pendiente.'}
      ]},
    {id:'cierre',time:'14:30',title:'La confirmación llega por fin',
      prompt:'El proveedor identifica la referencia correcta de cada acabado. Otra persona coordinará el envío de tarde. ¿Cómo cierras tu parte?',
      skill:{id:'relevo',title:'Comunicación de relevo',next:next.counter},options:[
        {id:'mensaje',label:'Reenvío la respuesta del proveedor al chat del siguiente turno.',outcome:'La información llega al equipo, pero sigue separada del registro que consultará la tienda.',tip:'Vincula la confirmación con el movimiento y el destino de las piezas.'},
        {id:'registro',label:'Actualizo las referencias, vinculo la confirmación y acuerdo quién verificará la recepción.',outcome:'Almacén y tienda comparten una referencia verificable y una persona responsable del seguimiento.',strong:true,tip:'Cierra el seguimiento cuando la tienda confirme la recepción.'},
        {id:'etiqueta',label:'Corrijo las etiquetas físicas y dejo los dos paquetes preparados para la salida.',outcome:'Los paquetes están listos, pero el siguiente turno todavía encuentra la discrepancia en el registro.',tip:'Actualiza también la información que utilizará la persona que recibe la mercancía.'}
      ]}
  ]
};

module.exports = {cases:[manager,logistics]};
