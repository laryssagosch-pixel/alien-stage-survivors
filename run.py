"""Inicia o Alien Stage: Survivors (PHP + MySQL) e abre no navegador.
Uso: python run.py [porta]      (padrão: 8000)
Requisitos: PHP 8+ com a extensão pdo_mysql e um servidor MySQL/MariaDB ligado (WAMP, XAMPP, etc.).
"""
import glob, os, pathlib, shutil, socket, subprocess, sys, threading, time, webbrowser

BASE = pathlib.Path(__file__).resolve().parent
NECESSARIOS = ["index.html", "router.php", "css/style.css", "js/api.js", "js/game.js", "js/ui.js", "php/api.php", "php/config.php", "database/alienstage.sql"]


def porta_ocupada(p):
    with socket.socket() as s:
        s.settimeout(.4)
        return s.connect_ex(("127.0.0.1", p)) == 0


def achar_php():
    """PATH, variável PHP_BIN ou pastas comuns do WAMP/XAMPP/Laragon."""
    if os.environ.get("PHP_BIN") and pathlib.Path(os.environ["PHP_BIN"]).exists():
        return os.environ["PHP_BIN"]
    achado = shutil.which("php")
    if achado:
        return achado
    padroes = ["C:/wamp64/bin/php/php*/php.exe", "C:/wamp/bin/php/php*/php.exe", "C:/xampp/php/php.exe", "C:/laragon/bin/php/php*/php.exe"]
    for padrao in padroes:
        achados = sorted(glob.glob(padrao), reverse=True)
        if achados:
            return achados[0]
    return None


def checar_arquivos():
    faltando = [f for f in NECESSARIOS if not (BASE / f).exists()]
    if faltando:
        print("ERRO: arquivos faltando:", *faltando, sep="\n  - ")
        print("\nMantenha as subpastas css/, js/, php/ e database/ como no ZIP.")
        sys.exit(1)


def abrir_navegador(url):
    time.sleep(1.2)
    webbrowser.open(url)


if __name__ == "__main__":
    checar_arquivos()
    php = achar_php()
    if not php:
        print("PHP não encontrado. Instale o PHP 8+ (ou use o do WAMP/XAMPP) e coloque-o no PATH,")
        print("ou defina a variável PHP_BIN com o caminho do php.exe.")
        sys.exit(1)
    modulos = subprocess.run([php, "-m"], capture_output=True, text=True).stdout.lower()
    if "pdo_mysql" not in modulos:
        print(f"O PHP em {php} está sem a extensão pdo_mysql.")
        print("Abra o php.ini usado pelo PHP de linha de comando (veja abaixo), ative 'extension=pdo_mysql' (tire o ; da frente) e rode de novo:")
        subprocess.run([php, "--ini"])
        sys.exit(1)
    port = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 8000
    while porta_ocupada(port):
        print(f"Porta {port} já está em uso. Tentando {port + 1}...")
        port += 1
    url = f"http://localhost:{port}"
    env = dict(os.environ)
    if os.name != "nt":
        env.setdefault("PHP_CLI_SERVER_WORKERS", "4")
    print(f"Servidor PHP rodando em {url}  (Ctrl+C para parar). MySQL precisa estar ligado.")
    threading.Thread(target=abrir_navegador, args=(url,), daemon=True).start()
    try:
        subprocess.run([php, "-S", f"localhost:{port}", "-t", str(BASE), str(BASE / "router.php")], cwd=BASE, env=env)
    except KeyboardInterrupt:
        print("\nServidor encerrado.")
