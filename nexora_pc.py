import json
import os
import shutil
import subprocess
import sys
import threading
import urllib.request
import zipfile
from pathlib import Path
import tkinter as tk
from tkinter import filedialog, messagebox

APP = "NEXORA BEDROCK PC"
DATA = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "NEXORA_BEDROCK"
APK_DIR = DATA / "library"
CONFIG = DATA / "settings.json"
SDK_PACKAGES = ["platform-tools", "emulator", "system-images;android-35;google_apis_playstore;x86_64"]
AVD_NAME = "NEXORA_BEDROCK"
SYSTEM_IMAGE = "system-images;android-35;google_apis_playstore;x86_64"
BLUE, BG, PANEL = "#4DA6FF", "#0D1B2B", "#14263A"
WHITE, MUTED, GREEN = "#FFFFFF", "#A9B8C8", "#55D69E"

def find_sdk_root():
    candidates = [
        os.environ.get("ANDROID_HOME"), os.environ.get("ANDROID_SDK_ROOT"),
        str(Path(os.environ.get("LOCALAPPDATA", "")) / "Android" / "Sdk"),
        r"C:\Android\Sdk", str(Path.home() / "android-sdk")
    ]
    return next((Path(p) for p in candidates if p and Path(p).is_dir()), DATA / "Android" / "Sdk")

def find_sdk_tool(root, name):
    candidates = [root / "cmdline-tools" / "latest" / "bin" / f"{name}.bat",
                  root / "cmdline-tools" / "latest" / "bin" / f"{name}.exe",
                  root / "tools" / "bin" / f"{name}.bat"]
    return next((p for p in candidates if p.is_file()), None)

def find_adb():
    root = find_sdk_root()
    candidates = [root / "platform-tools" / "adb.exe",
                  Path(os.environ.get("LOCALAPPDATA", "")) / "Android" / "Sdk" / "platform-tools" / "adb.exe",
                  Path(r"C:\Program Files\BlueStacks_nxt\HD-Adb.exe"),
                  Path(r"C:\Program Files\BlueStacks\HD-Adb.exe"),
                  Path(r"C:\LDPlayer\LDPlayer9\adb.exe"),
                  Path(r"C:\Program Files\Nox\bin\nox_adb.exe")]
    found = next((p for p in candidates if p.is_file()), None)
    if found:
        return found
    where = shutil.which("adb") or shutil.which("HD-Adb")
    return Path(where) if where else None

def run_batch(tool, sdk_root, args, timeout=1800, input_text=None):
    """Run a Windows .bat/.cmd safely through cmd.exe; never double-quote the path."""
    tool = Path(tool).resolve()
    sdk_root = Path(sdk_root).resolve()
    if not tool.is_file():
        raise RuntimeError(f"Android SDK tool not found: {tool}")
    if tool.suffix.lower() in (".bat", ".cmd"):
        # Start the batch file through CALL. Avoid wrapping the whole command
        # in extra quotes: cmd.exe /s /c can pass doubled quotes to sdkmanager.
        argv = ["call", str(tool), f"--sdk_root={sdk_root}", *map(str, args)]
        command = subprocess.list2cmdline(argv)
        env = os.environ.copy()
        env["ANDROID_HOME"] = str(sdk_root)
        env["ANDROID_SDK_ROOT"] = str(sdk_root)
        env["PYTHONUTF8"] = "1"
        env["JAVA_TOOL_OPTIONS"] = (env.get("JAVA_TOOL_OPTIONS", "") + " -Dfile.encoding=UTF-8").strip()
        env["PATH"] = str(tool.parent) + os.pathsep + env.get("PATH", "")
        java_home = env.get("JAVA_HOME", "")
        if java_home:
            env["PATH"] = str(Path(java_home) / "bin") + os.pathsep + env["PATH"]
        return subprocess.run(["cmd.exe", "/d", "/c", command], cwd=str(tool.parent),
                              capture_output=True, text=True, encoding="utf-8",
                              errors="replace", timeout=timeout, env=env, input=input_text)
    return subprocess.run([str(tool), f"--sdk_root={sdk_root}", *map(str, args)],
                          capture_output=True, text=True, encoding="utf-8",
                          errors="replace", timeout=timeout, input=input_text)

