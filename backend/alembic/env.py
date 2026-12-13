from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from app.core.config import get_settings, normalize_database_url
from app.database import Base
import app.models  # noqa: F401  Register all ORM models

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Allow runtime override (e.g. pytest temp DB) while normalizing PostgreSQL scheme
configured_url = config.get_main_option("sqlalchemy.url")
if configured_url:
    config.set_main_option("sqlalchemy.url", normalize_database_url(configured_url))
else:
    settings = get_settings()
    config.set_main_option("sqlalchemy.url", normalize_database_url(settings.DATABASE_URL))

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode."""
    url = normalize_database_url(config.get_main_option("sqlalchemy.url") or "")
    is_sqlite = url.startswith("sqlite")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        render_as_batch=is_sqlite,
        compare_type=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode."""
    url = normalize_database_url(config.get_main_option("sqlalchemy.url") or "")
    config.set_main_option("sqlalchemy.url", url)
    is_sqlite = url.startswith("sqlite")
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            render_as_batch=is_sqlite,
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
