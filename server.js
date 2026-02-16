const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.get('/', (req, res) => { res.sendFile(path.join(__dirname, 'index.html')); });

let users = {};
let voiceUsers = [];

io.on('connection', (socket) => {
    
    // GİRİŞ
    socket.on('giris-yap', (ad) => {
        users[socket.id] = { id: socket.id, ad: ad, renk: '#5865f2' }; // Varsayılan renk
        socket.emit('giris-basarili', users[socket.id]);
        io.emit('kullanici-listesi', Object.values(users));
        io.emit('ses-listesi', voiceUsers);
    });

    // RENK GÜNCELLEME (Fix)
    socket.on('renk-guncelle', (yeniRenk) => {
        if(users[socket.id]) {
            users[socket.id].renk = yeniRenk;
            // Ses listesindeki rengi de güncelle
            const vIndex = voiceUsers.findIndex(u => u.id === socket.id);
            if(vIndex !== -1) voiceUsers[vIndex].renk = yeniRenk;

            io.emit('kullanici-listesi', Object.values(users));
            io.emit('ses-listesi', voiceUsers);
        }
    });

    // MESAJ
    socket.on('mesaj-gonder', (data) => {
        const u = users[socket.id];
        if (u) {
            io.emit('mesaj-al', {
                gonderen: u.ad,
                renk: u.renk,
                mesaj: data.mesaj,
                resim: data.resim,
                saat: new Date().toLocaleTimeString().slice(0,5)
            });
        }
    });

    // SES SİSTEMİ
    socket.on('ses-katil', () => {
        const u = users[socket.id];
        if (u && !voiceUsers.find(v => v.id === socket.id)) {
            voiceUsers.push(u);
            io.emit('ses-listesi', voiceUsers);
            // Sadece diğerlerine haber ver
            socket.broadcast.emit('user-connected-voice', socket.id);
        }
    });

    // SESTEN AYRILMA (Zombi Bağlantı Önleyici)
    socket.on('ses-ayril', () => {
        voiceUsers = voiceUsers.filter(u => u.id !== socket.id);
        io.emit('ses-listesi', voiceUsers);
        // Herkese "Bu kişi bağlantıyı kopardı" de
        socket.broadcast.emit('user-disconnected-voice', socket.id);
    });

    // Sinyaller
    socket.on('signal', (data) => {
        io.to(data.to).emit('signal', { from: socket.id, signal: data.signal });
    });

    // ÇIKIŞ
    socket.on('disconnect', () => {
        if(users[socket.id]) {
            delete users[socket.id];
            voiceUsers = voiceUsers.filter(u => u.id !== socket.id);
            io.emit('kullanici-listesi', Object.values(users));
            io.emit('ses-listesi', voiceUsers);
            socket.broadcast.emit('user-disconnected-voice', socket.id);
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Sunucu ${PORT} portunda çalışıyor!`);
});