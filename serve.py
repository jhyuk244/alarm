#!/usr/bin/env python3
import http.server
import socketserver
import os
import sys

PORT = 8000
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

def start_server():
    socketserver.TCPServer.allow_reuse_address = True
    try:
        with socketserver.TCPServer(("", PORT), QuietHandler) as httpd:
            print("==========================================================")
            print("   CHRONOHUB PREMIUM ALARM WEB DEV SERVER STARTED         ")
            print("==========================================================")
            print(f"  * Local Server running at: http://localhost:{PORT}")
            print("  * Serves from directory: " + DIRECTORY)
            print("  * Press Ctrl+C to terminate the server safely.")
            print("==========================================================")
            httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n[+] Keyboard Interrupt received. Server shutting down.")
        sys.exit(0)
    except Exception as e:
        print(f"[-] Server failed to start: {e}")
        sys.exit(1)

if __name__ == "__main__":
    start_server()
