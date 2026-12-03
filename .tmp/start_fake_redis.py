import fakeredis

server = fakeredis.TcpFakeServer(("127.0.0.1", 6379))
server.serve_forever()
