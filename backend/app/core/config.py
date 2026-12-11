from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", case_sensitive=True)

    DATABASE_URL: str = Field(
        default="postgresql+asyncpg://postgres@db:5432/package_tracking", repr=False
    )
    SECRET_KEY: str = Field(default="dev-secret-key-change-in-production", repr=False)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    FRONTEND_URL: str = "http://localhost:5173"
    DB_PASSWORD_FILE: str = "/run/secrets/db_password"
    SECRET_KEY_FILE: str = "/run/secrets/secret_key"
    REQUIRE_PODMAN_SECRETS: bool = False

    def read_secret(self, filename: str, name: str) -> str | None:
        try:
            value = Path(filename).read_text(encoding="utf-8").strip()
        except FileNotFoundError as error:
            if self.REQUIRE_PODMAN_SECRETS:
                raise RuntimeError(f"Mount the {name} secret in the backend container.") from error
            return None

        if not value:
            raise RuntimeError(f"The {name} secret file is empty.")
        return value

    def model_post_init(self, _context):
        password = self.read_secret(self.DB_PASSWORD_FILE, "db_password")
        if password is not None:
            url = make_url(self.DATABASE_URL).set(password=password)
            self.DATABASE_URL = url.render_as_string(hide_password=False)

        signing_key = self.read_secret(self.SECRET_KEY_FILE, "secret_key")
        if signing_key is not None:
            self.SECRET_KEY = signing_key

settings = Settings()
