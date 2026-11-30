"""Run on Windows with python -m unittest discover -s scripts/windows."""
import http.client
import json
import threading
import unittest
from unittest.mock import Mock, patch

import launcher


class DesktopTests(unittest.TestCase):
    def test_open_again_uses_a_normal_tab_in_the_default_browser(self):
        url = "http://127.0.0.1:42080/"
        with patch.object(launcher, "local_site", return_value=(None, url)), \
                patch.object(launcher.webbrowser, "open_new_tab", return_value=True) as open_tab:
            launcher.run()
            open_tab.assert_called_once_with(url)

    def test_last_tab_closes_after_reload_grace(self):
        with patch.object(launcher.time, "monotonic") as now:
            now.return_value = 0
            session = launcher.DesktopSession(Mock())
            self.assertTrue(session.active())
            session.attach()
            session.attach()
            now.return_value = 1000
            session.detach()
            self.assertTrue(session.active())
            session.detach()
            now.return_value += 3
            self.assertTrue(session.active())
            session.attach()
            now.return_value += 30
            self.assertTrue(session.active())
            session.detach()
            now.return_value += 7
            self.assertFalse(session.active())

    def test_phone_sharing_is_controlled_only_from_the_local_tab(self):
        with launcher.CalculatorServer((launcher.HOST, 0), launcher.CalculatorHandler) as server:
            server.build_id = "test"
            server.desktop = session = launcher.DesktopSession(server)
            threading.Thread(target=server.serve_forever, daemon=True).start()
            self.addCleanup(session.close)
            port = server.server_port

            def request(port, method, origin=None, body=None):
                client = http.client.HTTPConnection(launcher.HOST, port, timeout=3)
                headers = {"Content-Type": "application/json"}
                if origin:
                    headers["Origin"] = origin
                try:
                    client.request(method, "/_desktop/wifi", body, headers)
                    response = client.getresponse()
                    return response.status, response.read()
                finally:
                    client.close()

            try:
                with patch.object(launcher, "wifi_addresses", return_value=[launcher.HOST]):
                    origin = f"http://127.0.0.1:{port}"
                    self.assertEqual(request(port, "POST", "https://example.com", '{}')[0], 403)
                    self.assertEqual(request(port, "POST", origin, '{"address":"example.com"}')[0], 400)
                    status, data = request(port, "POST", origin, json.dumps({"address": launcher.HOST}))
                    self.assertEqual(status, 200)
                    phone_port = launcher.urlsplit(json.loads(data)["url"]).port
                    self.assertEqual(request(phone_port, "GET")[0], 404)
                    self.assertEqual(request(port, "POST", origin, '{"address":null}')[0], 200)
                    self.assertIsNone(session.phone)
            finally:
                server.shutdown()
