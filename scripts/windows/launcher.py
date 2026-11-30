"""Open the bundled Aleph Efes calculator in the user's browser."""

import errno
import hashlib
import http.client
import ipaddress
import socket
import subprocess
import sys
import threading
import tkinter as tk
import webbrowser
import winreg
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tkinter import messagebox, ttk


HOST = "127.0.0.1"
PORTS = range(42080, 42085)
BUILD_HEADER = "X-Aleph-Efes-Build"


def registry_value(hive, key, name=""):
    try:
        with winreg.OpenKey(hive, key) as handle:
            return winreg.QueryValueEx(handle, name)[0]
    except OSError:
        return ""


def open_calculator(url):
    """Prefer the user's Chromium browser for a dedicated calculator window."""
    default = registry_value(winreg.HKEY_CURRENT_USER,
                             r"Software\Microsoft\Windows\Shell\Associations\UrlAssociations\http\UserChoice",
                             "ProgId").lower()
    browsers = ("chrome.exe", "msedge.exe") if "chrome" in default else ("msedge.exe", "chrome.exe")
    for browser in browsers:
        key = rf"Software\Microsoft\Windows\CurrentVersion\App Paths\{browser}"
        for hive in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
            path = registry_value(hive, key).strip('"')
            if path and Path(path).is_file():
                try:
                    subprocess.Popen([path, f"--app={url}"])
                    return True
                except OSError:
                    continue
    return webbrowser.open(url)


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

    def end_headers(self):
        self.send_header(BUILD_HEADER, self.server.build_id)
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

    window = tk.Tk()
    window.withdraw()
    window.title("Aleph Efes")
    try:
        server, url = local_site(site)

        def open_browser():
            if not open_calculator(url):
                messagebox.showinfo("Open the calculator", f"Open this address in your browser:\n{url}", parent=window)

        if server is None:
            open_browser()
            return

        with server:
            worker = threading.Thread(target=server.serve_forever, daemon=True)
            worker.start()
            phone_server = None
            try:
                panel = ttk.Frame(window, padding=16)
                panel.pack()
                ttk.Label(panel, text="Aleph Efes is running on this computer.").grid(columnspan=2, sticky="w")
                ttk.Label(panel, text=url).grid(columnspan=2, sticky="w", pady=(4, 16))
                ttk.Button(panel, text="Open calculator", command=open_browser).grid(row=2, column=0, padx=(0, 8))
                ttk.Button(panel, text="Quit calculator", command=window.quit).grid(row=2, column=1)
                phones = ttk.LabelFrame(panel, text="Android / iOS", padding=8)
                phones.grid(row=3, column=0, columnspan=2, sticky="ew", pady=(12, 0))
                addresses = wifi_addresses()
                choice = tk.StringVar(value=addresses[0] if addresses else "")
                if len(addresses) > 1:
                    ttk.Combobox(phones, textvariable=choice, values=addresses, state="readonly").pack(fill="x")
                phone_url = tk.StringVar()

                def toggle_phone():
                    nonlocal phone_server
                    if phone_server is not None:
                        phone_server.shutdown()
                        phone_server.server_close()
                        phone_server = None
                        phone_url.set("")
                        phone_button.configure(text="Open on my Wi-Fi")
                        return
                    if not choice.get():
                        messagebox.showinfo("Android / iOS", "Connect this computer and your phone to the same private Wi-Fi, then reopen the launcher.", parent=window)
                        return
                    try:
                        phone_server = CalculatorServer((choice.get(), 0), server.RequestHandlerClass)
                    except OSError as error:
                        messagebox.showerror("Android / iOS", str(error), parent=window)
                        return
                    phone_server.build_id = server.build_id
                    threading.Thread(target=phone_server.serve_forever, daemon=True).start()
                    address, port = phone_server.server_address
                    phone_url.set(f"http://{address}:{port}/")
                    phone_button.configure(text="Stop Wi-Fi access")

                phone_button = ttk.Button(phones, text="Open on my Wi-Fi", command=toggle_phone)
                phone_button.pack(fill="x")
                ttk.Label(phones, textvariable=phone_url).pack()
                icon = tk.PhotoImage(file=str(site / "icons/icon-192.png"))
                window.iconphoto(True, icon)
                window.resizable(False, False)
                window.protocol("WM_DELETE_WINDOW", window.quit)
                window.deiconify()
                window.after(100, open_browser)
                window.mainloop()
            finally:
                if phone_server is not None:
                    phone_server.shutdown()
                    phone_server.server_close()
                server.shutdown()
                worker.join()
    except OSError as error:
        messagebox.showerror("Aleph Efes", f"The calculator could not start.\n\n{error}", parent=window)
    finally:
        window.destroy()


if __name__ == "__main__":
    run()
