# Reads the MCP server settings from the environment once, at startup.
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="MCP_", extra="ignore")

    # Where the SpecGate backend answers inside the compose network.
    backend_url: str = "http://backend:8000"
    api_prefix: str = "/api/v1"

    # The public URL of this server. The MCP client must send exactly this host, or the SDK refuses the request.
    public_url: str = "http://localhost:8080/mcp"
    allowed_hosts: str = "localhost:8080,127.0.0.1:8080"
    # A browser sends Origin on every request, so a web harness needs its own origin here. The token is a bearer
    # header, not a cookie, so an allowed origin still has to present a valid token.
    allowed_origins: str = (
        "https://app.lobehub.com,https://lobehub.com,https://ai.rhikaku.net"
    )

    # Off by default (flow §15): the six write tools exist only when the operator turns this on.
    write_tools: bool = False

    # A tool result goes straight into the model's context, so it has a ceiling and says when it cut.
    max_result_chars: int = 20_000
    brief_max_chars: int = 8_000
    channel_page_default: int = 50
    channel_page_max: int = 200

    request_timeout_s: float = 30.0
    log_level: str = "info"

    @property
    def hosts(self) -> list[str]:
        return [h.strip() for h in self.allowed_hosts.split(",") if h.strip()]

    @property
    def origins(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]


settings = Settings()
