import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str = os.getenv("DATABASE_URL", "postgresql://postgres:password123@localhost:5432/threat_intel")
    SECRET_KEY: str = os.getenv("SECRET_KEY", "cybersecurity_secret_key_987654321")

    class Config:
        env_file = ".env"

settings = Settings()
