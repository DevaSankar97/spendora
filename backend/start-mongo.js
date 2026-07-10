const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  const mongoServer = await MongoMemoryServer.create({
    instance: { port: 27117, dbName: 'expense-tracker' },
  });
  const uri = mongoServer.getUri();
  console.log('MONGO_URI=' + uri);
  console.log('READY');

  process.on('SIGTERM', async () => {
    await mongoServer.stop();
    process.exit(0);
  });

  setInterval(() => {}, 1000 * 60 * 60);
})().catch((err) => {
  console.error('Failed to start mongo memory server', err);
  process.exit(1);
});
