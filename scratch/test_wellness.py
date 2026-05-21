import requests
import json

url = "http://127.0.0.1:8000/chat/wellness"
data = {
    "message": "hydartion tips",
    "session_id": "test_session_typo",
    "vitals": {"hr": 72, "steps": 5000, "sleep": 7, "hydration": 1.5}
}

try:
    print(f"Sending request to {url}...")
    response = requests.post(url, json=data, timeout=120)
    print(f"Status: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}")
except Exception as e:
    print(f"Error: {e}")
