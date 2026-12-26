const { Server } = require("socket.io");

const { socketAuth } = require("../middleware/socketAuth");
const logger = require("../utils/logger");
const registerGroupChatHandlers = require("./groupChatHandlers");

const createSocketServer = (frontendOrigins) => {
  return new Server({
    cors: {
      origin: frontendOrigins,
      methods: ["GET", "POST"],
      credentials: true,
    },
    allowRequest: (req, callback) => {
      const origin = req.headers.origin;
      callback(null, !origin || frontendOrigins.includes(origin));
    },
    transports: ["websocket", "polling"],
  });
};

const registerSocketHandlers = ({ io, services, authorizedParties }) => {
  const socketService = services.socket;

  io.use(socketAuth(authorizedParties));

  io.on("connection", async (socket) => {
    const userId = socket.userId;
    const user = socket.user;

    try {
      await socketService.registerUserConnection(userId, socket.id, user);

      const userGroups = user.groupChatMembers || [];
      for (const membership of userGroups) {
        socketService.joinGroupRoom(socket, membership.groupChatId);
      }

      const groupIds = userGroups.map((membership) => membership.groupChatId);
      await socketService.broadcastUserStatusToGroups(userId, groupIds, "online");

      registerGroupChatHandlers({ io, socket, services });
    } catch (error) {
      logger.error("Error in socket connection", error);
      socket.emit("error", { message: "Connection failed" });
      socket.disconnect();
    }
  });
};

module.exports = {
  createSocketServer,
  registerSocketHandlers,
};
