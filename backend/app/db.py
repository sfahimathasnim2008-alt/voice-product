import os
import psycopg

DEFAULT_DATABASE_URL = "postgresql://dilipanraj@localhost:5432/ooruvoice"


def get_database_url() -> str:
    return os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL)


def get_connection():
    return psycopg.connect(get_database_url())
