from commands import COMMANDS

def detect_intent(text):
    text = text.lower()

    for key in COMMANDS:
        if key in text:
            return {
                "action": "navigate",
                "route": COMMANDS[key]
            }

    return {
        "action": "speak",
        "text": "Command not recognized"
    }