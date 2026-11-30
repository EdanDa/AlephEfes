"""Run on Windows with python -m unittest discover -s scripts/windows."""

import sys
import unittest
from unittest.mock import patch

import launcher


class WindowTests(unittest.TestCase):
    def test_opens_preferred_browser_in_app_mode(self):
        def lookup(hive, key, name=""):
            if name == "ProgId":
                return "ChromeHTML"
            return sys.executable if key.endswith("chrome.exe") else ""

        url = "http://127.0.0.1:42080/"
        with patch.object(launcher, "registry_value", side_effect=lookup), \
                patch.object(launcher.subprocess, "Popen") as spawn:
            self.assertTrue(launcher.open_calculator(url))
            spawn.assert_called_once_with([sys.executable, "--app=" + url])

    def test_uses_default_browser_when_an_app_window_cannot_start(self):
        url = "http://127.0.0.1:42080/"
        with patch.object(launcher, "registry_value", return_value=sys.executable), \
                patch.object(launcher.subprocess, "Popen", side_effect=OSError), \
                patch.object(launcher.webbrowser, "open", return_value=True) as fallback:
            self.assertTrue(launcher.open_calculator(url))
            fallback.assert_called_once_with(url)
