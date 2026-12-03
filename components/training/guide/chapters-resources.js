export const resourceChapters = [
  {
    id: "avisos-sms",
    title: "Avisos por SMS",
    summary: "Qué mensaje recibe el cliente cuando su joya está lista o se acerca una fecha importante.",
    tag: "Seguimiento",
    photo: "/fotos/taller-joyero.webp",
    topics: [
      {
        id: "sms-trabajo",
        title: "Tu trabajo está listo para recoger",
        pages: "94–95",
        lead: "El SMS de trabajos (TR) avisa al cliente de que ya puede retirar su joya.",
        steps: [
          "El mensaje identifica el trabajo por su código.",
          "Indica en qué joyería está disponible para recogerlo."
        ],
        tip: "El propio SMS incluye cómo avisar si llegó a otra persona o si el cliente quiere dejar de recibir mensajes.",
        keywords: "trabajo taller TR recogida listo retirar mensajes SMS"
      },
      {
        id: "sms-reserva",
        title: "La reserva vence mañana",
        pages: "95",
        lead: "El aviso de reserva (RS) llega un día antes del vencimiento.",
        steps: [
          "El cliente recibe la referencia de su reserva y el recordatorio de que vence al día siguiente.",
          "El mensaje le invita a pasar por su joyería Te Quiero."
        ],
        keywords: "RS reserva recordatorio víspera mañana caducidad vencimiento"
      },
      {
        id: "sms-recuperable",
        title: "Ha vencido una venta recuperable",
        pages: "95",
        lead: "Los avisos de venta recuperable (VR) se cuentan desde el vencimiento.",
        steps: [
          "A los 7 días, el SMS recuerda la fecha en que venció la operación e invita a pasar por la tienda para renovar.",
          "A los 20 días, el SMS avisa de que la renovación sigue pendiente y pide al cliente que acuda cuanto antes.",
          "La guía incluye mensajes específicos cuando hay varias ventas recuperables vencidas."
        ],
        keywords: "VR venta recuperable ventas recuperables renovación recordatorio siete veinte días",
        case: {
          question: "Un cliente recibe un SMS siete días después de que venciera su venta recuperable. ¿Qué le está recordando?",
          options: [
            "La fecha en que venció y la posibilidad de pasar por la tienda para renovar.",
            "Que su trabajo de taller ya está disponible para recoger."
          ],
          correct: 0,
          why: "El aviso de los siete días corresponde a la venta recuperable. La recogida de una pieza de taller tiene su propio mensaje."
        }
      }
    ]
  },
  {
    id: "metales-inversion",
    title: "Oro y plata de inversión",
    summary: "Cómo atender una consulta sobre lingotes o monedas y cómo tramitar el pedido de tu tienda.",
    tag: "Pedidos",
    photo: "/fotos/joya-oro.webp",
    topics: [
      {
        id: "inversion-consulta",
        title: "Cuándo pedir los datos al cliente",
        pages: "96–97",
        lead: "Para solicitar el teléfono o los datos de tarjeta, la guía exige que se cumplan las tres condiciones a la vez.",
        steps: [
          "El cliente está interesado en más de 50 gramos de oro o en 1 kilo de plata.",
          "Ya conoce el precio aproximado y comprende el importe de la operación.",
          "Quiere realizar una venta directa. Para estas cantidades, la guía descarta la reserva."
        ],
        tip: "Si falta alguna de las tres condiciones, continúa atendiendo la consulta sin pedir esos datos.",
        keywords: "inversión lingote moneda cantidades gramos kilos teléfono tarjeta precio aproximado venta directa reserva",
        case: {
          question: "Una clienta quiere comprar directamente 60 gramos de oro. Todavía no conoce el precio aproximado. ¿Qué haces primero?",
          options: [
            "Pedirle el teléfono para iniciar el trámite.",
            "Indicarle el precio aproximado y comprobar que conoce el importe."
          ],
          correct: 1,
          why: "La cantidad es solo una de las condiciones. Antes de pedir los datos, la clienta debe conocer el precio aproximado y querer hacer la compra directa."
        }
      },
      {
        id: "inversion-pedido-tienda",
        title: "Dónde registrar un pedido de inversión",
        pages: "98",
        lead: "Los pedidos de inversión tienen un circuito propio y una lista de espera por tienda.",
        steps: [
          "Separa el pedido de lingotes o monedas del pedido habitual de joyería.",
          "Envía el pedido exclusivamente al correo de inversión que figura en la página 98 de la guía.",
          "Abre Drive → Tienda maestra → Pedido → Pedido lingotes. Completa la lista que corresponde a tu tienda."
        ],
        tip: "Las listas de cada tienda sirven para revisar las solicitudes y repartir las existencias de lingotes entre los centros.",
        keywords: "stock lingotes lista espera pedidos correo drive tienda maestra distribución inversión"
      }
    ]
  },
  {
    id: "otras-guias",
    title: "Otras guías",
    summary: "Cinco documentos complementarios que la guía general recomienda tener a mano.",
    tag: "Consulta",
    photo: "/fotos/mesa-taller.webp",
    topics: [
      {
        id: "guias-complementarias",
        title: "Qué documento consultar después",
        pages: "99",
        lead: "El manual remite a estas cinco referencias internas para ampliar la consulta.",
        steps: [
          "Para cuestiones del equipo, busca la guía de Recursos Humanos (Departamento de Personas).",
          "Para la presentación en tienda, consulta la Guía de Exposición. Para el trabajo de embajadores, busca el Briefing de Embajadores.",
          "Para las otras dos áreas, las referencias son Comunicación y Departamento de Producto."
        ],
        tip: "Estas guías se actualizan. Consulta la versión vigente del documento que necesites.",
        keywords: "RRHH recursos humanos personas exposición briefing embajadores comunicación departamento producto documentos actualización",
        case: {
          question: "Vas a preparar la presentación de las piezas en tienda. ¿Qué documento complementario buscarías?",
          options: ["Guía de Exposición.", "Briefing de Embajadores."],
          correct: 0,
          why: "La Guía de Exposición es la referencia específica sobre la presentación en tienda."
        }
      }
    ]
  }
];
