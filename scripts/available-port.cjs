'use strict';
const net = require('node:net');
function probe(port) {
  const server=net.createServer();
  server.once('error',err=>{
    if(err.code==='EADDRINUSE' && port<3050) return probe(port+1);
    process.exitCode=1;
  });
  server.listen(port,'0.0.0.0',()=>server.close(()=>console.log(port)));
}
probe(3000);

