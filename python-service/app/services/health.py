import logging
import os

from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL
from redis import Redis


# Load environment variables from the project directory.
ENV_FILE = Path(__file__).resolve().parents[2] / ".env"

load_dotenv(ENV_FILE)

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def get_database_engine():

    database_url = URL.create(
        drivername="mysql+pymysql",
        username=os.environ["DB_USERNAME"],
        password=os.environ["DB_PASSWORD"],
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", "3306")),
        database=os.getenv("DB_DATABASE", "netops_erp"),
    )

    return create_engine(
        database_url,
        pool_pre_ping=True,
        pool_recycle=3600,
        pool_timeout=5,
        connect_args={
            "connect_timeout": 3,
            "read_timeout": 3,
            "write_timeout": 3,
        },
    )


def check_database() -> bool:

    try:
        engine = get_database_engine()

        with engine.connect() as connection:

            result = connection.execute(
                text("SELECT 1")
            )

            return result.scalar() == 1

    except Exception as error:

        logger.warning(
            "Database health check failed: %s",
            type(error).__name__,
        )

        return False


def check_redis() -> bool:

    try:

        with Redis(
            host=os.getenv("REDIS_HOST", "127.0.0.1"),
            port=int(os.getenv("REDIS_PORT", "6379")),
            db=int(os.getenv("REDIS_DB", "0")),
            socket_connect_timeout=3,
            socket_timeout=3,
        ) as client:

            return bool(client.ping())

    except Exception as error:

        logger.warning(
            "Redis health check failed: %s",
            type(error).__name__,
        )

        return False