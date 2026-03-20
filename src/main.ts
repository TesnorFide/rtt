import { App, Plugin, WorkspaceLeaf, Notice, TFile, MarkdownPostProcessorContext, PluginSettingTab, Setting, Menu, MenuItem, Editor, EventRef } from 'obsidian';
import { VIEW_TYPE_DND_MAP, VIEW_TYPE_DND_MAP_POPOUT, STYLE_ID } from './constants';
import { MapView } from './views/MapView';
import { MapPopoutView } from './views/MapPopoutView';
import { ContentPayload, MapData } from './types';
import { DnDTablePluginSettings, DEFAULT_SETTINGS } from './settings/DnDTableSettings';
import { PLUGIN_STYLES } from './styles/pluginStyles';

export default class DnDTablePlugin extends Plugin {
    settings: DnDTablePluginSettings;
    private fileMenuEvent: EventRef | null = null;
    private editorMenuEvent: EventRef | null = null;
    private currentPayload: ContentPayload | null = null;  // ← Текущий контент
    private screenLeaf: WorkspaceLeaf | null = null;   

    async onload() {
        console.log('Loading DnD Table Plugin');
        
        await this.loadSettings();
        this.addSettingTab(new DnDTableSettingTab(this.app, this));
        
        this.addCustomStyles();

        this.registerView(
            VIEW_TYPE_DND_MAP,
            (leaf: WorkspaceLeaf) => new MapView(leaf)
        );

        this.registerView(
            VIEW_TYPE_DND_MAP_POPOUT,
            (leaf: WorkspaceLeaf) => new MapPopoutView(leaf)
        );

        this.addCommand({
            id: 'open-dnd-map-control',
            name: 'Open Map Control Panel',
            callback: () => this.activateControlPanel()
        });

        this.addCommand({
            id: 'send-current-image-to-table',
            name: 'Send Active Image to Table',
            callback: () => this.sendActiveImage()
        });

        this.addRibbonIcon('map', 'Open DnD Map Control', () => {
            this.activateControlPanel();
        });

        // Глобальное контекстное меню для изображений
        this.registerDomEvent(document, 'contextmenu', (e: MouseEvent) => {
            this.onGlobalContextMenu(e);
        });

        // Регистрация меню файлов
        this.app.workspace.on('file-menu', (menu, file) => {
            if (file instanceof TFile) {
                this.extendFileMenu(menu, file);
            }
        });

        // Регистрация меню редактора
        this.app.workspace.on('editor-menu', (menu, editor, view) => {
            this.extendEditorMenu(menu, editor, view);
        });

       this.registerEvent(
            this.app.vault.on('modify', (file) => {
                if (file instanceof TFile) {  // ← Добавьте эту проверку
                    this.onVaultModify(file);
                }
            })
        );
    }

    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    }

    async saveSettings() {
        await this.saveData(this.settings);
    }

    addCustomStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = PLUGIN_STYLES; // ← Импорт из pluginStyles.ts
        document.head.appendChild(style);
    }

    async activateControlPanel() {
        const { workspace } = this.app;

        let leaf: WorkspaceLeaf | null = null;
        const leaves = workspace.getLeavesOfType(VIEW_TYPE_DND_MAP);

        if (leaves.length > 0) {
            leaf = leaves[0];
        } else {
            leaf = workspace.getRightLeaf(false);
        }

        if (leaf) {
            await leaf.setViewState({ type: VIEW_TYPE_DND_MAP, active: true });
            workspace.revealLeaf(leaf);
        }
    }

    getAPI() {
        return {
            sendNoteByPath: (path: string) => this.sendNoteByPath(path),
            sendMarkdown: (markdown: string, sourcePath: string) => this.sendMarkdown(markdown, sourcePath),
            sendImageByPath: (path: string) => this.sendImageByPath(path),
            sendPdfByPath: (path: string) => this.sendPdfByPath(path),
            getCurrentPayload: () => this.currentPayload,
            clearScreen: () => this.clearScreen()
        };
    }

    async onVaultModify(file: TFile) {
        if (!this.currentPayload) return;
        
        // Автообновление заметки
        if (this.currentPayload.kind === 'note' && file.path === this.currentPayload.path) {
            await this.renderCurrentPayload();
            return;
        }
        
        // Автообновление изображения
        if (this.currentPayload.kind === 'image' && 
            this.currentPayload.filePath && 
            file.path === this.currentPayload.filePath) {
            
            this.currentPayload.source = this.app.vault.getResourcePath(file);
            await this.renderCurrentPayload();
            return;
        }
        
        // Автообновление PDF
        if (this.currentPayload.kind === 'pdf' && 
            this.currentPayload.filePath && 
            file.path === this.currentPayload.filePath) {
            
            this.currentPayload.source = this.app.vault.getResourcePath(file);
            await this.renderCurrentPayload();
        }
    }

    async sendActiveImage() {
        const activeFile = this.app.workspace.getActiveFile();
        
        if (!activeFile) {
            new Notice('Нет активного файла!');
            return;
        }

        const extensions = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'];
        if (!extensions.includes(activeFile.extension)) {
            new Notice('Активный файл не является изображением.');
            return;
        }

        const resourcePath = this.app.vault.getResourcePath(activeFile);
        const mapViewLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DND_MAP);

        if (mapViewLeaves.length > 0) {
            mapViewLeaves.forEach((leaf: WorkspaceLeaf) => {
                const view = leaf.view as MapView;
                view.setMapFromNote(resourcePath);
            });
            new Notice('Карта отправлена!');
        } else {
            new Notice('Сначала откройте панель DnD Map Control!');
        }
    }

    // === МЕНЮ ФАЙЛОВ ===
    extendFileMenu(menu: Menu, file: TFile) {
        const ext = file.extension.toLowerCase();
        
        // Для markdown файлов
        if (ext === 'md') {
            menu.addItem((item: MenuItem) => {
                item.setTitle('📄 Отправить заметку на экран')
                    .setIcon('file-text')
                    .onClick(() => {
                        this.sendNoteByPath(file.path);
                    });
            });
            return;
        }
        
        // Для изображений
        if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) {
            menu.addItem((item: MenuItem) => {
                item.setTitle('🖼️ Отправить изображение на экран')
                    .setIcon('image')
                    .onClick(() => {
                        this.sendImageByPath(file.path);
                    });
            });
            return;
        }
        
        // Для PDF
        if (ext === 'pdf') {
            menu.addItem((item: MenuItem) => {
                item.setTitle('📕 Отправить PDF на экран')
                    .setIcon('file-text')
                    .onClick(() => {
                        this.sendPdfByPath(file.path);
                    });
            });
        }
    }

    // === МЕНЮ РЕДАКТОРА ===
    extendEditorMenu(menu: Menu, editor: Editor, view: any) {
        const file = view.file;
        if (!(file instanceof TFile)) return;
        
        // Всегда показываем "Отправить заметку"
        menu.addItem((item: MenuItem) => {
            item.setTitle('📄 Отправить заметку на экран')
                .setIcon('file-text')
                .onClick(() => {
                    this.sendNoteByPath(file.path);
                });
        });
        
        // Проверяем, стоит ли курсор на заголовке
        const cursorLine = editor.getCursor().line;
        const headings = this.app.metadataCache.getFileCache(file)?.headings ?? [];
        const headingAtCursor = headings.find(h => h.position.start.line === cursorLine);
        
        if (headingAtCursor) {
            // Если на заголовке — предлагаем отправить раздел
            menu.addItem((item: MenuItem) => {
                item.setTitle(`📑 Отправить раздел: ${headingAtCursor.heading}`)
                    .setIcon('heading')
                    .onClick(() => {
                        this.sendHeadingSection(file, headingAtCursor, headings);
                    });
            });
        } else {
            // Иначе — текущий абзац
            menu.addItem((item: MenuItem) => {
                item.setTitle('📝 Отправить абзац на экран')
                    .setIcon('pilcrow')
                    .onClick(() => {
                        const paragraph = this.extractCurrentParagraph(editor);
                        if (!paragraph.trim()) {
                            new Notice('Нечего отправить');
                            return;
                        }
                        this.sendMarkdown(paragraph, file.path);
                    });
            });
        }
    }

    onGlobalContextMenu(e: MouseEvent) {
        const target = e.target as Element;
        if (!target) return;

        // Ищем изображение под курсором
        const img = target.closest('img') as HTMLImageElement | null;
        if (!img) return;

        // Получаем src изображения
        const src = img.currentSrc || img.getAttribute('src') || '';
        if (!src) return;

        // Проверяем, что это изображение из хранилища
        const isVaultImage = src.startsWith('app://') || src.includes(this.app.vault.getName());
        if (!isVaultImage) return;

        // Показываем меню
        e.preventDefault();
        e.stopPropagation();

        const menu = new Menu();
        menu.addItem((item: MenuItem) => {
            item.setTitle('🗺️ Отправить на DnD экран')
                .setIcon('image')
                .onClick(async () => {
                    // ← ИСПРАВЛЕНО: Используем sendImageByPath вместо прямого вызова displayImage
                    // Сначала нужно найти файл по src
                    const file = this.resolveResourcePathToFile(src);
                    if (file) {
                        await this.sendImageByPath(file.path);
                    } else {
                        // Если файл не найден, создаём payload напрямую
                        this.currentPayload = { kind: 'image', source: src };
                        await this.renderCurrentPayload();
                    }
                    new Notice('Изображение отправлено на экран');
                });
        });

        menu.showAtMouseEvent(e);
    }

    resolveResourcePathToFile(src: string): TFile | null {
        const files = this.app.vault.getFiles();
        for (const file of files) {
            if (this.app.vault.getResourcePath(file) === src) {
                return file;
            }
        }
        return null;
    }

    // === ОТПРАВКА КОНТЕНТА ===

    // Отправка заметки
    async sendNoteByPath(path: string) {
        const file = this.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) {
            new Notice(`Заметка не найдена: ${path}`);
            return;
        }
        
        this.currentPayload = { kind: 'note', path: file.path };
        await this.renderCurrentPayload();
        new Notice('Заметка отправлена на экран');
    }

    // Отправка markdown
    async sendMarkdown(markdown: string, sourcePath: string) {
        this.currentPayload = { kind: 'markdown', markdown, sourcePath };
        await this.renderCurrentPayload();
    }

    // Отправка изображения
    async sendImageByPath(path: string) {
        const file = this.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) {
            new Notice(`Файл не найден: ${path}`);
            return;
        }
        
        this.currentPayload = { 
            kind: 'image', 
            source: this.app.vault.getResourcePath(file),
            filePath: file.path 
        };
        await this.renderCurrentPayload();
        new Notice('Изображение отправлено на экран');
    }

    // Отправка PDF
    async sendPdfByPath(path: string) {
        const file = this.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) {
            new Notice(`Файл не найден: ${path}`);
            return;
        }
        
        this.currentPayload = { 
            kind: 'pdf', 
            source: this.app.vault.getResourcePath(file),
            filePath: file.path 
        };
        await this.renderCurrentPayload();
        new Notice('PDF отправлен на экран');
    }

    // Рендеринг текущего payload
    async renderCurrentPayload() {
        if (!this.currentPayload) return;
        
        // Если нет popout — открываем (опционально)
        const popoutLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DND_MAP_POPOUT);
        if (popoutLeaves.length === 0) {
            new Notice('Сначала откройте панель DnD Map Control');
            return;
        }
        
        popoutLeaves.forEach((leaf) => {
            const view = leaf.view as MapPopoutView;
            view?.displayPayload(this.currentPayload!);
        });
    }

    // Очистка экрана
    clearScreen() {
        this.currentPayload = null;
        const popoutLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DND_MAP_POPOUT);
        popoutLeaves.forEach((leaf) => {
            const view = leaf.view as MapPopoutView;
            view?.clearDisplay();
        });
        new Notice('Экран очищен');
    }

    // Извлечение текущего абзаца
    extractCurrentParagraph(editor: Editor): string {
        const lines = editor.getValue().split('\n');
        if (lines.length === 0) return '';
        
        const cursorLine = editor.getCursor().line;
        let start = cursorLine;
        let end = cursorLine;
        
        // Ищем начало абзаца
        while (start > 0 && lines[start - 1].trim() !== '') {
            start--;
        }
        
        // Ищем конец абзаца
        while (end < lines.length - 1 && lines[end + 1].trim() !== '') {
            end++;
        }
        
        return lines.slice(start, end + 1).join('\n').trimEnd() + '\n';
    }

    // Извлечение раздела заголовка
    async sendHeadingSection(file: TFile, heading: any, allHeadings: any[]) {
        const content = await this.app.vault.read(file);
        const lines = content.split('\n');
        
        const headingIndex = allHeadings.findIndex(
            h => h.position.start.line === heading.position.start.line
        );
        
        let endLine = lines.length;
        
        // Находим следующий заголовок того же или меньшего уровня
        for (let i = headingIndex + 1; i < allHeadings.length; i++) {
            if (allHeadings[i].level <= heading.level) {
                endLine = allHeadings[i].position.start.line;
                break;
            }
        }
        
        const section = lines.slice(heading.position.start.line, endLine).join('\n').trimEnd() + '\n';
        
        await this.sendMarkdown(section, file.path);
        new Notice(`Раздел "${heading.heading}" отправлен`);
    }

    // Удаление YAML фронтматтера
    removeFrontmatter(content: string): string {
        const match = /^---\n[\s\S]*?\n(?:---|\.\.\.)\n/.exec(content);
        return match ? content.slice(match[0].length) : content;
    }

    onunload() {
        console.log('Unloading DnD Table Plugin');
        this.app.workspace.detachLeavesOfType(VIEW_TYPE_DND_MAP);
        this.app.workspace.detachLeavesOfType(VIEW_TYPE_DND_MAP_POPOUT);
        
        const style = document.getElementById(STYLE_ID);
        if (style) {
            style.remove();
        }
    }
}

