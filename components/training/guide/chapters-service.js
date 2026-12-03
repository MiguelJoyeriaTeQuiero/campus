// Guía Te Quiero, capítulos 1–3. Las páginas corresponden al PDF de 100 páginas.
export const serviceChapters = [
  {
    id: "atencion",
    title: "Atención al cliente",
    summary: "Desde el primer saludo hasta la despedida, cada gesto cuenta. Aprende a dar espacio y a estar ahí cuando te necesiten.",
    tag: "En el mostrador",
    photo: "/fotos/vitrina.webp",
    topics: [
      {
        id: "acogida",
        title: "Recibir a quien entra",
        pages: "4–5",
        lead: "Haz que la persona sepa que la has visto, incluso cuando estés atendiendo a otra.",
        steps: [
          "Mira hacia la entrada, sonríe y saluda. Si estás con alguien, puedes decir «¡Buenos días! En cuanto pueda, te atiendo».",
          "Si la tarea que haces puede esperar, déjala para después. Si estás comiendo, aparta la comida y utiliza el espacio habilitado cuando sea posible.",
          "Al mostrar piezas de alto valor, prioriza la seguridad. Si tienes dudas, puedes posponer la presentación y consultar con tu responsable."
        ],
        keywords: "bienvenida saludo entrada tienda espera bienvenida al cliente",
        case: {
          question: "Estás enseñando un anillo y entra otra persona. ¿Qué gesto harías primero?",
          options: ["Termino la explicación antes de mirar a la entrada.", "La saludo con una sonrisa y sigo atendiendo a quien ya está conmigo."],
          correct: 1,
          why: "Un saludo breve da la bienvenida a quien llega y respeta el turno de la persona que ya estás atendiendo."
        }
      },
      {
        id: "atender",
        title: "Acompañar sin agobiar",
        pages: "6",
        lead: "Si alguien dice que solo está mirando, dale espacio y deja claro cómo puede pedirte ayuda.",
        steps: [
          "Ofrece ayuda con un tono natural. Ajusta la conversación a la persona y escucha qué busca.",
          "Puedes decir «Si te apetece ver una pieza de cerca, aquí estoy». Sigue pendiente por si vuelve a buscarte con la mirada.",
          "Presenta una joya cada vez. Explica los servicios que encajan con su consulta y aplica la identificación prevista cuando la venta supera los 400 €."
        ],
        keywords: "solo estoy mirando atención cliente precio mostrar piezas DNI"
      },
      {
        id: "despedida",
        title: "Dejar la puerta abierta",
        pages: "7",
        lead: "Una visita también merece una buena despedida cuando la persona decide seguir mirando otro día.",
        steps: [
          "Despídete de cada persona con calidez y con tus propias palabras.",
          "Un «Gracias por venir» o «Vuelve cuando quieras» cierra la conversación y facilita el regreso."
        ],
        keywords: "despedir agradecimiento sin compra"
      },
      {
        id: "guardia",
        title: "Saber a quién pedir ayuda",
        pages: "8",
        lead: "Si ocurre una incidencia con un cliente, en tienda o durante tu jornada, avisa cuanto antes.",
        steps: [
          "Consulta en el calendario corporativo de Google quién lleva la guardia esa semana. Hazlo antes de que surja un imprevisto.",
          "Si la incidencia ocurre después de las 17:00, contacta con el mánager de zona de guardia.",
          "Si una urgencia te impide acudir, comunícalo cuanto antes para que se pueda coordinar la sustitución."
        ],
        keywords: "manager de guardia mánager jefe zona baja urgencia sustitución calendario"
      }
    ]
  },
  {
    id: "ventas",
    title: "Política de ventas",
    summary: "Busca la pieza adecuada, prepara su entrega y encuentra los pasos para cambios, devoluciones y apartados.",
    tag: "Venta y posventa",
    photo: "/fotos/joya-oro.webp",
    topics: [
      {
        id: "asesorar",
        title: "Encontrar la pieza que busca",
        pages: "9–11",
        lead: "Las preguntas dan pistas. ¿Para quién es la joya? ¿Qué recuerda de la pieza que tiene en mente?",
        steps: [
          "Si el nombre de la pieza te resulta desconocido, busca una imagen para comprobar con la persona a qué se refiere.",
          "Si tu tienda no tiene ese modelo, consulta el programa y pregunta en otras tiendas. Ofrece abrir una ficha para avisarle si aparece.",
          "Si busca algo personalizado, consulta con el taller la posibilidad de fabricarlo antes de confirmarlo."
        ],
        keywords: "consulta stock buscar mercancía fabricante personalizar encargo taller",
        case: {
          question: "Una clienta busca un colgante que no ves en la tienda. ¿Qué le propones?",
          options: ["Le pregunto cómo es, consulto otras tiendas y le ofrezco avisarla.", "Le pido que vuelva otro día por si ha entrado mercancía."],
          correct: 0,
          why: "Con una descripción concreta y una forma de contactar, puedes continuar la búsqueda después de su visita."
        }
      },
      {
        id: "cerrar-venta",
        title: "Cobrar y entregar la joya",
        pages: "10–11",
        lead: "Cuando ya ha elegido, acompaña la venta hasta que tenga la pieza y su papeleta.",
        steps: [
          "Con la joya seleccionada, abre Venta en el ERP y completa la ficha.",
          "Cobra por el método elegido y finaliza la venta. Si paga por datáfono, explica que una devolución por tarjeta requiere la misma tarjeta.",
          "Entrega la papeleta. Limpia la pieza con el método adecuado, prepara su presentación y despídete."
        ],
        keywords: "caja venta ticket papeleta packaging datáfono envolver"
      },
      {
        id: "importe-venta",
        title: "Comprobar el importe y el pago",
        pages: "12–13",
        lead: "Antes de finalizar, comprueba los datos que exige la guía para ese importe.",
        steps: [
          "Si la venta supera los 400 €, completa los datos del cliente en el segundo paso y adjunta en su ficha las dos caras del DNI y el documento de protección de datos.",
          "Para una venta de 1.000 € o más, la guía indica tarjeta o transferencia.",
          "Si elige transferencia, abre la plantilla «Ficha número de cuenta» de Tienda maestra → Documentos clientes. Rellena tú el concepto y la cantidad."
        ],
        keywords: "400 1000 1.000 tarjeta transferencia DNI identificación LOPD banco"
      },
      {
        id: "prerreserva",
        title: "Apartar una joya temporalmente",
        pages: "14",
        lead: "Una prerreserva guarda la pieza durante un plazo corto. Puede solicitarse también por teléfono.",
        steps: [
          "Cambia el estado del artículo a «PRE-RESERVADO». Anota el nombre y las fechas de inicio y fin en un sobre en buen estado y déjalo en la caja de prerreservas.",
          "Para clientes, el plazo máximo es de 48 horas. En una petición telefónica, facilita el código de la pieza.",
          "Para personal del grupo, el plazo descrito es de 7 días laborables. Al terminar el plazo, formaliza la compra o la reserva, o restaura el estado anterior y devuelve la pieza a exposición."
        ],
        keywords: "pre reserva pre-reservado apartado telefónico plazo 48 horas empleados siete días"
      },
      {
        id: "condiciones-cambio",
        title: "Revisar el plazo y la pieza",
        pages: "15–16",
        lead: "Empieza por comprobar la fecha, el estado de la joya, el ticket y las condiciones de la campaña.",
        steps: [
          "La guía recoge un plazo ordinario de 30 días para cambios o devoluciones comerciales, con ticket y pieza en buen estado.",
          "Comprueba las exclusiones descritas para inversión, oro de más de 18 quilates, piercings y productos que no sean de oro o plata, como embalajes y fornituras.",
          "En las campañas de Black Friday y Navidad descritas en esta edición se amplía el plazo a 90 días. Confirma la campaña aplicable a la fecha del ticket y las fechas anunciadas de cada promoción."
        ],
        keywords: "Black Friday Navidad descuentos promociones política 30 90 días ticket devolución comercial"
      },
      {
        id: "tramitar-devolucion",
        title: "Registrar el cambio o la devolución",
        pages: "15–18",
        lead: "Localiza la venta original y verifica cómo se pagó antes de tramitar el importe.",
        steps: [
          "Pregunta el motivo, revisa la pieza y localiza la ficha con la papeleta o la identificación. Para un cambio, registra la devolución del artículo anterior y la venta del elegido.",
          "En una devolución, completa la ficha, verifica el medio de pago y recoge la firma. Entrega la copia al cliente.",
          "Guarda la joya y la papeleta de venta en el sobre. Adjunta la copia firmada por fuera y deposita el conjunto en «DEV DE VENTAS».",
          "Desde 1.000 €, la guía indica tarjeta o transferencia. Para transferencia, comunica la solicitud a Dirección y Contabilidad por el canal interno, con la referencia, la identificación y los datos de abono verificados."
        ],
        tip: "Para una devolución por transferencia, la guía da una referencia de 24 a 72 horas. Explica que el justificante se envía al realizarla.",
        keywords: "devolución VE cambio nueva transferencia 1.000 1000 mismo método firma"
      },
      {
        id: "pieza-rota",
        title: "Atender una incidencia con la pieza",
        pages: "17",
        lead: "Escucha lo ocurrido y revisa el estado de la joya antes de plantear las opciones.",
        steps: [
          "Para una rotura comunicada dentro de los 30 días, revisa si hay señales evidentes de mal uso. La guía contempla el cambio o devolución y el ajuste de precio si se elige otra pieza.",
          "Si es de ocasión y se pide reparación, consulta al taller. Si el coste supera el 10 % del valor de la joya, el taller avisa al responsable para ofrecer el cambio o la devolución.",
          "Si es nueva, comunica la incidencia a Ventas y Compras. Si el cliente cuestiona el metal, la guía indica ofrecer cambio o devolución y ajustar la diferencia que corresponda."
        ],
        keywords: "garantía reparación rotura defecto metal incorrecto ocasión taller"
      }
    ]
  },
  {
    id: "reservas",
    title: "Política de reservas",
    summary: "Explica las opciones, registra los abonos y comprueba qué necesita el cliente para llevarse su joya.",
    tag: "Seguimiento de una pieza",
    photo: "/fotos/taller-joyero.webp",
    topics: [
      {
        id: "elegir-reserva",
        title: "Explicar las dos opciones",
        pages: "19–20",
        lead: "La primera pregunta es cuándo quiere llevarse la joya.",
        steps: [
          "Con una reserva, la pieza queda apartada mientras se hacen pagos sucesivos hasta completarla.",
          "Con Aplazame, si se aprueba la financiación, puede llevarse la joya y pagarla en las cuotas acordadas.",
          "La reserva también permite traer una pieza de otra tienda para verla en persona."
        ],
        keywords: "Aplazame financiación reserva otra tienda cuotas fecha entrega",
        case: {
          question: "Quiere llevarse hoy una joya y pagarla a plazos. ¿Qué opción le explicarías?",
          options: ["Una reserva, con entrega al hacer el primer abono.", "Aplazame, indicando que la financiación debe aprobarse."],
          correct: 1,
          why: "La financiación aprobada permite entregar la joya en el momento. Con la reserva, la entrega se hace al completar el pago."
        }
      },
      {
        id: "abrir-reserva",
        title: "Crear la reserva en el ERP",
        pages: "20",
        lead: "Identifica la pieza y a su titular, y deja preparado el PIN que se usará en la recogida.",
        steps: [
          "Pide el documento de identificación, abre Reserva, completa la ficha y crea el PIN con el cliente.",
          "Registra el cobro, finaliza la ficha y entrega la papeleta. Guarda la pieza en un sobre con el impreso pegado y deposítalo en la caja de sobres diarios.",
          "Para productos de inversión, la guía limita la reserva por cliente a una onza de oro y cinco de plata."
        ],
        keywords: "alta RS pin código identificación sobre reserva inversión onzas"
      },
      {
        id: "pago-reserva",
        title: "Elegir el medio de pago",
        pages: "20–21",
        lead: "Para decidir el medio de pago, mira el valor total de la reserva.",
        steps: [
          "Si el total es inferior a 1.000 €, la guía permite combinar dos métodos. Registra el primero en la reserva y cobra el resto al hacer el llevado.",
          "Si el total alcanza 1.000 €, aplica el circuito de tarjeta en todos los abonos, cualquiera que sea su cuantía. Si se solicita transferencia, utiliza la plantilla corporativa y completa el importe y el concepto.",
          "Para reservas anteriores a septiembre de 2021, la guía recoge una excepción histórica para los abonos en efectivo. El último abono se realiza con tarjeta."
        ],
        keywords: "reserva 1000 1.000 total tarjeta transferencia pago mixto septiembre 2021"
      },
      {
        id: "abonar-reserva",
        title: "Registrar un abono y su vencimiento",
        pages: "22",
        lead: "Comprueba cuánto se ha abonado en el trimestre y qué fecha aparece en la nueva papeleta.",
        steps: [
          "Pide la papeleta o la identificación, abre la reserva, cobra y registra el abono en el programa.",
          "Para piezas de 11 a 100 €, la guía fija un mínimo de 10 €. Por encima de 100 €, el mínimo es el 10 % del valor de la pieza y se puede completar durante el trimestre.",
          "Al completar el abono trimestral, los tres meses se cuentan desde la fecha del abono. Retira la papeleta anterior y entrega la nueva explicando la cantidad y el vencimiento."
        ],
        tip: "Para una pieza de 1.437,80 €, el 10 % son 143,78 €. Un abono inferior deja el mínimo sin completar.",
        keywords: "10 por ciento por trimestre caducidad renovación vencimiento mínimo abono parcial 3 meses"
      },
      {
        id: "retirar-reserva",
        title: "Entregar una reserva",
        pages: "23",
        lead: "Verifica quién recoge la joya antes de cerrar el llevado.",
        steps: [
          "Localiza la reserva con la papeleta o la identificación. Recupera el lote y deja que el cliente vea las piezas.",
          "Cobra el saldo y confirma el PIN para registrar el llevado. Si el titular desconoce su PIN, verifica su documentación y consulta con tu responsable antes de entregar. Si recoge otra persona, exige la papeleta y el PIN del titular.",
          "Sustituye la papeleta, limpia y presenta la joya. Deposita el sobre vacío en «Llevados de RS». El llevado genera una venta."
        ],
        keywords: "llevado recogida tercero titular pin resguardo RS venta"
      },
      {
        id: "cancelar-reserva",
        title: "Cancelar antes de la recogida",
        pages: "24",
        lead: "Consulta la fecha de creación y suma los abonos realizados antes de explicar la devolución.",
        steps: [
          "Pregunta el motivo de la cancelación. Si otra pieza encaja mejor, puedes ofrecer esa alternativa.",
          "Durante los primeros 30 días, la guía contempla la cancelación sin comisión. Pasado ese plazo, se devuelve el 90 % de lo abonado.",
          "Si la persona ya se llevó la joya, consulta el procedimiento de devolución de ventas."
        ],
        tip: "Con 300 € abonados, si corresponde la retención del 10 %, se retienen 30 € y se devuelven 270 €.",
        keywords: "anular devolución reserva comisión 90 por ciento importe abonado"
      }
    ]
  }
];
