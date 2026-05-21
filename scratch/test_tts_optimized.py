import sys
import os
import time

# Add the voice_agent directory to path
sys.path.append(os.path.join(os.getcwd(), "ai_engine", "voice_agent"))

from speech_to_text import PiperTTS

def test():
    print("Initializing Piper TTS (this may take a few seconds to load the model)...")
    start = time.time()
    tts = PiperTTS()
    print(f"Model loaded in {time.time() - start:.2f}s")

    print("\nSpeaking first sentence...")
    start = time.time()
    tts.speak("Hello, I am testing the new optimized Piper voice engine.")
    print(f"Finished in {time.time() - start:.2f}s")

    print("\nSpeaking second sentence (should be instant start)...")
    start = time.time()
    tts.speak("As you can hear, I am much faster now.")
    print(f"Finished in {time.time() - start:.2f}s")

if __name__ == "__main__":
    test()
