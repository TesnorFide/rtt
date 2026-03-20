import { App, Plugin, WorkspaceLeaf, Notice, TFile, MarkdownPostProcessorContext, PluginSettingTab, Setting, Menu, MenuItem, Editor, EventRef } from 'obsidian';
import { VIEW_TYPE_DND_MAP, VIEW_TYPE_DND_MAP_POPOUT, STYLE_ID } from './constants';
import { MapView } from './views/MapView';
import { MapPopoutView } from './views/MapPopoutView';
import { ContentPayload, MapData } from './types';
import { DnDTablePluginSettings, DEFAULT_SETTINGS } from './settings/DnDTableSettings';
import { PLUGIN_STYLES } from './styles/pluginStyles';
import { I18n, Locale, t } from './utils/i18n';

export default class DnDTablePlugin extends Plugin {
    settings: DnDTablePluginSettings;
    private i18n: I18n;
    private fileMenuEvent: EventRef | null = null;
    private editorMenuEvent: EventRef | null = null;
    private currentPayload: ContentPayload | null = null;
    private screenLeaf: WorkspaceLeaf | null = null;
    private popoutLeaf: WorkspaceLeaf | null = null;    

    async onload() {
        console.log('Loading DnD Table Plugin');

        this.i18n = I18n.getInstance();
        await this.i18n.loadTranslations(this.app);
        console.log('Current locale:', this.i18n.getLocale());
        console.log('Test translation:', t('view.title'));
        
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

        // Global context menu for img
        this.registerDomEvent(document, 'contextmenu', (e: MouseEvent) => {
            this.onGlobalContextMenu(e);
        });

        // Menu for files
        this.app.workspace.on('file-menu', (menu, file) => {
            if (file instanceof TFile) {
                this.extendFileMenu(menu, file);
            }
        });

        // Editor menu
        this.app.workspace.on('editor-menu', (menu, editor, view) => {
            this.extendEditorMenu(menu, editor, view);
        });

       this.registerEvent(
            this.app.vault.on('modify', (file) => {
                if (file instanceof TFile) {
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
        style.textContent = PLUGIN_STYLES;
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

    async ensurePopoutLeaf(payload?: ContentPayload): Promise<WorkspaceLeaf | null> {
        // Checking for open popout
        const popoutLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DND_MAP_POPOUT);
        
        if (popoutLeaves.length > 0) {
            this.popoutLeaf = popoutLeaves[0];
            return this.popoutLeaf;
        }
        
        // If not, and auto-opening is enabled, use MapView.
        if (this.settings.autoOpenOnSend) {
            const mapViewLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DND_MAP);
            if (mapViewLeaves.length > 0) {
                const mapView = mapViewLeaves[0].view as MapView;
                
                if (payload) {
                    await mapView.openPopoutWithContent(payload);
                } else {
                    await mapView.openPopoutOnSelectedDisplay();
                }
                
                await new Promise(resolve => setTimeout(resolve, 600));
                
                this.popoutLeaf = mapView.popoutLeaf;
                return this.popoutLeaf;
            }
        }
        
        return null;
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
        
        // Note autoupdate
        if (this.currentPayload.kind === 'note' && file.path === this.currentPayload.path) {
            await this.renderCurrentPayload();
            return;
        }
        
        // Img autoupdate
        if (this.currentPayload.kind === 'image' && 
            this.currentPayload.filePath && 
            file.path === this.currentPayload.filePath) {
            
            this.currentPayload.source = this.app.vault.getResourcePath(file);
            await this.renderCurrentPayload();
            return;
        }
        
        // PDF autoupdate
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
            new Notice(t('notices.no_active_file'));
            return;
        }

        const extensions = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'];
        if (!extensions.includes(activeFile.extension)) {
            new Notice(t('notices.not_image'));
            return;
        }

        const resourcePath = this.app.vault.getResourcePath(activeFile);
        const mapViewLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DND_MAP);

        if (mapViewLeaves.length > 0) {
            mapViewLeaves.forEach((leaf: WorkspaceLeaf) => {
                const view = leaf.view as MapView;
                view.setMapFromNote(resourcePath);
            });
            new Notice(t('notices.map_sent'));
        } else {
            new Notice(t('notices.map_not_sent'));
        }
    }

    // === File menu ===
    extendFileMenu(menu: Menu, file: TFile) {
        const ext = file.extension.toLowerCase();
        
        // For markdown files
        if (ext === 'md') {
            menu.addItem((item: MenuItem) => {
                item.setTitle(t('menu.md_send'))
                    .setIcon('file-text')
                    .onClick(() => {
                        this.sendNoteByPath(file.path);
                    });
            });
            return;
        }
        
        // For imgs
        if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) {
            menu.addItem((item: MenuItem) => {
                item.setTitle(t('menu.img_send'))
                    .setIcon('image')
                    .onClick(() => {
                        this.sendImageByPath(file.path);
                    });
            });
            return;
        }
        
        // For PDF
        if (ext === 'pdf') {
            menu.addItem((item: MenuItem) => {
                item.setTitle(t('menu.pdf_send'))
                    .setIcon('file-text')
                    .onClick(() => {
                        this.sendPdfByPath(file.path);
                    });
            });
        }
    }

