import { MongoMemoryServer } from 'mongodb-memory-server-core'

// Use the same real mongod binary with a persistent folder for demos
// and a separate temporary folder for each integration test run.
export function localMongo(dbPath) {
  return MongoMemoryServer.create({
    binary: { version: '7.0.50' },
    instance: { dbPath, ip: '127.0.0.1', args: process.platform === 'win32' ? [] : ['--nounixsocket'] }
  })
}
