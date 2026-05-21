import requests
import os

url = "http://127.0.0.1:8000/tts"
data = {"text": "Hello, testing the AI voice system.", "voice": "female"}

try:
    print(f"Sending request to {url}...")
    response = requests.post(url, json=data, timeout=30)
    print(f"Status Code: {response.status_code}")
    if response.status_code == 200:
        with open("test_tts_output.wav", "wb") as f:
            f.write(response.content)
        print("Success! Audio saved to test_tts_output.wav")
    else:
        print(f"Error Response: {response.text}")
except Exception as e:
    print(f"Failed: {e}")
