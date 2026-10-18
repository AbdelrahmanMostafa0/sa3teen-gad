import mongoose from "mongoose";
import { baseEnv } from "./env";
import { logger } from "./logger";

const connect = async () => {
  const { MONGODB_URI, MONGODB_DB } = baseEnv();

  // 1 = connected, 2 = connecting: reuse the existing connection
  const connectionState = mongoose.connection.readyState;
  if (connectionState === 1 || connectionState === 2) return;

  try {
    await mongoose.connect(MONGODB_URI, {
      dbName: MONGODB_DB,
      bufferCommands: true,
    });
    logger.info("MongoDB connected");
  } catch (error) {
    logger.error({ err: error }, "MongoDB connection error");
    throw error;
  }
};

export default connect;
