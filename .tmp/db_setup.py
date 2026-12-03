import psycopg

connection = psycopg.connect(
    "postgresql://postgres:@127.0.0.1:51606/postgres",
    autocommit=True,
)
connection.execute("CREATE USER codementor WITH PASSWORD 'codementor'")
connection.execute("CREATE DATABASE codementor OWNER codementor")
connection.close()
print("database ready")
