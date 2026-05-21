import requests
import json

try:
    response = requests.post(
        "http://127.0.0.1:8000/chat/wellness",
        json={"message": "hello", "session_id": "test"}
    )
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.json()}")
except Exception as e:
    print(f"Error: {e}")
