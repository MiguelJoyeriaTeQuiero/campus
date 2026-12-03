'use strict';

// Keep references to the original manual in the authenticated catalog.
const plateDetails=[
  ['basicos-reasas-mosquetones','Reasa, reasa marinera con casquillos y mosquetón de pera','Reasas y mosquetón de pera · págs. 81–82'],
  ['basicos-catalan-y-omega','Cierre catalán, catalán para criolla y cierre omega','Cierres catalanes y omega · págs. 86–87'],
  ['basicos-presion-y-gancho','Dormilona de presión, pendiente de presión y dormilona de rosca','Pendientes de presión y de rosca · pág. 88'],
  ['basicos-anillas-y-seguridad','Anilla sencilla, anilla doble y terminal','Anillas y terminal · pág. 90']
];

const plates=Object.fromEntries(plateDetails.map(([id,alt,caption])=>[
  id,{id,alt,caption,width:720,height:288,src:'/campus/guia/laminas/'+id}
]));
module.exports={plates};
