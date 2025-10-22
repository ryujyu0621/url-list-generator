#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from '@modelcontextprotocol/sdk/types.js';
import { OutlookClient, OutlookEvent } from './outlook-client.js';

// グローバルなOutlookクライアントインスタンス
let outlookClient: OutlookClient | null = null;

// MCP ツール定義
const TOOLS: Tool[] = [
  {
    name: 'outlook_get_events',
    description: '指定期間のOutlook予定を取得します',
    inputSchema: {
      type: 'object',
      properties: {
        startDate: {
          type: 'string',
          description: '開始日（YYYY-MM-DD形式）'
        },
        endDate: {
          type: 'string',
          description: '終了日（YYYY-MM-DD形式）'
        }
      },
      required: ['startDate', 'endDate']
    }
  },
  {
    name: 'outlook_create_event',
    description: '新しいOutlook予定を作成します',
    inputSchema: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: '予定のタイトル'
        },
        date: {
          type: 'string',
          description: '日付（YYYY-MM-DD形式）'
        },
        startTime: {
          type: 'string',
          description: '開始時刻（HH:MM形式）'
        },
        endTime: {
          type: 'string',
          description: '終了時刻（HH:MM形式）'
        },
        location: {
          type: 'string',
          description: '場所'
        },
        description: {
          type: 'string',
          description: '説明'
        },
        category: {
          type: 'string',
          description: 'カテゴリー（work, personal, importantなど）'
        }
      },
      required: ['title', 'date']
    }
  },
  {
    name: 'outlook_update_event',
    description: '既存のOutlook予定を更新します',
    inputSchema: {
      type: 'object',
      properties: {
        eventId: {
          type: 'string',
          description: '更新する予定のID'
        },
        updates: {
          type: 'object',
          description: '更新する内容',
          properties: {
            title: { type: 'string' },
            date: { type: 'string' },
            startTime: { type: 'string' },
            endTime: { type: 'string' },
            location: { type: 'string' },
            description: { type: 'string' },
            category: { type: 'string' }
          }
        }
      },
      required: ['eventId', 'updates']
    }
  },
  {
    name: 'outlook_delete_event',
    description: 'Outlook予定を削除します',
    inputSchema: {
      type: 'object',
      properties: {
        eventId: {
          type: 'string',
          description: '削除する予定のID'
        }
      },
      required: ['eventId']
    }
  },
  {
    name: 'outlook_check_auth',
    description: 'Outlookへのログイン状態を確認します',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  }
];

/**
 * Outlookクライアントを初期化
 */
async function initializeOutlookClient(): Promise<OutlookClient> {
  if (!outlookClient) {
    const headless = process.env.HEADLESS !== 'false';
    const stateDir = process.env.BROWSER_STATE_DIR || './browser-state';

    outlookClient = new OutlookClient(stateDir);
    await outlookClient.initialize(headless);
    console.error('Outlookクライアントを初期化しました');
  }
  return outlookClient;
}

/**
 * MCPサーバーを作成
 */
async function main() {
  console.error('Outlook MCP Server 起動中...');

  const server = new Server(
    {
      name: 'outlook-mcp-server',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // ツール一覧を返す
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return { tools: TOOLS };
  });

  // ツール実行
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      const client = await initializeOutlookClient();

      switch (name) {
        case 'outlook_get_events': {
          const { startDate, endDate } = args as { startDate: string; endDate: string };
          const events = await client.getEvents(startDate, endDate);
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(events, null, 2)
              }
            ]
          };
        }

        case 'outlook_create_event': {
          const eventData = args as Omit<OutlookEvent, 'id'>;
          const createdEvent = await client.createEvent(eventData);
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(createdEvent, null, 2)
              }
            ]
          };
        }

        case 'outlook_update_event': {
          const { eventId, updates } = args as { eventId: string; updates: Partial<OutlookEvent> };
          const updatedEvent = await client.updateEvent(eventId, updates);
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(updatedEvent, null, 2)
              }
            ]
          };
        }

        case 'outlook_delete_event': {
          const { eventId } = args as { eventId: string };
          await client.deleteEvent(eventId);
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify({ success: true, message: `予定 ${eventId} を削除しました` })
              }
            ]
          };
        }

        case 'outlook_check_auth': {
          const authStatus = await client.checkAuth();
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(authStatus, null, 2)
              }
            ]
          };
        }

        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ error: errorMessage })
          }
        ],
        isError: true
      };
    }
  });

  // トランスポートを作成して接続
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error('Outlook MCP Server が起動しました');

  // プロセス終了時のクリーンアップ
  process.on('SIGINT', async () => {
    console.error('シャットダウン中...');
    if (outlookClient) {
      await outlookClient.close();
    }
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.error('シャットダウン中...');
    if (outlookClient) {
      await outlookClient.close();
    }
    process.exit(0);
  });
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
