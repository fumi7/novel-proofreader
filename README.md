# スマホ推敲（試作）

Dropbox上の既存原稿フォルダをそのまま開き、スマホで構文色を見ながら推敲するための単一HTMLページです。

## できること

- Dropboxのフォルダをたどって `.txt` / `.text` / `.md` を開く
- 内蔵構文色の表示、`.msy` 構文ファイルの読み込み
- 段落タップで編集、反映、キャンセル、削除、1段階ずつの「戻す」
- 未保存下書きをブラウザ内に自動保存
- Dropboxへ上書き保存。保存時に `rev` を確認し、Dropbox側が更新されていたら上書きしない
- Shift_JIS原稿の読み込み（保存時はUTF-8になるため確認を出す）
- 検索、文字サイズ変更

## GitHub Pagesへの置き方

1. GitHubで公開リポジトリを作る（例: `novel-proofreader`）。
2. `index.html` と `.nojekyll` をリポジトリ直下へ入れる。このREADMEも入れてよい。
3. リポジトリの **Settings → Pages** で、公開元を **Deploy from a branch**、ブランチを `main`、フォルダを `/ (root)` にする。
4. 公開URLを開く。形は `https://ユーザー名.github.io/novel-proofreader/`。
5. Dropbox Developer Consoleで作ったアプリの **Settings → OAuth 2 → Redirect URIs** に、公開URLを末尾の `/` まで含めてそのまま追加する。
6. 公開ページでDropboxアプリの **App key** を入力して接続する。App secretは入力しない。

## Dropboxアプリ前提

- API type: **Scoped access**
- Access type: **Full Dropbox**（今の原稿フォルダをそのまま使うため）
- Permissions:
  - `files.metadata.read`
  - `files.content.read`
  - `files.content.write`
- 認証: OAuth 2.0 authorization code + PKCE
- 自分用なら開発ステータスのままでよい。

## 安全面

- 原稿、App secret、アクセストークンはリポジトリに入れない。
- App keyはページ利用者が入力し、そのブラウザの `localStorage` に保存する。
- Dropboxのリフレッシュトークンもそのブラウザの `localStorage` に保存する。共用端末では使わないこと。
- ページ自体は公開URLになるが、Dropbox原稿は接続した本人のアカウントからしか開けない。

## 既知の限界・未検証

- 実Dropboxアカウントでの認証、ファイル一覧、保存は未検証。
- 長編原稿では全段落を描画するため、端末によっては重くなる可能性がある。
- 端末から開いた原稿はDropboxへ直接保存できない。
- 競合時は安全のため保存を止める。差分マージはしない。
- 感情アークの印やグラフは入れていない。推敲専用の簡易ページとして切り分けている。
