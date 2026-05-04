import { io } from 'socket.io-client';

export function createSocket({ accessToken }) {
  return io('/', {
    path: '/ws',
    transports: ['websocket'],
    auth: { token: accessToken }
  });
}

