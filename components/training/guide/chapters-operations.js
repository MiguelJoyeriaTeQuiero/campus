export const operationsChapters = [
  {
    id: "compra-y-venta-recuperable",
    title: "Compra y venta recuperable",
    summary: "Desde la primera tasación hasta la entrega. Encuentra qué comprobar y cómo explicar las opciones con claridad.",
    tag: "CO y VR",
    photo: "/fotos/mesa-taller.webp",
    topics: [
      {
        id: "co-vr-protocolo",
        title: "Recibir las joyas y abrir la operación",
        pages: "25–27",
        lead: "Antes de abrir la ficha, tasa las piezas y explica la diferencia entre venderlas y poder recuperarlas.",
        steps: [
          "Manipula cada joya con cuidado y explica qué estás comprobando. Anota la tasación y pide el documento de identificación.",
          "Abre Compra (CO) o Venta Recuperable (VR) según lo que elija la persona. Revisa su ficha y registra las piezas. Para una VR se crea un PIN.",
          "Completa los escaneos de las joyas y de la documentación, cierra la ficha y etiqueta el sobre. Pide la firma de la papeleta y entrega una copia.",
          "Guarda las joyas y la papeleta firmada en su sobre. Cuenta el dinero ante la persona, billete a billete."
        ],
        tip: "La guía indica un bloqueo inicial de 21 días para el control policial del lote. Explícalo al hablar de cuándo se puede retirar.",
        keywords: "compra directa venta recuperable apertura lote prendas papeleta tasación"
      },
      {
        id: "co-vr-acompanar",
        title: "Ayudar a elegir entre vender y recuperar",
        pages: "28–29",
        lead: "Una joya rota puede seguir teniendo valor material y sentimental. Averigua qué quiere conservar la persona antes de darle las cifras.",
        steps: [
          "Pregunta qué le gustaría hacer con la pieza y si le importa poder recuperarla. Deja tiempo para que responda.",
          "Explica el peso neto y cuánto recibiría con cada opción. En la compra la entrega es definitiva. En la VR podrá recuperar la joya dentro de las condiciones pactadas.",
          "En la VR, indica por separado el importe que recibe hoy, el que tendría que devolver y las fechas de su papeleta. Deja que elija."
        ],
        case: {
          question: "Una clienta trae una pulsera rota que perteneció a su abuela. ¿Cómo empezarías?",
          options: ["Le doy directamente la oferta de compra más alta.", "Le pregunto si quiere conservar la opción de recuperarla y le explico ambas cifras."],
          correct: 1,
          why: "Conocer el vínculo con la pieza te ayuda a explicar las alternativas. Ella decide con los importes y plazos delante."
        },
        keywords: "asesorar sentimental joya rota diferencia CO VR"
      },
      {
        id: "co-vr-documentacion",
        title: "Comprobar el documento de identidad",
        pages: "30",
        lead: "Comprueba el estado y la vigencia del documento antes de formalizar la operación.",
        steps: [
          "La guía recoge DNI, pasaporte y documentación de identidad de extranjero en buen estado.",
          "Si el documento ha caducado, la guía exige el justificante de la cita de renovación.",
          "Para documentación extranjera, revisa en la página de referencia la combinación de fotografía, dirección española y documento de identidad o provisional antes de continuar."
        ],
        keywords: "DNI NIE TIE pasaporte caducado cita renovación justificante"
      },
      {
        id: "co-vr-calcular",
        title: "Explicar la tasación con un ejemplo",
        pages: "29–31",
        lead: "Empieza con el peso que cuenta. En el ejemplo de la guía, 7,75 g de peso bruto menos 0,65 g de piedras dejan 7,10 g de oro.",
        steps: [
          "Aplica al peso neto la cotización del día y la pureza que has comprobado.",
          "El ejemplo ofrece 234 € en compra directa o 205,90 € en venta recuperable.",
          "En esa VR, la persona tiene hasta tres meses para recuperar la joya. Devuelve 205,90 € más 41,18 € de custodia (el 20 %). El total es 247,08 €."
        ],
        tip: "Son cifras de un ejercicio. En una operación usa los importes y fechas de su ficha.",
        keywords: "fórmula custodia peso neto descuento piedra maquinaria gramos"
      },
      {
        id: "co-vr-negociacion",
        title: "Preparar una oferta y revisarla",
        pages: "32",
        lead: "Una primera pregunta sencilla ayuda a entender qué cantidad esperaba la persona.",
        steps: [
          "Si solo pregunta por el precio del día, ofrece una referencia e invítala a traer la pieza para tasarla.",
          "Comprueba metal, peso neto y piedras antes de la oferta. La guía propone dejar un margen inicial de 0,50 a 1 € por gramo.",
          "Para revisar la oferta, vuelve a examinar o pesar las piezas. La guía contempla posibles mejoras de 0,50 €/g a partir de 15 g y de 1 €/g a partir de 30 g."
        ],
        tip: "Contrasta el margen disponible con la cotización y las condiciones internas del día.",
        keywords: "negociar precio por gramo contraoferta mejora"
      },
      {
        id: "co-vr-quilates",
        title: "Valorar quilatajes poco habituales",
        pages: "33",
        lead: "La oferta debe corresponder al quilataje que la tienda pueda verificar.",
        steps: [
          "Por debajo de 9 quilates, comprueba que la pieza lleva un sello de pureza visible y verificable. Sin esa referencia la guía descarta la operación.",
          "Por encima de 18 quilates, sigue las comprobaciones de metal y usa el densímetro. Si tu tienda carece de él, deriva a una tienda que lo tenga.",
          "Si aun así no puedes confirmar el quilataje superior, valora solo la pureza que has podido verificar."
        ],
        keywords: "9k 18k 21k densímetro sello contraste ley"
      },
      {
        id: "co-vr-diamantes",
        title: "Tasar un diamante de talla brillante",
        pages: "34–35",
        lead: "La medida por sí sola no determina la valoración. Comprueba qué piedra es, en qué estado está y qué talla presenta.",
        steps: [
          "Espera la lectura completa del tester. En el equipo descrito en la guía, una moissanita puede dar inicialmente señal de diamante y pasar después a azul.",
          "Examina con la lupa y buena luz si hay grietas, fracturas o daños. Una piedra dañada queda fuera de la valoración como diamante. Si está suelta, consulta al tasador antes de valorarla.",
          "Mide el diámetro con la galga. Para tallas distintas de la brillante redonda, descuenta el 20 % de la tasación indicada en la tabla.",
          "Cuenta al cliente lo que observas y, cuando sea posible, explica el importe total de la joya."
        ],
        keywords: "tester brillantes lupa moissanita tasador galga galgas diamante suelto"
      },
      {
        id: "co-vr-afre",
        title: "Elegir el medio de pago tras un abono AFRE",
        pages: "36",
        lead: "El saldo que queda por pagar puede ser menor que el importe inicial del llevado.",
        steps: [
          "Abre la papeleta y revisa el importe original, los abonos y el saldo.",
          "En el supuesto de la guía, un llevado inicial de 1.200 € queda en 500 € después de los AFRE. La renovación y el llevado de esa operación se tramitan con tarjeta."
        ],
        keywords: "AFRE renovación llevado tarjeta saldo abono"
      },
      {
        id: "co-vr-renovacion",
        title: "Renovar una venta recuperable",
        pages: "37–38",
        lead: "La renovación termina cuando la persona recibe su nueva papeleta y sabe cuándo vence.",
        steps: [
          "Pide la papeleta o el documento de identidad y localiza la ficha. Comprueba la fecha y si el lote sigue activo.",
          "Cobra por el medio que corresponda, registra la renovación y archiva la papeleta anterior. En la tercera renovación, recuerda la posibilidad del abono AFRE.",
          "Entrega la nueva papeleta y señala la fecha. Si el cliente llega fuera de plazo, comprueba el historial y el estado real del lote antes de confirmar si se puede renovar."
        ],
        keywords: "renovación renovar vencimiento gracia tres meses papeleta"
      },
      {
        id: "co-vr-llevado",
        title: "Entregar las joyas de una venta recuperable",
        pages: "26, 39-40",
        lead: "Revisa quién recoge, localiza la VR y comprueba el importe de su llevado.",
        steps: [
          "Pide la papeleta o identificación y comprueba la titularidad. Para que recoja otra persona se necesitan la papeleta y el PIN creado por el titular.",
          "Comprueba los recargos en la ficha. La página 26 menciona 14 días de gracia y la 40 sitúa el recargo a partir del quinto día. Confirma la condición del contrato con tu responsable antes de cobrar.",
          "Cobra por el medio que corresponda y registra el llevado. Archiva la papeleta anterior y entrega la de llevado con la joya."
        ],
        tip: "La página 40 distingue al titular, que puede retirar su propia VR sin el PIN, de quien la recoge en su nombre.",
        keywords: "retirar recuperar por otra persona representado titular pin recargo retraso"
      },
      {
        id: "co-vr-vencida",
        title: "Consultar una VR vencida",
        pages: "41",
        lead: "Antes de responder, averigua si el lote está disponible y qué ha sucedido con las prendas.",
        steps: [
          "Revisa si las joyas se retiraron de la tienda y si hay constancia de su envío a fundición por desperfectos.",
          "La guía contempla consultas excepcionales cuando el lote salió hace menos de un mes o la joya tiene un valor sentimental extraordinario justificado.",
          "Traslada el caso al mánager de zona. Espera la respuesta y comunica con claridad el resultado real a la persona."
        ],
        keywords: "joyas vencidas recuperación excepcional fundición"
      }
    ]
  },
  {
    id: "trabajos",
    title: "Trabajos de tienda y taller",
    summary: "Recibe una pieza, sigue su reparación y entrégala con la documentación que le corresponde.",
    tag: "Taller",
    photo: "/fotos/taller-joyero.webp",
    topics: [
      {
        id: "tr-recepcion",
        title: "Recibir una joya para el taller",
        pages: "42–44",
        lead: "Escucha lo que quiere la persona y observa qué necesita realmente la pieza. El orfebre confirma la solución técnica.",
        steps: [
          "Examina la joya delante del cliente. Anota su petición y el estado que observas. En un trabajo personalizado, registra el encargo.",
          "Pide identificación, abre la ficha de Trabajo y crea el PIN de taller. Describe el encargo y escanea la pieza y la documentación que corresponda.",
          "Registra el cobro total o parcial. Etiqueta un sobre en buen estado, guarda la joya, deposita el sobre en correo y entrega la papeleta.",
          "Revisa la pestaña «Taller» del correo de tienda. Taller aclara los aspectos técnicos y gestiona con el cliente el presupuesto y su aceptación. El PDR se solicita por vía digital."
        ],
        case: {
          question: "Una clienta pide una soldadura y te pregunta si quedará invisible. Al mirar la pieza tienes dudas. ¿Qué le dices?",
          options: ["Que registrarás lo que desea y que el orfebre confirmará qué reparación admite la pieza.", "Que puedes garantizar el acabado porque ya has visto una reparación parecida."],
          correct: 0,
          why: "La tienda documenta lo que pide la clienta y el estado de la joya. El taller tiene la pieza y el criterio técnico para confirmar el trabajo."
        },
        keywords: "TR PRE PDR presupuesto orfebre soldadura reparación descripción grabaciones"
      },
      {
        id: "tr-trabajos-tienda",
        title: "Reconocer los trabajos de tienda",
        pages: "45",
        lead: "Consulta qué intervenciones recoge la guía para la tienda antes de decidir dónde tramitar el trabajo.",
        steps: [
          "Trancas y cierres. Se incluyen cambios de trancas y sustituciones de reasas o mosquetones sin soldadura.",
          "Alianzas. La guía incluye el grabado mecánico y el agrandado de alianzas.",
          "Limpieza. Contempla limpieza manual y mecánica. Consulta el capítulo de limpieza para elegir un método adecuado a la pieza."
        ],
        keywords: "cambiar tranca reasa mosquetón grabado alianza agrandar pulidora ultrasonidos"
      },
      {
        id: "tr-llevado",
        title: "Entregar un trabajo terminado",
        pages: "46",
        lead: "Comprueba quién viene a recoger y deja que vea la joya antes de cerrar el llevado.",
        steps: [
          "Localiza la ficha y el lote con la identificación o papeleta. Para el trabajo de taller comprueba el PIN, también cuando recoge el titular.",
          "Si viene otra persona, exige la papeleta original y el PIN creado por el titular. Si le falta alguno, conserva la joya en tienda.",
          "Enseña la pieza, cobra lo pendiente, registra el llevado y archiva la papeleta recibida. Entrega la joya protegida y su justificante de recogida."
        ],
        keywords: "TR llevado recogida autorizado tercero titular pin entrega"
      }
    ]
  },
  {
    id: "ecommerce",
    title: "Pedidos online",
    summary: "Prepara, entrega o cambia un pedido de recogida en tienda. Sigue el mismo pedido en Shopify y en el ERP.",
    tag: "Ecommerce",
    photo: "/fotos/joya-oro.webp",
    topics: [
      {
        id: "ec-funcion",
        title: "Reconocer un pedido de recogida",
        pages: "47–48",
        lead: "Este circuito corresponde a las tiendas que participan en la venta online.",
        steps: [
          "Localiza el pedido de Shopify para recogida en tu tienda. Registra la venta en el programa interno.",
          "Prepara la caja e incluye el ticket de venta que servirá de garantía.",
          "En la recogida, recaba la firma y actualiza Shopify. Si hay un cambio o devolución, registra la operación en ambos sistemas."
        ],
        keywords: "ecommerce e-commerce online recogida retiro Shopify pedido"
      },
      {
        id: "ec-caja",
        title: "Preparar la caja",
        pages: "49–50",
        lead: "La joya debe llegar inmóvil y la caja debe conservar su presentación.",
        steps: [
          "Monta bien la caja y coloca el relleno. Si aplicas el perfume indicado, deja que el cartón se seque del todo antes de introducir las joyas.",
          "Haz un hueco en el relleno para sujetar las piezas. Añade el detalle de la guía, un chupete y dos pegatinas.",
          "Coloca el papel de cebolla con «Te Quiero» hacia arriba, introduce la bolsa y termina con la funda.",
          "Usa una nota adhesiva con la referencia para reconocer el pedido. La caja debe quedar sin marcas."
        ],
        keywords: "embalaje packaging caja envío perfume pegatinas regalo"
      },
      {
        id: "ec-shopify-preparacion",
        title: "Preparar el pedido en Shopify",
        pages: "51–52",
        lead: "Busca el estado «No preparado» y comprueba que la entrega indica «Retiro en tienda».",
        steps: [
          "Selecciona la mercancía asignada a Ecommerce. El stock de venta de la tienda física se gestiona por separado.",
          "Comprueba que el Backoffice está en «Ecommerce». Registra la VE y saca dos copias del ticket. Una va en la caja y la otra se firmará en la recogida.",
          "Cuando el paquete esté terminado, marca «Listo para retirar». Ese cambio avisa automáticamente al cliente."
        ],
        case: {
          question: "El pedido figura como «No preparado». La joya de la tienda física es idéntica a la vendida online. ¿De qué stock la coges?",
          options: ["Del expositor de la tienda, para preparar el paquete antes.", "De la mercancía de Ecommerce, tras comprobar que es un retiro en tienda."],
          correct: 1,
          why: "Aunque las piezas se parezcan, el pedido corresponde a la mercancía de Ecommerce. La venta debe cuadrar con el stock de ese canal."
        },
        keywords: "stock ecommerce retiro listo para retirar pedido pendiente notificación"
      },
      {
        id: "ec-shopify-recogida",
        title: "Entregar el pedido al cliente",
        pages: "53",
        lead: "El correo de confirmación permite comprobar que la persona viene a recoger ese pedido.",
        steps: [
          "Pide que te enseñe el correo y contrasta la referencia con el paquete preparado.",
          "Recoge su firma física en la copia de tienda del ticket de venta. Archívala en el sobre «Recogidas Ecommerce».",
          "Marca «Retirado» en Shopify después de la verificación y del archivo del ticket."
        ],
        keywords: "retirado firma ticket correo electrónico confirmación recogida"
      },
      {
        id: "ec-erp-venta",
        title: "Registrar la venta online en el ERP",
        pages: "54–55",
        lead: "Trabaja en la sesión de Ecommerce para que los movimientos de ambos canales queden separados.",
        steps: [
          "Abre el ERP de Ecommerce en otro navegador o en una ventana privada. Comprueba en qué tienda estás.",
          "Registra solo los movimientos. Esta operativa prescinde de la apertura y el cierre de caja.",
          "Indica tarjeta como forma de pago. La guía usa «1234» como valor fijo del canal online en el campo de dígitos. Deja vacío el ID de transacción del TPV.",
          "Imprime los dos tickets. Guarda una copia para la firma del cliente y coloca la otra en el paquete."
        ],
        keywords: "ERP backoffice VE venta tarjeta dígitos ID transacción TPV dos copias"
      },
      {
        id: "ec-shopify-devolucion",
        title: "Devolver un artículo en Shopify",
        pages: "56–59",
        lead: "El reembolso de un pedido online se gestiona desde su venta en Shopify.",
        steps: [
          "Abre la VE correspondiente y pulsa «Devolución». Selecciona la cantidad exacta y, en la devolución presencial, «No se requiere envío».",
          "Crea la devolución. Antes de confirmar el reembolso, revisa artículo, cantidad, motivo, importe y método. Comprueba los datos también en la pantalla final.",
          "Pulsa «Procesar y reembolsar» y verifica el estado «Devolución cerrada». El reembolso puede aparecer pendiente mientras llega a la cuenta.",
          "Explica al cliente que Shopify tramita el importe y puede tardar unos días. En tienda no se entrega efectivo por esa devolución."
        ],
        keywords: "reembolso devolución Shopify efectivo devolución cerrada procesar"
      },
      {
        id: "ec-shopify-cambio",
        title: "Hacer un cambio de artículo en Shopify",
        pages: "60–62",
        lead: "La devolución y el artículo nuevo se registran en el mismo pedido para calcular la diferencia.",
        steps: [
          "Abre «Crear devolución», elige los productos que devuelve y sus cantidades. Mantén abierta la operación.",
          "Usa «Agregar artículo» para introducir lo que se lleva. Revisa si corresponde cobrar una diferencia, reembolsarla o cerrar a cero.",
          "Procesa la devolución, guarda el pedido y, si había diferencia, completa el pago antes de liberar la retención.",
          "Marca el pedido «Preparado». Si el cambio se hace delante del cliente, finalízalo con el envío de notificación desactivado."
        ],
        keywords: "cambio talla Shopify agregar artículo diferencia retención preparado"
      },
      {
        id: "ec-erp-cambios",
        title: "Reflejar el cambio o devolución en el ERP",
        pages: "63",
        lead: "Una vez gestionado el movimiento en Shopify, queda registrarlo en el ERP.",
        steps: [
          "Abre la tienda Ecommerce y sigue el registro de venta que indica la guía para reflejar el cambio o la devolución.",
          "Introduce «1234» en el campo de tarjeta, el valor fijo que la guía asigna a estas operaciones online.",
          "Omite el paso del datáfono. El movimiento de dinero ya se ha gestionado a través de Shopify."
        ],
        keywords: "ERP cambio devolución ecommerce datáfono canal online"
      }
    ]
  }
];
