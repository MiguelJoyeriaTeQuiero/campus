'use strict';

// Keep this version with the completed rooms that use it. New editions can add
// another case without changing what the original participants saw.
const inventory = {
  id:'recuento-1',
  title:'Una pieza de diferencia',
  introduction:'Durante el recuento de apertura aparece una diferencia. Tres personas se relevan para reconstruir el recorrido de la pieza.',
  roles:[
    {id:'tienda',label:'Tienda',skill:'Comunicar una incidencia',task:'Prepara el aviso inicial.'},
    {id:'logistica',label:'Logística',skill:'Contrastar movimientos',task:'Contrasta el aviso con los movimientos.'},
    {id:'zona',label:'Zona',skill:'Coordinar el seguimiento',task:'Decide cómo continúa el caso.'}
  ]
};

function stepBrief(index,events) {
  if (index===0) return {
    received:'Al abrir, el ERP muestra 6 unidades de la referencia TQ-4821. Has contado 5. El último movimiento registrado es de ayer.',
    prompt:'¿Qué le envías a Logística?',
    options:[
      {id:'contrastar',label:'Repetir el recuento y enviar referencia, cantidades y último movimiento.',
        message:'Segundo recuento realizado. TQ-4821 tiene 5 unidades físicas y 6 en el ERP. Revisad el movimiento de ayer.',
        effect:'Logística recibe una diferencia comprobada y una pista concreta para buscar el envío.'},
      {id:'avisar',label:'Avisar de que falta una unidad y pedir que revisen el envío de ayer.',
        message:'Falta una unidad en el recuento de apertura. ¿Podéis revisar el envío de ayer?',
        effect:'El aviso llega enseguida. Falta la referencia para distinguir este envío de los demás.'},
      {id:'recontar',label:'Pedir un segundo recuento antes de comunicar las cantidades.',
        message:'Estamos repitiendo el recuento. Hemos visto una diferencia y enviaremos la referencia cuando la confirmemos.',
        effect:'Se evita dar por buena una primera lectura. Logística recibe el aviso y queda a la espera de los datos.'}
    ]
  };
  const first=events[0].choiceId;
  if (index===1) return {
    received:first==='contrastar'
      ? 'El parte del envío E-208 incluye una unidad de TQ-4821. El envío salió ayer y todavía no figura la recepción de destino.'
      : 'En el registro de ayer hay dos envíos de esa tienda. Uno está pendiente de recepción. Necesitas la referencia para relacionarlo con la diferencia.',
    prompt:'¿Qué información pasas a Zona?',
    options:[
      {id:'cruzar',label:'Cruzar referencia y albarán con la tienda y pedir confirmación al destino.',
        message:'La referencia TQ-4821 coincide con una unidad del envío E-208. Hemos pedido al destino que confirme la recepción.',
        effect:first==='contrastar'?'La referencia del primer aviso permite seguir el envío sin devolver la consulta a tienda.':'Ha hecho falta volver a contactar con tienda para obtener la referencia y poder seguir el envío.'},
      {id:'consultar',label:'Mandar el número del envío pendiente y pedir a Zona que lo siga.',
        message:'El envío E-208 sigue pendiente de recepción. Revisad si explica la diferencia antes de cerrar el caso.',
        effect:'Zona tiene un número de envío, pero aún debe comprobar que contiene la referencia afectada.'},
      {id:'esperar',label:'Mantener el aviso abierto y esperar a la siguiente actualización del registro.',
        message:'El registro todavía no explica la diferencia. Hemos dejado el aviso abierto para revisar los próximos movimientos.',
        effect:'La incidencia sigue visible. La siguiente persona necesita concretar quién investigará y cuándo se retomará.'}
    ]
  };
  const traced=events[1].choiceId==='cruzar';
  return {
    received:traced
      ? 'Destino confirma que tiene la unidad de TQ-4821 en el paquete E-208. Falta registrar la recepción y comprobar los saldos finales.'
      : 'El centro de destino acaba de contestar que ha recibido un paquete. Su respuesta no indica la referencia ni el albarán.',
    prompt:'¿Cómo dejas el seguimiento para el siguiente turno?',
    options:[
      {id:'verificar',label:'Asignar la verificación a una persona y acordar cuándo comunicar el resultado a tienda.',
        message:traced?'Destino verificará el registro de E-208 y comunicará a tienda el saldo final al terminar el turno.':'Destino comprobará referencia y albarán, y confirmará el resultado a tienda al terminar el turno.',
        effect:traced?'Los tres puestos comparten el mismo recorrido y saben qué falta comprobar para cerrar la incidencia.':'La verificación queda asignada. La siguiente persona debe reconstruir el vínculo entre el paquete y la referencia.'},
      {id:'cerrar',label:'Dar el caso por resuelto al recibir la respuesta del destino.',
        message:'Se da el aviso por cerrado con la respuesta recibida del centro de destino.',
        effect:traced?'La unidad está localizada. El cierre deja sin verificar que ambos saldos queden conciliados.':'El caso se cierra sin confirmar si el paquete contenía la pieza que originó el aviso.'},
      {id:'pendiente',label:'Dejar el aviso abierto hasta el próximo turno.',
        message:'El aviso sigue abierto para que el siguiente turno revise la diferencia.',
        effect:'El caso sigue visible, aunque el siguiente turno tendrá que decidir a quién corresponde la comprobación.'}
    ]
  };
}

module.exports={inventory,stepBrief};
