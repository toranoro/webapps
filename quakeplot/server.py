import http.server
import socket
import socketserver
import webbrowser
import os
import sys

# WindowsコンソールでのUnicodeEncodeError防止
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

PORT = 8080

def get_local_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('8.8.8.8', 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return '127.0.0.1'

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    os.chdir(script_dir)

    ip = get_local_ip()

    print("=" * 64)
    print("  QuakePlot - 地震情報プロット＆リアルタイムモニター")
    print("=" * 64)
    print()
    print(" [パソコンで開く場合]")
    print(f"   http://localhost:{PORT}")
    print()
    print(" [Androidタブレット・スマホで開く場合 (同一Wi-Fi)]")
    print(f"   http://{ip}:{PORT}")
    print()
    print("   ★ タブレットで全画面（タブ・URLバーなし）にする手順:")
    print("     1. タブレットの Chrome で上記のアドレスを開きます。")
    print("     2. 画面上の [アプリ追加] ボタンを押すか、")
    print("        Chrome右上のメニュー(︙)から「アプリをインストール」を選択。")
    print("     3. ホーム画面のアイコンから起動すると、URLバーやタブが消え、")
    print("        完全な【全画面アプリ】として起動できます！")
    print("     4. 画面上の [常時点灯] を押すと、画面の自動スリープも防止できます。")
    print()
    print("=" * 64)
    print(f" ポート {PORT} で待機中... (終了は Ctrl + C)")
    print("=" * 64)
    print()

    # パソコンの既定ブラウザを開く
    webbrowser.open(f"http://localhost:{PORT}")

    # HTTPサーバー起動
    Handler = http.server.SimpleHTTPRequestHandler
    # アドレス再利用を許可
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("", PORT), Handler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nサーバーを停止しました。")
            sys.exit(0)

if __name__ == '__main__':
    main()
