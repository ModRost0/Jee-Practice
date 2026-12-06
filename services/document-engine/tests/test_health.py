from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

def test_health_endpoint_returns_offline_mode() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["service"] == "document-engine"
    assert response.json()["version"] == "0.2.0"
    assert response.json()["mode"] == "offline"
