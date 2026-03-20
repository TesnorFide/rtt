import { App } from 'obsidian';
export type Locale = 'en' | 'ru';

export interface Translations {
  [key: string]: string | Translations;
}

export class I18n {
  private static instance: I18n;
  private translations: Translations = {};
  private currentLocale: Locale = 'en';
  private fallbackLocale: Locale = 'en';

  private constructor() {}

  static getInstance(): I18n {
    if (!I18n.instance) {
      I18n.instance = new I18n();
    }
    return I18n.instance;
  }

  async loadTranslations(app: App, locale?: Locale): Promise<void> {
    if (!locale) {
      locale = this.detectLocale(app);
    }

    this.currentLocale = locale;

    try {
      const fallback = await this.loadLocaleFile(this.fallbackLocale);
      this.translations = { ...fallback };

      if (locale !== this.fallbackLocale) {
        const localeTranslations = await this.loadLocaleFile(locale);
        this.translations = { ...this.translations, ...localeTranslations };
      }
    } catch (e) {
      console.warn(`Failed to load translations for ${locale}, using fallback`, e);
      this.translations = await this.loadLocaleFile(this.fallbackLocale);
    }
  }

    private detectLocale(app: App): Locale {
        const htmlLang = document.documentElement.lang?.toLowerCase().trim() || '';
        if (htmlLang.startsWith('ru')) return 'ru';
        if (htmlLang.startsWith('en')) return 'en';
        
        const momentLocale = (window as any).moment?.locale?.()?.toLowerCase() || '';
        if (momentLocale.startsWith('ru')) return 'ru';
        
        const browserLang = navigator.language?.toLowerCase() || '';
        if (browserLang.startsWith('ru')) return 'ru';
        
        return 'en';
    }

    private async loadLocaleFile(locale: Locale): Promise<Translations> {
        try {
            if (locale === 'en') {
                const mod = await import('../locales/en.json');
                return mod.default;
            }
            if (locale === 'ru') {
                const mod = await import('../locales/ru.json');
                return mod.default;
            }
            const mod = await import('../locales/en.json');
            return mod.default;
        } catch (e) {
            console.warn(`Failed to load translations for ${locale}`, e);
            return {};
        }
    }

  t(key: string, params?: Record<string, string | number>): string {
    const keys = key.split('.');
    let result: any = this.translations;

    for (const k of keys) {
      if (result && typeof result === 'object' && k in result) {
        result = result[k];
      } else {
        return key;
      }
    }

    if (typeof result !== 'string') return key;

    if (params) {
      return result.replace(/{(\w+)}/g, (_, param) => 
        String(params[param] ?? `{${param}}`)
      );
    }

    return result;
  }

  getLocale(): Locale {
    return this.currentLocale;
  }

  getAllKeys(obj: Translations = this.translations, prefix = ''): string[] {
    let keys: string[] = [];
    for (const [k, v] of Object.entries(obj)) {
      const fullKey = prefix ? `${prefix}.${k}` : k;
      if (typeof v === 'object' && v !== null) {
        keys = keys.concat(this.getAllKeys(v, fullKey));
      } else {
        keys.push(fullKey);
      }
    }
    return keys;
  }
}

export const t = (key: string, params?: Record<string, string | number>): string => 
  I18n.getInstance().t(key, params);

export const getLocale = (): Locale => I18n.getInstance().getLocale();