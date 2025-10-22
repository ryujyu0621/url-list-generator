import { Page } from 'playwright';
import { AuthManager } from './auth-manager.js';

export interface OutlookEvent {
  id: string;
  title: string;
  date: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  description?: string;
  category?: string;
}

export class OutlookClient {
  private authManager: AuthManager;
  private page: Page | null = null;

  constructor(stateDir: string = './browser-state') {
    this.authManager = new AuthManager(stateDir);
  }

  /**
   * クライアントを初期化
   */
  async initialize(headless: boolean = true): Promise<void> {
    this.page = await this.authManager.initialize(headless);
    await this.authManager.login();
  }

  /**
   * 指定期間の予定を取得
   */
  async getEvents(startDate: string, endDate: string): Promise<OutlookEvent[]> {
    if (!this.page) {
      throw new Error('クライアントが初期化されていません');
    }

    await this.authManager.navigateToCalendar();

    // カレンダーが読み込まれるまで待機
    await this.page.waitForSelector('[role="main"]', { timeout: 10000 });
    await this.page.waitForTimeout(2000); // カレンダーのレンダリングを待つ

    console.log(`予定を取得中: ${startDate} から ${endDate}`);

    // Outlookのカレンダー要素から予定を抽出
    const events = await this.page.evaluate(() => {
      const eventElements = document.querySelectorAll('[data-event-id]');
      const extractedEvents: any[] = [];

      eventElements.forEach((el) => {
        try {
          const eventId = el.getAttribute('data-event-id');
          const titleEl = el.querySelector('[data-content="subject"]');
          const timeEl = el.querySelector('[data-content="time"]');
          const locationEl = el.querySelector('[data-content="location"]');

          if (eventId && titleEl) {
            extractedEvents.push({
              id: eventId,
              title: titleEl.textContent?.trim() || '',
              time: timeEl?.textContent?.trim() || '',
              location: locationEl?.textContent?.trim() || ''
            });
          }
        } catch (e) {
          console.error('予定の抽出エラー:', e);
        }
      });

      return extractedEvents;
    });

    console.log(`${events.length}件の予定を取得しました`);

    // データ形式を変換
    return events.map((e: any) => this.parseEvent(e));
  }

  /**
   * 新しい予定を作成
   */
  async createEvent(event: Omit<OutlookEvent, 'id'>): Promise<OutlookEvent> {
    if (!this.page) {
      throw new Error('クライアントが初期化されていません');
    }

    await this.authManager.navigateToCalendar();

    console.log('新しい予定を作成中:', event.title);

    // 「新しいイベント」ボタンをクリック
    await this.page.click('[aria-label*="新しいイベント"], [aria-label*="New event"]');
    await this.page.waitForTimeout(1000);

    // タイトルを入力
    const titleInput = await this.page.waitForSelector('input[aria-label*="件名"], input[aria-label*="Title"]');
    await titleInput.fill(event.title);

    // 日付を設定
    if (event.date) {
      const dateInput = await this.page.$('input[type="date"], input[aria-label*="開始日"]');
      if (dateInput) {
        await dateInput.fill(event.date);
      }
    }

    // 開始時刻を設定
    if (event.startTime) {
      const startTimeInput = await this.page.$('input[aria-label*="開始時刻"], input[aria-label*="Start time"]');
      if (startTimeInput) {
        await startTimeInput.fill(event.startTime);
      }
    }

    // 終了時刻を設定
    if (event.endTime) {
      const endTimeInput = await this.page.$('input[aria-label*="終了時刻"], input[aria-label*="End time"]');
      if (endTimeInput) {
        await endTimeInput.fill(event.endTime);
      }
    }

    // 場所を設定
    if (event.location) {
      const locationInput = await this.page.$('input[aria-label*="場所"], input[aria-label*="Location"]');
      if (locationInput) {
        await locationInput.fill(event.location);
      }
    }

    // 説明を設定
    if (event.description) {
      const descInput = await this.page.$('textarea[aria-label*="説明"], div[aria-label*="Description"]');
      if (descInput) {
        await descInput.fill(event.description);
      }
    }

    // 保存ボタンをクリック
    await this.page.click('button[aria-label*="保存"], button[aria-label*="Save"]');
    await this.page.waitForTimeout(2000);

    console.log('予定を作成しました:', event.title);

    // 作成された予定のIDを生成（実際のIDは取得が難しいため、仮のIDを生成）
    const createdEvent: OutlookEvent = {
      id: this.generateTempId(),
      ...event
    };

    return createdEvent;
  }