    // === Editor menu ===
    extendEditorMenu(menu: Menu, editor: Editor, view: any) {
        const file = view.file;
        if (!(file instanceof TFile)) return;
        
        menu.addItem((item: MenuItem) => {
            item.setTitle(t('menu.md_send'))
                .setIcon('file-text')
                .onClick(() => {
                    this.sendNoteByPath(file.path);
                });
        });
        
        const cursorLine = editor.getCursor().line;
        const headings = this.app.metadataCache.getFileCache(file)?.headings ?? [];
        const headingAtCursor = headings.find(h => h.position.start.line === cursorLine);
        
        if (headingAtCursor) {
            menu.addItem((item: MenuItem) => {
                item.setTitle(t('menu.heading_send') + ` ${headingAtCursor.heading}`)
                    .setIcon('heading')
                    .onClick(() => {
                        this.sendHeadingSection(file, headingAtCursor, headings);
                    });
            });
        } else {
            menu.addItem((item: MenuItem) => {
                item.setTitle(t('menu.paragraph_send'))
                    .setIcon('pilcrow')
                    .onClick(() => {
                        const paragraph = this.extractCurrentParagraph(editor);
                        if (!paragraph.trim()) {
                            new Notice(t('notices.not_sent'));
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

        const img = target.closest('img') as HTMLImageElement | null;
        if (!img) return;

        const src = img.currentSrc || img.getAttribute('src') || '';
        if (!src) return;

        const isVaultImage = src.startsWith('app://') || src.includes(this.app.vault.getName());
        if (!isVaultImage) return;

        e.preventDefault();
        e.stopPropagation();

        const menu = new Menu();
        menu.addItem((item: MenuItem) => {
            item.setTitle(t('menu.img_send'))
                .setIcon('image')
                .onClick(async () => {
                    const file = this.resolveResourcePathToFile(src);
                    if (file) {
                        await this.sendImageByPath(file.path);
                    } else {
                        this.currentPayload = { kind: 'image', source: src };
                        await this.renderCurrentPayload();
                    }
                    new Notice(t('notices.img_sent'));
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

    // === Content sending ===

    // Note sending
    async sendNoteByPath(path: string) {
        const file = this.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) {
            new Notice(t('notices.note_not_sent') + ` ${path}`);
            return;
        }
        
        this.currentPayload = { kind: 'note', path: file.path };
        await this.renderCurrentPayload();
        new Notice(t('notices.note_sent'));
    }

    // MD sending
    async sendMarkdown(markdown: string, sourcePath: string) {
        this.currentPayload = { kind: 'markdown', markdown, sourcePath };
        await this.renderCurrentPayload();
    }

    // Img sending
    async sendImageByPath(path: string) {
        const file = this.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) {
            new Notice(t('notices.file_not_sent') + ` ${path}`);
            return;
        }
        
        this.currentPayload = { 
            kind: 'image', 
            source: this.app.vault.getResourcePath(file),
            filePath: file.path 
        };
        await this.renderCurrentPayload();
        new Notice(t('notices.img_sent'));
    }

    // PDF sending
    async sendPdfByPath(path: string) {
        const file = this.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) {
            new Notice(t('notices.file_not_sent') + ` ${path}`);
            return;
        }
        
        this.currentPayload = { 
            kind: 'pdf', 
            source: this.app.vault.getResourcePath(file),
            filePath: file.path 
        };
        await this.renderCurrentPayload();
        new Notice(t('notices.pdf_sent'));
    }

    async renderCurrentPayload() {
        if (!this.currentPayload) return;
        
        const popoutLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DND_MAP_POPOUT);
        if (popoutLeaves.length === 0) {
            const leaf = await this.ensurePopoutLeaf(this.currentPayload);
            if (!leaf) {
                new Notice(t('notices.map_not_sent'));
                return;
            }
        }
        
        popoutLeaves.forEach((leaf) => {
            const view = leaf.view as MapPopoutView;
            view?.displayPayload(this.currentPayload!);
        });
    }

    clearScreen() {
        this.currentPayload = null;
        const popoutLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DND_MAP_POPOUT);
        popoutLeaves.forEach((leaf) => {
            const view = leaf.view as MapPopoutView;
            view?.clearDisplay();
        });
        new Notice(t('notices.screen_cleared'));
    }

    extractCurrentParagraph(editor: Editor): string {
        const lines = editor.getValue().split('\n');
        if (lines.length === 0) return '';
        
        const cursorLine = editor.getCursor().line;
        let start = cursorLine;
        let end = cursorLine;
        
        while (start > 0 && lines[start - 1].trim() !== '') {
            start--;
        }
        
        while (end < lines.length - 1 && lines[end + 1].trim() !== '') {
            end++;
        }
        
        return lines.slice(start, end + 1).join('\n').trimEnd() + '\n';
    }

    async sendHeadingSection(file: TFile, heading: any, allHeadings: any[]) {
        const content = await this.app.vault.read(file);
        const lines = content.split('\n');
        
        const headingIndex = allHeadings.findIndex(
            h => h.position.start.line === heading.position.start.line
        );
        
        let endLine = lines.length;
        
        for (let i = headingIndex + 1; i < allHeadings.length; i++) {
            if (allHeadings[i].level <= heading.level) {
                endLine = allHeadings[i].position.start.line;
                break;
            }
        }
        
        const section = lines.slice(heading.position.start.line, endLine).join('\n').trimEnd() + '\n';
        
        await this.sendMarkdown(section, file.path);
        new Notice(t('notices.heading_sent1') + ` "${heading.heading}" ` + t('notices.heading_sent2'));
    }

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

class DnDTableSettingTab extends PluginSettingTab {
    plugin: DnDTablePlugin;

    constructor(app: App, plugin: DnDTablePlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const { containerEl } = this;

        containerEl.empty();

        containerEl.createEl('h2', { text: t('settings.title') });

        new Setting(containerEl)
            .setName(t('settings.grid_size'))
            .setDesc(t('settings.grid_size_desc'))
            .addText(text => {
                text.inputEl.type = 'number';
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
            .setName(t('settings.grid_color'))
            .setDesc(t('settings.grid_color_desc'))
            .addText(text => {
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
                    .setTooltip(t('settings.reset_color'))
                    .onClick(async () => {
                        this.plugin.settings.defaultGridColor = '#FFFFFF';
                        await this.plugin.saveSettings();
                        this.display();
                    });
            });

        new Setting(containerEl)
            .setName(t('settings.grid_opacity'))
            .setDesc(t('settings.grid_opacity_desc'))
            .addSlider(slider => slider
                .setLimits(0, 100, 5)
                .setValue(Math.round(this.plugin.settings.defaultGridOpacity * 100))
                .setDynamicTooltip()
                .onChange(async (value) => {
                    this.plugin.settings.defaultGridOpacity = value / 100;
                    await this.plugin.saveSettings();
                })
            );

        new Setting(containerEl)
            .setName(t('settings.auto_open'))
            .setDesc(t('settings.auto_open_desc'))
            .addToggle(toggle => {
                toggle.setValue(this.plugin.settings.autoOpenOnSend)
                    .onChange(async (value) => {
                        this.plugin.settings.autoOpenOnSend = value;
                        await this.plugin.saveSettings();
                    });
            });
    }
}