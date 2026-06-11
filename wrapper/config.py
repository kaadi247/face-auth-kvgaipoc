from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    ZEPIRIS_URL: str
    ZEPIRIS_TENANT: str
    JWT_SECRET: str
    DATABASE_URL: str
    JWT_EXPIRY_HOURS: int = 24
    SIMILARITY_THRESHOLD: float = 0.6

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

settings = Settings()