  /**
   * 予定を更新
   */
  async updateEvent(eventId: string, updates: Partial<OutlookEvent>): Promise<OutlookEvent> {
    if (!this.page) {
      throw new Error('クライアントが初期化されていません');
    }

    await this.authManager.navigateToCalendar();

    console.log('予定を更新中:', eventId);

    // 予定をクリックして開く
    const eventElement = await this.page.$(`[data-event-id="${eventId}"]`);
    if (!eventElement) {
      throw new Error(`予定が見つかりません: ${eventId}`);
    }

    await eventElement.click();
    await this.page.waitForTimeout(1000);

    // 編集ボタンをクリック
    await this.page.click('button[aria-label*="編集"], button[aria-label*="Edit"]');
    await this.page.waitForTimeout(1000);

    // フィールドを更新
    if (updates.title) {
      const titleInput = await this.page.$('input[aria-label*="件名"], input[aria-label*="Title"]');
      if (titleInput) {
        await titleInput.fill(updates.title);
      }
    }

    if (updates.location) {
      const locationInput = await this.page.$('input[aria-label*="場所"], input[aria-label*="Location"]');
      if (locationInput) {
        await locationInput.fill(updates.location);
      }
    }

    if (updates.description) {
      const descInput = await this.page.$('textarea[aria-label*="説明"], div[aria-label*="Description"]');
      if (descInput) {
        await descInput.fill(updates.description);
      }
    }

    // 保存
    await this.page.click('button[aria-label*="保存"], button[aria-label*="Save"]');
    await this.page.waitForTimeout(2000);

    console.log('予定を更新しました:', eventId);

    return { id: eventId, ...updates } as OutlookEvent;
  }

  /**
   * 予定を削除
   */
  async deleteEvent(eventId: string): Promise<void> {
    if (!this.page) {
      throw new Error('クライアントが初期化されていません');
    }

    await this.authManager.navigateToCalendar();

    console.log('予定を削除中:', eventId);

    // 予定をクリックして開く
    const eventElement = await this.page.$(`[data-event-id="${eventId}"]`);
    if (!eventElement) {
      throw new Error(`予定が見つかりません: ${eventId}`);
    }

    await eventElement.click();
    await this.page.waitForTimeout(1000);

    // 削除ボタンをクリック
    await this.page.click('button[aria-label*="削除"], button[aria-label*="Delete"]');
    await this.page.waitForTimeout(500);

    // 確認ダイアログで削除を確定
    const confirmButton = await this.page.$('button[aria-label*="削除"], button:has-text("削除")');
    if (confirmButton) {
      await confirmButton.click();
    }

    await this.page.waitForTimeout(2000);

    console.log('予定を削除しました:', eventId);
  }

  /**
   * 認証状態をチェック
   */
  async checkAuth(): Promise<{ isAuthenticated: boolean; message: string }> {
    try {
      if (!this.page) {
        return { isAuthenticated: false, message: 'クライアントが初期化されていません' };
      }

      await this.authManager.navigateToCalendar();
      const url = this.page.url();

      if (url.includes('/calendar')) {
        return { isAuthenticated: true, message: 'Outlookにログイン済みです' };
      } else {
        return { isAuthenticated: false, message: 'Outlookにログインしていません' };
      }
    } catch (error) {
      return { isAuthenticated: false, message: `エラー: ${error}` };
    }
  }

  /**
   * クライアントをクローズ
   */
  async close(): Promise<void> {
    await this.authManager.close();
    this.page = null;
  }

  /**
   * イベントデータをパース
   */
  private parseEvent(rawEvent: any): OutlookEvent {
    // 時間をパース（例: "10:00 AM - 11:00 AM"）
    let startTime = '';
    let endTime = '';

    if (rawEvent.time) {
      const timeParts = rawEvent.time.split('-');
      if (timeParts.length === 2) {
        startTime = timeParts[0].trim();
        endTime = timeParts[1].trim();
      }
    }

    return {
      id: rawEvent.id,
      title: rawEvent.title,
      date: '', // 日付は別途取得が必要
      startTime,
      endTime,
      location: rawEvent.location,
      description: '',
      category: 'work'
    };
  }

  /**
   * 一時的なIDを生成
   */
  private generateTempId(): string {
    return `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}
