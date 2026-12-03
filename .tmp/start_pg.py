import pathlib
import time

import pgserver

server = pgserver.get_server(
    pathlib.Path(r"C:\Users\LENOVO\Downloads\AssistCode\.tmp_pgdata"),
    cleanup_mode=None,
)
print(server.get_uri(), flush=True)
with open(
    r"C:\Users\LENOVO\Downloads\AssistCode\.pgserver_ready",
    "w",
) as handle:
    handle.write(server.get_uri())

while True:
    time.sleep(60)
