#!/usr/bin/env node

/**
 * Outlook Calendar Sync Tool
 *
 * ローカルのJSONファイルとOutlookカレンダーを同期するツール
 *
 * 使い方:
 *   node sync.js --import events.json   # JSONからOutlookにインポート
 *   node sync.js --export events.json   # Outlookからエクスポート
 *   node sync.js --sync events.json     # 双方向同期
 */

import { OutlookClient } from './dist/outlook-client.js';
import * as fs from 'fs/promises';
import * as path from 'path';

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.log('使い方:');
    console.log('  node sync.js --import <file.json>  # JSONからOutlookにインポート');
    console.log('  node sync.js --export <file.json>  # Outlookからエクスポート');
    console.log('  node sync.js --sync <file.json>    # 双方向同期');
    process.exit(1);
  }

  const command = args[0];
  const filePath = args[1];

  // Outlookクライアントを初期化
  console.log('Outlookクライアントを初期化中...');
  const client = new OutlookClient();
  await client.initialize(false); // 初回はGUIで認証

  try {
    switch (command) {
      case '--import':
        await importToOutlook(client, filePath);
        break;
      case '--export':
        await exportFromOutlook(client, filePath);
        break;
      case '--sync':
        await syncBidirectional(client, filePath);
        break;
      default:
        console.error('不明なコマンド:', command);
        process.exit(1);
    }
  } finally {
    await client.close();
  }
}

/**
 * JSONファイルからOutlookにインポート
 */
async function importToOutlook(client, filePath) {
  console.log(`ファイルを読み込み中: ${filePath}`);
  const content = await fs.readFile(filePath, 'utf-8');
  const data = JSON.parse(content);

  if (!data.events || !Array.isArray(data.events)) {
    throw new Error('無効なJSONフォーマット。"events"配列が必要です');
  }

  console.log(`${data.events.length}件の予定をインポート中...`);

  for (const event of data.events) {
    try {
      console.log(`作成中: ${event.title}`);
      await client.createEvent({
        title: event.title,
        date: event.date,
        startTime: event.startTime,
        endTime: event.endTime,
        location: event.location,
        description: event.description,
        category: event.category
      });
    } catch (error) {
      console.error(`エラー: ${event.title}`, error.message);
    }
  }

  console.log('インポート完了！');
}

/**
 * OutlookからJSONファイルにエクスポート
 */
async function exportFromOutlook(client, filePath) {
  // 今月の予定を取得
  const now = new Date();
  const startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);

  const startDateStr = formatDate(startDate);
  const endDateStr = formatDate(endDate);

  console.log(`予定を取得中: ${startDateStr} ～ ${endDateStr}`);
  const events = await client.getEvents(startDateStr, endDateStr);

  const exportData = {
    version: '1.0',
    exportDate: new Date().toISOString(),
    events: events
  };

  console.log(`ファイルに保存中: ${filePath}`);
  await fs.writeFile(filePath, JSON.stringify(exportData, null, 2));

  console.log(`エクスポート完了！ ${events.length}件の予定を保存しました`);
}

/**
 * 双方向同期
 */
async function syncBidirectional(client, filePath) {
  console.log('双方向同期を開始...');

  // まずエクスポート
  await exportFromOutlook(client, filePath);

  // ローカルで変更があればインポート
  console.log('ローカルの変更をチェック中...');
  console.log('（この機能は今後実装予定）');
}

/**
 * 日付をフォーマット
 */
function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

main().catch((error) => {
  console.error('エラー:', error);
  process.exit(1);
});
