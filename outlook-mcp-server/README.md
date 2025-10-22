# Outlook MCP Server

PlaywrightとMCPを使用してOutlook カレンダーと連携するためのMCPサーバーです。

## 特徴

- **簡単な認証**: 通常のOutlookログインだけでOK（Graph API不要）
- **PlayWright自動化**: Web版Outlookを自動操作
- **セッション永続化**: 一度ログインすれば状態を保存
- **MCP標準**: Model Context Protocolでツールを提供

## セットアップ

### 1. 依存関係のインストール

```bash
cd outlook-mcp-server
npm install
```

### 2. Playwrightブラウザのインストール

```bash
npx playwright install chromium
```

### 3. ビルド

```bash
npm run build
```

## 使い方

### スタンドアロンで実行（テスト用）

```bash
npm start
```

初回実行時は、ブラウザウィンドウが開くのでOutlookにログインしてください。
ログイン情報は `browser-state/` に保存され、次回以降は自動的に使用されます。

### Claude Code で使用

`.claude/mcp_settings.json` に以下を追加:

```json
{
  "mcpServers": {
    "outlook-calendar": {
      "command": "node",
      "args": ["/path/to/outlook-mcp-server/dist/index.js"],
      "env": {
        "HEADLESS": "true",
        "BROWSER_STATE_DIR": "./browser-state"
      }
    }
  }
}
```

## 提供するツール

### 1. `outlook_get_events`

指定期間の予定を取得

```json
{
  "startDate": "2025-10-22",
  "endDate": "2025-10-29"
}
```

### 2. `outlook_create_event`

新しい予定を作成

```json
{
  "title": "会議",
  "date": "2025-10-22",
  "startTime": "10:00",
  "endTime": "11:00",
  "location": "会議室A",
  "description": "プロジェクト会議",
  "category": "work"
}
```

### 3. `outlook_update_event`

既存の予定を更新

```json
{
  "eventId": "xxx",
  "updates": {
    "title": "新しいタイトル",
    "location": "オンライン"
  }
}
```

### 4. `outlook_delete_event`

予定を削除

```json
{
  "eventId": "xxx"
}
```

### 5. `outlook_check_auth`

ログイン状態を確認

```json
{}
```

## 環境変数

- `HEADLESS`: ヘッドレスモードで実行（デフォルト: `true`）
- `BROWSER_STATE_DIR`: ブラウザ状態の保存先（デフォルト: `./browser-state`）

## トラブルシューティング

### ログインできない

```bash
# 保存済みの認証状態をリセット
rm -rf browser-state/
```

### ブラウザが起動しない

ヘッドレスモードを無効化してデバッグ:

```bash
HEADLESS=false npm start
```

## 注意事項

1. **DOM構造依存**: OutlookのUI変更により動作しなくなる可能性があります
2. **レート制限**: 頻繁なアクセスは避けてください
3. **セキュリティ**: `browser-state/` にはログイン情報が含まれるため、適切に管理してください

## 同期スクリプト

ローカルのJSONファイルとOutlookを同期するスクリプトも提供しています。

```bash
node sync.js --import events.json
node sync.js --export events.json
```

詳細は `sync.js` のドキュメントを参照してください。

## ライセンス

MIT
