const {createJamServer}=require('./storage-server.cjs');
const port=Number(process.env.PORT||4173);
createJamServer({port}).server.listen(port,'127.0.0.1',()=>console.log(`JAM: http://127.0.0.1:${port}\nLaptop pairing setup: http://127.0.0.1:${port}/setup\nKeep this server open while other devices use laptop storage.`));