def java_executable():
    candidates = []
    if os.environ.get("JAVA_HOME"):
        candidates.append(Path(os.environ["JAVA_HOME"]) / "bin" / "java.exe")
    candidates += [Path(r"C:\Program Files\Android\Android Studio\jbr\bin\java.exe"),
                   Path(r"C:\Program Files\Android\Android Studio\jre\bin\java.exe"),
                   DATA / "java-runtime" / "bin" / "java.exe"]
    return next((p for p in candidates if p.is_file()), None)

class Nexora:
    def __init__(self, root):
        self.root = root
        self.root.title(APP)
        self.root.geometry("1020x700")
        self.root.minsize(850, 600)
        self.root.configure(bg=BG)
        DATA.mkdir(parents=True, exist_ok=True)
        APK_DIR.mkdir(parents=True, exist_ok=True)
        self.settings = self.load_settings()
        self.apk_path = Path(self.settings.get("apk_path", "")) if self.settings.get("apk_path") else None
        self.sdk_root = find_sdk_root()
        self.adb = find_adb()
        self.runtime_busy = False
        self.build()
        self.refresh()

    def load_settings(self):
        try:
            return json.loads(CONFIG.read_text(encoding="utf-8"))
        except Exception:
            return {}

    def save_settings(self):
        self.settings["apk_path"] = str(self.apk_path) if self.apk_path else ""
        self.settings["adb_path"] = str(self.adb) if self.adb else ""
        CONFIG.write_text(json.dumps(self.settings, ensure_ascii=False, indent=2), encoding="utf-8")

    def build(self):
        top = tk.Frame(self.root, bg=BG); top.pack(fill="x", padx=28, pady=22)
        tk.Label(top, text="NEXORA", fg=WHITE, bg=BG, font=("Segoe UI", 26, "bold")).pack(side="left")
        tk.Label(top, text="BEDROCK • PC EDITION", fg=BLUE, bg=BG, font=("Segoe UI", 10, "bold")).pack(side="left", padx=18)
        tk.Label(top, text="0.3.2", fg=MUTED, bg=BG).pack(side="right")
        panel = tk.Frame(self.root, bg=PANEL, highlightbackground="#29435D", highlightthickness=1)
        panel.pack(fill="x", padx=28, pady=8)
        tk.Label(panel, text="ТВОЯ BEDROCK. ТВОЙ ЗАПУСК.", fg=WHITE, bg=PANEL,
                 font=("Segoe UI", 21, "bold")).pack(anchor="w", padx=24, pady=(22, 5))
        tk.Label(panel, text="Импортируй APK один раз — NEXORA сохранит его и настройки.",
                 fg=MUTED, bg=PANEL, font=("Segoe UI", 10)).pack(anchor="w", padx=24)
        self.status = tk.Label(panel, text="Проверяем окружение…", fg=BLUE, bg=PANEL, font=("Segoe UI", 11, "bold"))
        self.status.pack(anchor="w", padx=24, pady=(18, 5))
        self.apk_label = tk.Label(panel, text="APK: не выбран", fg=MUTED, bg=PANEL)
        self.apk_label.pack(anchor="w", padx=24, pady=4)
        row = tk.Frame(panel, bg=PANEL); row.pack(anchor="w", padx=20, pady=16)
        self.button(row, "▶  УСТАНОВИТЬ И ИГРАТЬ", self.install_and_play, BLUE, "#071321")
        self.button(row, "＋  ВЫБРАТЬ APK", self.import_apk)
        self.button(row, "↻  ПРОВЕРИТЬ", self.refresh)
        cards = tk.Frame(self.root, bg=BG); cards.pack(fill="x", padx=22, pady=12)
        self.card(cards, "🤖  ANDROID-СРЕДА NEXORA",
                  "NEXORA подготовит Android Emulator через Android SDK и запустит его сама.",
                  "ПОДГОТОВИТЬ СРЕДУ", self.prepare_runtime)
        self.card(cards, "📁  БИБЛИОТЕКА APK",
                  "Импортированные APK хранятся в папке NEXORA на этом ПК.",
                  "ОТКРЫТЬ БИБЛИОТЕКУ", lambda: os.startfile(str(APK_DIR)))
        self.card(cards, "🌐  MINECRAFT",
                  "Официальная информация об игре и вариантах установки.",
                  "ОТКРЫТЬ САЙТ", lambda: __import__("webbrowser").open("https://www.minecraft.net/"))
        self.log = tk.Text(self.root, height=7, bg="#091522", fg=MUTED, insertbackground=WHITE,
                           relief="flat", font=("Consolas", 9), wrap="word")
        self.log.pack(fill="both", expand=True, padx=28, pady=(4, 20))
        self.write_log("NEXORA 0.3.2 готова. Настройки сохраняются автоматически.")

    def button(self, parent, label, command, bg="#1A3048", fg=WHITE):
        button = tk.Button(parent, text=label, command=command, bg=bg, fg=fg, relief="flat",
                           activebackground=BLUE, activeforeground="#071321",
                           font=("Segoe UI", 10, "bold"), padx=15, pady=12, cursor="hand2")
        button.pack(side="left", padx=4)
        return button

    def card(self, parent, title, description, label, command):
        box = tk.Frame(parent, bg=PANEL, highlightbackground="#29435D", highlightthickness=1)
        box.pack(side="left", fill="both", expand=True, padx=5)
        tk.Label(box, text=title, fg=WHITE, bg=PANEL, font=("Segoe UI", 11, "bold")).pack(anchor="w", padx=14, pady=(14, 8))
        tk.Label(box, text=description, fg=MUTED, bg=PANEL, wraplength=250, justify="left").pack(anchor="w", padx=14)
        self.button(box, label, command).pack_configure(pady=12)

    def write_log(self, message):
        self.log.configure(state="normal"); self.log.insert("end", str(message) + "\n")
        self.log.see("end"); self.log.configure(state="disabled")

    def update_apk_label(self):
        if self.apk_path and self.apk_path.is_file():
            self.apk_label.configure(text=f"APK: {self.apk_path.name}  •  {self.apk_path.stat().st_size / 1048576:.1f} MB")
        else:
            self.apk_label.configure(text="APK: не выбран")

    def import_apk(self):
        selected = filedialog.askopenfilename(title="Выбери Android APK", filetypes=[("Android APK", "*.apk")])
        if not selected: return
        src = Path(selected); dest = APK_DIR / src.name
        try:
            if src.resolve() != dest.resolve(): shutil.copy2(src, dest)
            self.apk_path = dest; self.save_settings(); self.update_apk_label()
            self.write_log(f"APK сохранён в библиотеке: {dest}")
        except Exception as exc:
            messagebox.showerror(APP, f"Не удалось сохранить APK: {exc}")

    def set_status(self, text, color=BLUE):
        self.root.after(0, lambda: self.status.configure(text=text, fg=color))

    def download_file(self, url, target):
        target = Path(target); target.parent.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(url, headers={"User-Agent": "NEXORA-BEDROCK-PC/0.3.2"})
        with urllib.request.urlopen(req, timeout=60) as response, target.open("wb") as out:
            shutil.copyfileobj(response, out)

    def ensure_java(self):
        java = java_executable()
        if java:
            os.environ["JAVA_HOME"] = str(java.parent.parent)
            return java
        self.write_log("Загружаем Java Runtime 17…")
        archive = DATA / "nexora-java17.zip"
        self.download_file("https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jre/hotspot/normal/eclipse", archive)
        target = DATA / "java-runtime"
        if target.exists():
            shutil.rmtree(target)
        target.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(archive) as zf:
            zf.extractall(target)
        archive.unlink(missing_ok=True)
        java = next(target.rglob("java.exe"), None)
        if not java:
            raise RuntimeError("Java Runtime скачан, но java.exe не найден.")
        os.environ["JAVA_HOME"] = str(java.parent.parent)
        return java

    def bootstrap_android_tools(self):
        self.sdk_root.mkdir(parents=True, exist_ok=True)
        tools = find_sdk_tool(self.sdk_root, "sdkmanager")
        if tools: return tools
        self.write_log("Загружаем официальные Android Command-line Tools…")
        archive = DATA / "commandlinetools-win.zip"
        self.download_file("https://dl.google.com/android/repository/commandlinetools-win-15859902_latest.zip", archive)
        stage = DATA / "cmdline-tools-stage"
        if stage.exists(): shutil.rmtree(stage)
        stage.mkdir(parents=True)
        with zipfile.ZipFile(archive) as zf: zf.extractall(stage)
        source = stage / "cmdline-tools"
        target = self.sdk_root / "cmdline-tools" / "latest"
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists(): shutil.rmtree(target)
        shutil.move(str(source), str(target))
        archive.unlink(missing_ok=True)
        tools = find_sdk_tool(self.sdk_root, "sdkmanager")
        if not tools: raise RuntimeError("Не удалось установить Android Command-line Tools.")
        return tools

    def prepare_runtime(self):
        if self.runtime_busy: return
        if not messagebox.askyesno(APP, "NEXORA загрузит Android Emulator, Platform Tools и образ Android 15 с Google Play. Понадобится несколько ГБ и аппаратная виртуализация. Продолжить?"):
            return
        self.runtime_busy = True
        threading.Thread(target=self.runtime_worker, daemon=True).start()

    def runtime_worker(self):
        try:
            self.set_status("ГОТОВИМ ANDROID-СРЕДУ…")
            sdkmanager = self.bootstrap_android_tools()
            java = self.ensure_java()
            os.environ["JAVA_HOME"] = str(java.parent.parent)
            os.environ["ANDROID_HOME"] = str(self.sdk_root)
            os.environ["ANDROID_SDK_ROOT"] = str(self.sdk_root)
            # sdkmanager.bat is invoked through cmd.exe with one correctly quoted command line.
            self.write_log("Принимаем лицензии Android SDK…")
            licenses = run_batch(sdkmanager, self.sdk_root, ["--licenses"], timeout=900, input_text="y\n" * 100)
            license_output = (licenses.stdout or "") + "\n" + (licenses.stderr or "")
            self.root.after(0, lambda out=license_output[-1800:]: self.write_log(out))
            if licenses.returncode:
                raise RuntimeError("Android SDK не принял лицензии (код " + str(licenses.returncode) + "):\n" + license_output[-2500:])
            if "licenses not accepted" in license_output.lower() and "all sdk package licenses accepted" not in license_output.lower():
                raise RuntimeError("SDK завершил проверку, но не подтвердил принятие лицензий.\n" + license_output[-2500:])
            result = run_batch(sdkmanager, self.sdk_root, ["--install", *SDK_PACKAGES], timeout=3600)
            if result.returncode:
                raise RuntimeError("Установка Android SDK завершилась ошибкой:\n" + (result.stderr or result.stdout)[-3000:])
            emulator = self.sdk_root / "emulator" / "emulator.exe"
            adb = self.sdk_root / "platform-tools" / "adb.exe"
            if not emulator.is_file() or not adb.is_file():
                raise RuntimeError("SDK загрузился не полностью: не найдены emulator.exe или adb.exe.")
            self.adb = adb; self.save_settings()
            avds = subprocess.run([str(emulator), "-list-avds"], capture_output=True, text=True, encoding="utf-8", errors="replace")
            if AVD_NAME not in avds.stdout.splitlines():
                avdmanager = find_sdk_tool(self.sdk_root, "avdmanager")
                if not avdmanager:
                    raise RuntimeError("Не найден avdmanager в Android SDK.")
                create = run_batch(avdmanager, self.sdk_root,
                    ["create", "avd", "-n", AVD_NAME, "-k", SYSTEM_IMAGE, "-d", "pixel_6"], timeout=300)
                if create.returncode: raise RuntimeError("Не удалось создать виртуальное устройство:\n" + create.stderr[-2000:])
            subprocess.Popen([str(emulator), "-avd", AVD_NAME, "-gpu", "auto"],
                             creationflags=getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0))
            self.set_status("● ANDROID-СРЕДА ГОТОВА", GREEN)
            self.root.after(0, lambda: self.write_log("Android Emulator запущен. Дождись загрузки Android и нажми «Проверить»."))
        except Exception as exc:
            self.set_status("НЕ УДАЛОСЬ ПОДГОТОВИТЬ ANDROID", "#FFB86B")
            self.root.after(0, lambda e=str(exc): self.write_log("Ошибка подготовки Android: " + e))
            self.root.after(0, lambda e=str(exc): messagebox.showerror(APP, e))
        finally:
            self.runtime_busy = False

    def refresh(self):
        self.adb = find_adb()
        if self.adb:
            try:
                result = subprocess.run([str(self.adb), "devices"], capture_output=True, text=True,
                                        encoding="utf-8", errors="replace", timeout=20)
                count = sum(1 for line in result.stdout.splitlines() if "\tdevice" in line)
                self.status.configure(text=f"● ADB НАЙДЕН • УСТРОЙСТВ: {count}", fg=GREEN if count else BLUE)
            except Exception:
                self.status.configure(text="ADB найден, но не отвечает", fg="#FFB86B")
        else:
            self.status.configure(text="● ANDROID-ЭМУЛЯТОР / ADB НЕ НАЙДЕН", fg="#FFB86B")
        self.update_apk_label(); self.save_settings()

    def install_and_play(self):
        if not self.apk_path or not self.apk_path.is_file():
            messagebox.showwarning(APP, "Сначала выбери APK-файл."); return
        if not self.adb:
            if messagebox.askyesno(APP, "Android-среда ещё не подготовлена. Начать настройку?"):
                self.prepare_runtime()
            return
        try:
            devices = subprocess.run([str(self.adb), "devices"], capture_output=True, text=True, encoding="utf-8", errors="replace").stdout
            serial = next((line.split()[0] for line in devices.splitlines() if "\tdevice" in line), None)
            if not serial: raise RuntimeError("Эмулятор не запущен или не подключён к ADB. Нажми «Проверить» после запуска.")
            result = subprocess.run([str(self.adb), "-s", serial, "install", "-r", str(self.apk_path)],
                                    capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=600)
            if result.returncode or "Success" not in result.stdout:
                raise RuntimeError("Установка APK завершилась ошибкой:\n" + (result.stderr or result.stdout)[-2000:])
            launch = subprocess.run([str(self.adb), "-s", serial, "shell", "monkey", "-p",
                                     "com.mojang.minecraftpe", "-c", "android.intent.category.LAUNCHER", "1"],
                                    capture_output=True, text=True, encoding="utf-8", errors="replace")
            if launch.returncode: raise RuntimeError("APK установлен, но не удалось запустить Minecraft:\n" + launch.stderr)
            self.status.configure(text="● APK УСТАНОВЛЕН И ЗАПУЩЕН", fg=GREEN)
            self.write_log("Запуск отправлен в Android Emulator.")
        except Exception as exc:
            messagebox.showerror(APP, str(exc)); self.write_log("Ошибка: " + str(exc))

if __name__ == "__main__":
    root = tk.Tk()
    Nexora(root)
    root.mainloop()
