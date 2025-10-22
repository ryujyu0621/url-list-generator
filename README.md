# Outlook Calendar App

Outlookカレンダーと連携できるシンプルな予定表アプリケーションです。

## プロジェクト構成

```
.
├── outlook-calendar.html      # シンプルな予定表アプリ（1ファイル完結）
└── outlook-mcp-server/        # Outlook連携用MCPサーバー
    ├── src/                   # TypeScriptソースコード
    ├── sync.js                # 同期スクリプト
    └── README.md              # MCPサーバーのドキュメント
```

## 🚀 クイックスタート

### 1. シンプル版（Outlook連携なし）

ブラウザで `outlook-calendar.html` を開くだけで使用できます：

```bash
open outlook-calendar.html
```

**機能:**
- ✅ 月表示カレンダー
- ✅ 予定の作成・編集・削除
- ✅ カテゴリー分類（仕事・プライベート・重要）
- ✅ LocalStorage自動保存
- ✅ JSONエクスポート/インポート

### 2. Outlook連携版

MCPサーバーを使用してOutlookカレンダーと同期できます。

#### セットアップ

```bash
# 1. MCPサーバーのディレクトリに移動
cd outlook-mcp-server

# 2. 依存関係をインストール
npm install

# 3. Playwrightブラウザをインストール
npx playwright install chromium

# 4. ビルド
npm run build
```

#### 使い方

##### 方法A: 同期スクリプトを使用

```bash
# Outlookからエクスポート
node sync.js --export ../calendar-events.json

# Outlookにインポート
node sync.js --import ../calendar-events.json
```

フローの例：
1. ブラウザアプリで予定を作成・編集
2. 「JSONエクスポート」でファイル保存
3. `node sync.js --import calendar-events-2025-10-22.json`
4. Outlookカレンダーに予定が追加される

逆方向：
1. Outlookで予定を作成・編集
2. `node sync.js --export calendar-events.json`
3. ブラウザアプリで「JSONインポート」して読み込み

##### 方法B: Claude Code で使用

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

Claude Code から以下のツールが使用可能になります：
- `outlook_get_events` - 予定取得
- `outlook_create_event` - 予定作成
- `outlook_update_event` - 予定更新
- `outlook_delete_event` - 予定削除
- `outlook_check_auth` - 認証状態確認

## 📊 データフォーマット

JSONファイルのフォーマット：

```json
{
  "version": "1.0",
  "exportDate": "2025-10-22T10:00:00.000Z",
  "events": [
    {
      "id": "unique-id",
      "title": "会議",
      "date": "2025-10-22",
      "startTime": "10:00",
      "endTime": "11:00",
      "location": "会議室A",
      "description": "プロジェクト進捗会議",
      "category": "work",
      "createdAt": "2025-10-20T10:00:00.000Z",
      "updatedAt": "2025-10-21T15:30:00.000Z"
    }
  ]
}
```

## 🔧 技術スタック

### フロントエンド
- HTML5 / CSS3 / Vanilla JavaScript
- LocalStorage API
- レスポンシブデザイン

### MCPサーバー
- Node.js + TypeScript
- Playwright（ブラウザ自動化）
- MCP SDK（Model Context Protocol）

## 🌟 特徴

### シンプルさ
- **1ファイル完結**: HTMLファイル1つで動作
- **インストール不要**: ブラウザだけで使用可能
- **オフライン動作**: インターネット接続不要

### Outlook連携
- **簡単な認証**: 通常のOutlookログイン（Graph API不要）
- **双方向同期**: ローカル ⇄ Outlook
- **セッション保存**: 一度ログインすれば状態を保持

### 拡張性
- **MCP標準**: 他のツールとも統合可能
- **JSONベース**: データの移行・バックアップが簡単
- **オープンソース**: カスタマイズ自由

## 📝 開発

### MCPサーバーの開発

```bash
cd outlook-mcp-server

# 開発モード（ウォッチモード）
npm run dev

# ビルド
npm run build

# 起動
npm start
```

### デバッグ

ヘッドレスモードを無効化してブラウザの動作を確認：

```bash
HEADLESS=false npm start
```

## 🔐 セキュリティ

- **ローカル保存**: データはブラウザのLocalStorageに保存
- **認証情報**: `browser-state/` に保存（.gitignoreに追加済み）
- **通信**: Outlook連携時はHTTPSで通信

**注意**: `browser-state/` ディレクトリには認証情報が含まれるため、共有しないでください。

## 📄 ライセンス

MIT

## 🤝 貢献

Issue、Pull Requestを歓迎します！

## 📚 詳細ドキュメント

- [MCPサーバーのドキュメント](outlook-mcp-server/README.md)
- [同期スクリプトの使い方](outlook-mcp-server/sync.js)

## ⚠️ 注意事項

1. **DOM構造依存**: OutlookのUI変更により動作しなくなる可能性があります
2. **レート制限**: 頻繁なOutlookアクセスは避けてください
3. **セレクター更新**: Outlookの更新時にセレクターの調整が必要な場合があります

## 🔄 ロードマップ

- [ ] 週表示・日表示モード
- [ ] 繰り返し予定のサポート
- [ ] リマインダー機能
- [ ] iCalendar (.ics) 形式のサポート
- [ ] リアルタイム同期
- [ ] 複数カレンダーのサポート
