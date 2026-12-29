const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' }, maxHttpBufferSize: 1e8 });
app.use(express.static(__dirname));
const rooms = {};
io.on('connection', s => {
  s.on('create', code => { rooms[code] = { playing:false, pos:0, seq:0, startAt:0, chunks:[], totalChunks:0, meta:null, ready:false }; s.join(code); s.emit('joined', code); });
  s.on('join', code => { if(!rooms[code]) s.emit('err','no room'); else { s.join(code); s.emit('joined', code); if(rooms[code].meta) s.emit('filemeta', rooms[code].meta); if(rooms[code].chunks.length) s.emit('filechunks', {chunks:rooms[code].chunks, total:rooms[code].totalChunks}); s.emit('state', rooms[code]); } });
  s.on('filemeta', ({code, meta}) => { const r=rooms[code]; if(!r) return; r.meta=meta; r.chunks=[]; r.totalChunks=0; io.to(code).emit('filemeta', meta); });
  s.on('filechunk', ({code, idx, total, data}) => { const r=rooms[code]; if(!r) return; r.totalChunks=total; if(!r.chunks[idx]) r.chunks[idx]=data; io.to(code).emit('filechunk', {idx,total,data}); if(r.chunks.filter(Boolean).length===total){ io.to(code).emit('filedone'); } });
  s.on('cmd', ({code,type,payload}) => {
    const r = rooms[code]; if(!r) return;
    if(type==='play'){ r.playing=true; r.startAt=Date.now()+1000; r.seq++; }
    if(type==='pause'){ r.playing=false; r.pos=payload.pos; r.seq++; }
    if(type==='seek'){ r.pos=payload.pos; r.seq++; }
    if(type==='loadyt'){ r.yt=payload.vid; r.playing=false; r.seq++; }
    io.to(code).emit('state', {playing:r.playing,pos:r.pos,startAt:r.startAt,seq:r.seq,yt:r.yt});
  });
  s.on('ping', t => s.emit('pong', {t, now:Date.now()}));
});
server.listen(process.env.PORT||3000, ()=>console.log('listening'));
