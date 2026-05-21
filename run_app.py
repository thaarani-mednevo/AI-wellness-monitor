import subprocess
import os
import sys
import time
import threading


def stream_output(pipe, prefix):
    try:
        for line in iter(pipe.readline, ''):
            if line:
                print(f"{prefix} {line.strip()}")
    except Exception:
        pass

def cleanup_ports():
    """Finds and kills processes on ports 3000 and 8000 on Windows."""
    if os.name != 'nt':
        return
    
    ports = [3000, 8000]
    print("[INIT] Checking for existing processes on ports 3000 and 8000...")
    
    for port in ports:
        try:
            # Find PID using netstat
            output = subprocess.check_output(f"netstat -ano | findstr :{port}", shell=True).decode()
            for line in output.strip().split('\n'):
                if 'LISTENING' in line:
                    pid = line.strip().split()[-1]
                    print(f"[INIT] Killing process {pid} on port {port}...")
                    subprocess.run(f"taskkill /F /PID {pid} /T", shell=True, stderr=subprocess.DEVNULL)
        except subprocess.CalledProcessError:
            # Port is free
            pass

def main():
    root_dir = os.path.dirname(os.path.abspath(__file__))
    backend_dir = os.path.join(root_dir, "backend")
    frontend_dir = os.path.join(root_dir, "frontend")

    print("\n" + "="*60)
    print("      AI HEALTH MONITOR & WELLNESS SYSTEM LAUNCHER")
    print("="*60 + "\n")

    cleanup_ports()

    # 1. Start Backend
    env = os.environ.copy()
    env["PYTHONUNBUFFERED"] = "1"
    # Set PYTHONPATH to the backend directory so 'app' module is found
    env["PYTHONPATH"] = backend_dir + os.pathsep + env.get("PYTHONPATH", "")
    
    print("[INIT] Starting Backend (FastAPI)...")
    backend_cmd = "python -m uvicorn app.main:app --host 0.0.0.0 --port 8000"

    backend_proc = subprocess.Popen(
        backend_cmd,
        cwd=backend_dir,
        shell=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        env=env
    )

    # 2. Start Frontend
    print("[INIT] Starting Frontend (React)...")
    frontend_cmd = "npm start"
    # Check if node_modules exists, if not, suggest npm install
    if not os.path.exists(os.path.join(frontend_dir, "node_modules")):
        print("[WARNING] node_modules not found in frontend. Attempting npm install...")
        subprocess.run("npm install", cwd=frontend_dir, shell=True)

    frontend_proc = subprocess.Popen(
        frontend_cmd,
        cwd=frontend_dir,
        shell=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True
    )

    # Start threads to stream output
    threading.Thread(target=stream_output, args=(backend_proc.stdout, "[BACKEND]"), daemon=True).start()
    threading.Thread(target=stream_output, args=(frontend_proc.stdout, "[FRONTEND]"), daemon=True).start()

    print(f"\n[SUCCESS] AI Health System is running!")
    print(f"{'='*60}")
    print(f"Backend: http://127.0.0.1:8000")
    print(f"Frontend: http://localhost:3000")
    print(f"WebSocket: ws://127.0.0.1:8000/ws/vitals")
    print(f"{'='*60}")
    print("\nPress Ctrl+C to stop both servers.\n")

    try:
        while True:
            time.sleep(1)
            if backend_proc.poll() is not None:
                print("\n[CRITICAL] Backend process stopped unexpectedly.")
                break
            if frontend_proc.poll() is not None:
                print("\n[CRITICAL] Frontend process stopped unexpectedly.")
                break
    except KeyboardInterrupt:
        print("\n[SHUTDOWN] Stopping all services...")
        if os.name == 'nt':
            subprocess.run(f"taskkill /F /T /PID {backend_proc.pid}", shell=True, stderr=subprocess.DEVNULL)
            subprocess.run(f"taskkill /F /T /PID {frontend_proc.pid}", shell=True, stderr=subprocess.DEVNULL)
        else:
            backend_proc.terminate()
            frontend_proc.terminate()
        print("[DONE] Services stopped.")

if __name__ == "__main__":
    main()
