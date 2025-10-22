import { chromium, Browser, BrowserContext, Page } from 'playwright';
import * as fs from 'fs/promises';
import * as path from 'path';

export class AuthManager {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private stateDir: string;
  private statePath: string;

  constructor(stateDir: string = './browser-state') {
    this.stateDir = stateDir;
    this.statePath = path.join(stateDir, 'auth-state.json');
  }

  /**
   * ブラウザを初期化し、保存済みの認証状態があれば復元する
   */
  async initialize(headless: boolean = true): Promise<Page> {
    // ブラウザを起動
    this.browser = await chromium.launch({
      headless: headless,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    // 保存済みの認証状態があれば復元
    const hasState = await this.hasAuthState();

    if (hasState) {
      console.log('復元: 保存済みの認証状態を使用します');
      this.context = await this.browser.newContext({
        storageState: this.statePath
      });
    } else {
      console.log('新規: ブラウザコンテキストを作成します');
      this.context = await this.browser.newContext();
    }

    this.page = await this.context.newPage();
    return this.page;
  }

  /**
   * Outlookにログインする（必要な場合のみ）
   */
  async login(): Promise<void> {
    if (!this.page) {
      throw new Error('ページが初期化されていません');
    }

    console.log('Outlook カレンダーページに移動中...');
    await this.page.goto('https://outlook.office.com/calendar', {
      waitUntil: 'networkidle'
    });

    // ログイン済みかチェック
    const isLoggedIn = await this.checkIfLoggedIn();

    if (!isLoggedIn) {
      console.log('ログインが必要です。ブラウザでログインしてください...');
      console.log('ログイン完了後、カレンダーページが表示されるまでお待ちください');

      // ユーザーがログインするまで待機
      await this.page.waitForURL('**/calendar/**', {
        timeout: 300000 // 5分のタイムアウト
      });

      console.log('ログイン成功！認証状態を保存します');
      await this.saveAuthState();
    } else {
      console.log('既にログイン済みです');
    }
  }

  /**
   * ログイン状態をチェック
   */
  private async checkIfLoggedIn(): Promise<boolean> {
    if (!this.page) return false;

    try {
      // カレンダーUIの要素が存在するかチェック
      const calendarElement = await this.page.$('[data-app-section="Calendar"]');
      return calendarElement !== null;
    } catch {
      return false;
    }
  }

  /**
   * 認証状態を保存
   */
  async saveAuthState(): Promise<void> {
    if (!this.context) {
      throw new Error('コンテキストが初期化されていません');
    }

    // ディレクトリが存在しない場合は作成
    await fs.mkdir(this.stateDir, { recursive: true });

    // 認証状態を保存
    await this.context.storageState({ path: this.statePath });
    console.log(`認証状態を保存しました: ${this.statePath}`);
  }

  /**
   * 保存済みの認証状態があるかチェック
   */
  private async hasAuthState(): Promise<boolean> {
    try {
      await fs.access(this.statePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 現在のページを取得
   */
  getPage(): Page {
    if (!this.page) {
      throw new Error('ページが初期化されていません');
    }
    return this.page;
  }

  /**
   * カレンダーページに移動（既にいない場合）
   */
  async navigateToCalendar(): Promise<void> {
    if (!this.page) {
      throw new Error('ページが初期化されていません');
    }

    const currentUrl = this.page.url();
    if (!currentUrl.includes('/calendar')) {
      await this.page.goto('https://outlook.office.com/calendar', {
        waitUntil: 'networkidle'
      });
    }
  }

  /**
   * クリーンアップ（ブラウザを閉じる）
   */
  async close(): Promise<void> {
    if (this.page) {
      await this.page.close();
      this.page = null;
    }
    if (this.context) {
      await this.context.close();
      this.context = null;
    }
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  /**
   * 認証状態をリセット（再ログインが必要な場合）
   */
  async resetAuthState(): Promise<void> {
    try {
      await fs.unlink(this.statePath);
      console.log('認証状態をリセットしました');
    } catch (error) {
      console.log('認証状態ファイルが見つかりません');
    }
  }
}
