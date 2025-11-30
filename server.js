const express = require('express');
const http = require('http');
const socketIo = require('socket.io');

// 1. Ρύθμιση του Server
const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

// Ρύθμιση Socket.IO
const io = socketIo(server, {
    // Επιτρέπει συνδέσεις από διαφορετικό domain (απαραίτητο αν το XAMPP τρέχει σε διαφορετικό port/διεύθυνση)
    cors: {
        origin: "*", 
        methods: ["GET", "POST"]
    }
});

const ROOM_ID = 'camera-stream-room'; 
let currentUsers = 0;

// 2. Χειρισμός Συνδέσεων Socket.IO
io.on('connection', (socket) => {
    console.log(`\nΝέος χρήστης συνδέθηκε: ${socket.id}`);
    
    // Είσοδος στο προκαθορισμένο δωμάτιο
    socket.join(ROOM_ID);
    
    // Μετράμε τους χρήστες που μπαίνουν στο δωμάτιο για να ξεκινήσει το WebRTC
    currentUsers = io.sockets.adapter.rooms.get(ROOM_ID)?.size || 0;
    
    console.log(`Ο χρήστης ${socket.id} μπήκε στο δωμάτιο. Τρέχοντες χρήστες: ${currentUsers}`);
        
    // Ειδοποίηση των clients ότι είναι έτοιμοι για WebRTC (μόνο όταν είναι 2)
    if (currentUsers === 2) {
        console.log('Το δωμάτιο είναι πλήρες. Ειδοποιώ για WebRTC.');
        io.to(ROOM_ID).emit('ready', { message: 'Οι χρήστες είναι έτοιμοι για WebRTC.' });
    }

    // --- 3. Χειρισμός WebRTC Signaling Μηνυμάτων ---

    // Λήψη και Προώθηση Offer
    socket.on('offer', (data) => {
        console.log(`Λήφθηκε Offer από ${socket.id}`);
        // Μεταβίβαση του Offer στον άλλο χρήστη στο δωμάτιο
        socket.to(ROOM_ID).emit('offer', data); 
    });

    // Λήψη και Προώθηση Answer
    socket.on('answer', (data) => {
        console.log(`Λήφθηκε Answer από ${socket.id}`);
        // Μεταβίβαση της Answer στον άλλο χρήστη στο δωμάτιο
        socket.to(ROOM_ID).emit('answer', data); 
    });

    // Λήψη και Προώθηση ICE Candidate
    socket.on('ice-candidate', (data) => {
        // Στέλνει το candidate σε όλους τους άλλους στο δωμάτιο
        socket.to(ROOM_ID).emit('ice-candidate', data); 
    });
    
    // --- 4. Χειρισμός Αποσύνδεσης ---
    socket.on('disconnect', () => {
        console.log(`Ο χρήστης ${socket.id} αποσυνδέθηκε.`);
        // Ο αριθμός των χρηστών στο δωμάτιο θα ενημερωθεί αυτόματα.
        socket.to(ROOM_ID).emit('user-disconnected', { userId: socket.id });
    });
});

// Εκκίνηση του Server
server.listen(PORT, () => {
    console.log(`\n✅ Ο Server Signaling τρέχει στη διεύθυνση http://localhost:${PORT}`);
    console.log('------------------------------------------------');
});
