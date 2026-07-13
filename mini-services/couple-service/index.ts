import { createServer } from 'http'
import { Server } from 'socket.io'

const httpServer = createServer()
const io = new Server(httpServer, {
  path: '/',
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  },
  pingTimeout: 60000,
  pingInterval: 25000,
})

// Map: coupleId -> Set of socketIds
const coupleRooms = new Map<string, Set<string>>()
// Map: socketId -> { userId, coupleId }
const socketUserMap = new Map<string, { userId: string; coupleId: string }>()

io.on('connection', (socket) => {
  console.log(`[couple-service] Connected: ${socket.id}`)

  socket.on('join-couple', (data: { userId: string; coupleId: string }) => {
    const { userId, coupleId } = data

    // Leave previous couple room if any
    const prev = socketUserMap.get(socket.id)
    if (prev) {
      const prevRoom = coupleRooms.get(prev.coupleId)
      if (prevRoom) {
        prevRoom.delete(socket.id)
        if (prevRoom.size === 0) coupleRooms.delete(prev.coupleId)
      }
    }

    // Join new couple room
    socketUserMap.set(socket.id, { userId, coupleId })
    if (!coupleRooms.has(coupleId)) {
      coupleRooms.set(coupleId, new Set())
    }
    coupleRooms.get(coupleId)!.add(socket.id)
    socket.join(`couple-${coupleId}`)

    console.log(`[couple-service] User ${userId} joined couple ${coupleId}`)
  })

  socket.on('question-sent', (data: { coupleId: string; sentQuestion: any }) => {
    io.to(`couple-${data.coupleId}`).emit('new-question', data.sentQuestion)
    console.log(`[couple-service] Question sent in couple ${data.coupleId}`)
  })

  socket.on('response-sent', (data: { coupleId: string; sentQuestion: any }) => {
    io.to(`couple-${data.coupleId}`).emit('new-response', data.sentQuestion)
    console.log(`[couple-service] Response sent in couple ${data.coupleId}`)
  })

  socket.on('feedback-sent', (data: { coupleId: string; sentQuestion: any }) => {
    io.to(`couple-${data.coupleId}`).emit('new-feedback', data.sentQuestion)
    console.log(`[couple-service] Feedback sent in couple ${data.coupleId}`)
  })

  socket.on('disconnect', () => {
    const userData = socketUserMap.get(socket.id)
    if (userData) {
      const room = coupleRooms.get(userData.coupleId)
      if (room) {
        room.delete(socket.id)
        if (room.size === 0) coupleRooms.delete(userData.coupleId)
      }
      socketUserMap.delete(socket.id)
    }
    console.log(`[couple-service] Disconnected: ${socket.id}`)
  })

  socket.on('error', (error) => {
    console.error(`[couple-service] Error (${socket.id}):`, error)
  })
})

const PORT = 3004
httpServer.listen(PORT, () => {
  console.log(`[couple-service] Running on port ${PORT}`)
})

process.on('SIGTERM', () => {
  console.log('[couple-service] Shutting down...')
  httpServer.close(() => process.exit(0))
})

process.on('SIGINT', () => {
  console.log('[couple-service] Shutting down...')
  httpServer.close(() => process.exit(0))
})