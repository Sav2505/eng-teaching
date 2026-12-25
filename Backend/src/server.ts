import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { app } from './app';
import { environment } from './config/environment';
import { prisma } from './database/prisma';

const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: environment.frontendOrigin,
    credentials: true,
  },
});

io.on('connection', (socket) => {
  console.log('A user connected');
  socket.on('disconnect', () => {
    console.log('User disconnected');
  });
});

prisma.$connect()
  .then(() => {
    server.listen(environment.port, () => {
      console.log(`Server is running on port ${environment.port}`);
    });
  })
  .catch((error: unknown) => {
    console.error('Could not connect to the learning database:', error);
    process.exitCode = 1;
  });
