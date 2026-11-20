import mongoose from 'mongoose';

let memoryServer;

// Resolve the connection string. When MONGO_URI is empty (or USE_MEMORY_DB=true)
// outside production, start a throwaway in-memory MongoDB so the app runs with
// zero setup. Data is lost when the server stops.
const resolveUri = async () => {
  const useMemory =
    process.env.USE_MEMORY_DB === 'true' ||
    (!process.env.MONGO_URI && process.env.NODE_ENV !== 'production');
  if (!useMemory) return process.env.MONGO_URI;

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create();
  console.log('Using in-memory MongoDB (data is not persisted)');
  return memoryServer.getUri('flowboard');
};

export const connectDB = async (uri) => {
  try {
    const conn = await mongoose.connect(uri || (await resolveUri()));
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

export const disconnectDB = async () => {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
};

export default connectDB;
