"""Open the bundled Aleph Efes calculator in the user's browser."""

import errno
import hashlib
import http.client
import ipaddress
import json
import socket
import sys
import threading
import time
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from tkinter import messagebox


HOST = "127.0.0.1"
PORTS = range(42080, 42085)
BUILD_HEADER = "X-Aleph-Efes-Build"


class DesktopSession:
    """Keep the local site available while a browser has a calculator tab."""
    def __init__(self, server):
        self.server = server
        self.lock = threading.Lock()
        self.clients = 0
        self.deadline = time.monotonic() + 90  # Allow time to open the default browser.
        self.closed = threading.Event()
        self.phone = None

    def attach(self):
        with self.lock:
            self.clients += 1

    def detach(self):
        with self.lock:
            self.clients -= 1
            self.deadline = time.monotonic() + 6  # A reload or a tab switch can reconnect.

    def active(self):
        with self.lock:
            return self.clients > 0 or time.monotonic() < self.deadline

    def wifi(self, change=False, address=None):
        with self.lock:
            addresses = wifi_addresses()
            if change:
                if address is not None and address not in addresses:
                    raise ValueError("Unknown Wi-Fi interface")
                current = self.phone.server_address[0] if self.phone else None
                if address != current:
                    new = None
                    if address:
                        new = CalculatorServer((address, 0), self.server.RequestHandlerClass)
                        new.build_id = self.server.build_id
                        threading.Thread(target=new.serve_forever, daemon=True).start()
                    if self.phone:
                        self.phone.shutdown()
                        self.phone.server_close()
                    self.phone = new
            url = "http://%s:%d/" % self.phone.server_address if self.phone else None
            return {"addresses": addresses, "url": url}

    def close(self):
        self.closed.set()
        with self.lock:
            if self.phone:
                self.phone.shutdown()
                self.phone.server_close()
                self.phone = None


class CalculatorHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".webmanifest": "application/manifest+json",
        ".svg": "image/svg+xml",
    }

    def parse_request(self):
        if not super().parse_request():
            return False
        address, port = self.server.server_address
        if self.headers.get("Host") != f"{address}:{port}":
            self.send_error(400, "Unknown host")
            return False
        return True

    def desktop_request(self):
        if self.server.desktop is None or self.headers.get("Sec-Fetch-Site") == "cross-site":
            self.send_error(404)
            return False
        return True

    def send_wifi(self, state):
        data = json.dumps(state).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path not in ("/_desktop/events", "/_desktop/wifi"):
            return super().do_GET()
        if not self.desktop_request():
            return
        desktop = self.server.desktop
        if path == "/_desktop/wifi":
            self.send_wifi(desktop.wifi())
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        desktop.attach()
        try:
            while not desktop.closed.is_set():
                self.wfile.write(b": connected\n\n")
                self.wfile.flush()
                desktop.closed.wait(1)
        except OSError:
            pass  # The browser released the connection.
        finally:
            desktop.detach()

    def do_POST(self):
        if self.path != "/_desktop/wifi":
            self.send_error(404)
            return
        if not self.desktop_request():
            return
        if self.headers.get("Origin") != "http://" + self.headers["Host"]:
            self.send_error(403)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if self.headers.get_content_type() != "application/json" or not 0 < length <= 256:
                raise ValueError
            payload = json.loads(self.rfile.read(length))
            if not isinstance(payload, dict) or "address" not in payload:
                raise ValueError
            state = self.server.desktop.wifi(change=True, address=payload["address"])
        except (ValueError, UnicodeError):
            self.send_error(400)
            return
        except OSError:
            self.send_error(503)
            return
        self.send_wifi(state)

    def end_headers(self):
        self.send_header(BUILD_HEADER, self.server.build_id)
        if self.server.desktop is not None:
            self.send_header("X-Aleph-Efes-Desktop", "1")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)

    def log_message(self, format, *args):
        # The packaged launcher has no console.
        pass


class CalculatorServer(ThreadingHTTPServer):
    # Windows otherwise allows two HTTPServer instances to bind the same port.
    allow_reuse_address = False
    desktop = None


def same_calculator(port, build_id):
    connection = http.client.HTTPConnection(HOST, port, timeout=1)
    try:
        connection.request("HEAD", "/")
        response = connection.getresponse()
        return response.status == 200 and response.getheader(BUILD_HEADER) == build_id
    except (OSError, http.client.HTTPException):
        return False
    finally:
        connection.close()


def local_site(directory):
    signature = hashlib.sha256()
    for name in ("index.html", "corpus/manifest.json"):
        signature.update((directory / name).read_bytes())
    build_id = signature.hexdigest()
    handler = partial(CalculatorHandler, directory=str(directory))
    for port in PORTS:
        url = f"http://{HOST}:{port}/"
        try:
            server = CalculatorServer((HOST, port), handler)
        except OSError as error:
            if error.errno not in (errno.EADDRINUSE, errno.EACCES):
                raise
            if same_calculator(port, build_id):
                return None, url
            continue
        server.build_id = build_id
        return server, url
    raise OSError("The calculator's local ports are busy. Close an earlier launcher and try again.")


def wifi_addresses():
    private_lans = [ipaddress.ip_network(block) for block in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")]
    try:
        addresses = socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET, socket.SOCK_STREAM)
    except OSError:
        return []
    return sorted({addr[0] for *_, addr in addresses
                   if any(ipaddress.ip_address(addr[0]) in network for network in private_lans)})


def run():
    if getattr(sys, "frozen", False):
        site = Path(sys._MEIPASS) / "site"
    else:
        site = Path(__file__).resolve().parents[2] / "dist"

    try:
        server, url = local_site(site)
        if server is None:
            if not webbrowser.open_new_tab(url):
                messagebox.showinfo("Aleph Efes", f"Open {url} in your browser.")
            return
        with server:
            desktop = server.desktop = DesktopSession(server)
            server.timeout = 0.5
            try:
                if not webbrowser.open_new_tab(url):
                    messagebox.showinfo("Aleph Efes", f"Open {url} in your browser.")
                while desktop.active():
                    server.handle_request()
            finally:
                desktop.close()
    except OSError as error:
        messagebox.showerror("Aleph Efes", f"The calculator could not start.\n\n{error}")


if __name__ == "__main__":
    run()