// Класс настроек плагина
class DnDTableSettingTab extends PluginSettingTab {
    plugin: DnDTablePlugin;

    constructor(app: App, plugin: DnDTablePlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const { containerEl } = this;

        containerEl.empty();

        containerEl.createEl('h2', { text: 'DnD Interactive Table - Настройки' });

        new Setting(containerEl)
            .setName('Размер сетки по умолчанию')
            .setDesc('Размер ячейки сетки в пикселях')
            .addText(text => {
                text.inputEl.type = 'number';  // ← Number input со стрелочками
                text.inputEl.min = '10';
                text.inputEl.max = '200';
                text.inputEl.step = '10';
                text.inputEl.style.width = '100px';
                text.setValue(this.plugin.settings.defaultGridSize.toString());
                text.onChange(async (value) => {
                    const num = parseInt(value);
                    if (!isNaN(num) && num >= 10 && num <= 200) {
                        this.plugin.settings.defaultGridSize = num;
                        await this.plugin.saveSettings();
                    }
                });
            });

        new Setting(containerEl)
            .setName('Цвет сетки по умолчанию')
            .setDesc('Цвет линий сетки')
            .addText(text => {
                // Скрываем текстовое поле, оставляем только color input
                text.inputEl.type = 'color';
                text.inputEl.style.width = '100px';
                text.inputEl.style.height = '40px';
                text.inputEl.style.padding = '0';
                text.inputEl.style.border = 'none';
                text.inputEl.style.cursor = 'pointer';
                text.setValue(this.plugin.settings.defaultGridColor);
                text.onChange(async (value) => {
                    this.plugin.settings.defaultGridColor = value;
                    await this.plugin.saveSettings();
                });
            })
            .addExtraButton(button => {
                button.setIcon('refresh-ccw')
                    .setTooltip('Сбросить к белому')
                    .onClick(async () => {
                        this.plugin.settings.defaultGridColor = '#FFFFFF';
                        await this.plugin.saveSettings();
                        this.display(); // Перерисовать настройки
                    });
            });

        new Setting(containerEl)
            .setName('Прозрачность сетки')
            .setDesc('Прозрачность линий сетки (0% - 100%)')
            .addSlider(slider => slider
                .setLimits(0, 100, 5)
                .setValue(Math.round(this.plugin.settings.defaultGridOpacity * 100))
                .setDynamicTooltip()
                .onChange(async (value) => {
                    this.plugin.settings.defaultGridOpacity = value / 100;
                    await this.plugin.saveSettings();
                })
            );
    }
}