import { ItemView, WorkspaceLeaf, MarkdownRenderer, Component, TFile, TAbstractFile } from 'obsidian';
import { VIEW_TYPE_DND_MAP_POPOUT } from '../constants';
import { GridOverlay } from '../utils/GridOverlay';
import { ContentPayload } from '../types';

export class MapPopoutView extends ItemView {
    private imageContainer: HTMLElement;
    private gridOverlay: GridOverlay | null = null;
    private currentPayload: ContentPayload | null = null;
    private renderComponent: Component | null = null;
    
    constructor(leaf: WorkspaceLeaf) { super(leaf); }

    getViewType(): string { return VIEW_TYPE_DND_MAP_POPOUT; }
    getIcon(): string { return 'image'; }
    getDisplayText(): string { return 'DnD Map'; }

    async onOpen() {
        this.containerEl.classList.add('dnd-map-popout-window');
        
        const header = this.containerEl.children[0];
        if (header) { (header as HTMLElement).style.display = 'none'; }

        const container = this.containerEl.children[1] as HTMLElement;
        if (container) {
            container.empty();
            container.style.background = '#000';
            container.style.padding = '0';
            container.style.margin = '0';
            container.style.overflow = 'hidden';
            container.style.position = 'relative';
        }

        this.containerEl.style.padding = '0';
        this.containerEl.style.margin = '0';
        this.containerEl.style.background = '#000';

        this.imageContainer = container.createDiv({
            attr: {
                style: 'width: 100%; height: 100%; display: flex; justify-content: center; align-items: center; background: #000; position: relative;'
            }
        });

        this.loadingPlate();
        this.gridOverlay = new GridOverlay(this.imageContainer);

        this.registerDomEvent(this.imageContainer, 'dblclick', () => {
            if (this.leaf) { this.leaf.detach(); }
        });

        this.registerDomEvent(document, 'keydown', (e: KeyboardEvent) => {
            if (e.key === 'Escape' && this.leaf) { this.leaf.detach(); }
        });
    }

    async onClose() {
        this.renderComponent?.unload();
        this.renderComponent = null;
        if (this.gridOverlay) { this.gridOverlay.destroy(); }
    }

    loadingPlate() {
        this.imageContainer.empty();
        this.imageContainer.setText('Ожидание контента...');
        this.imageContainer.style.color = '#333';
        this.imageContainer.style.textAlign = 'center';
    }

    // === ГЛАВНЫЙ МЕТОД — отображение любого типа контента ===
    async displayPayload(payload: ContentPayload) {
        this.currentPayload = payload;
        
        // Очищаем предыдущий рендер
        this.renderComponent?.unload();
        this.renderComponent = null;
        this.imageContainer.empty();

        // Пересоздаём сетку на новом контейнере
        if (this.gridOverlay) { this.gridOverlay.destroy(); }
        this.gridOverlay = new GridOverlay(this.imageContainer);

        if (payload.kind === 'image') {
            this.displayImage(payload.source!);
        } else if (payload.kind === 'pdf') {
            this.displayPdf(payload.source!);
        } else if (payload.kind === 'note' || payload.kind === 'markdown') {
            const markdown = payload.kind === 'note' 
                ? await this.loadNoteContent(payload.path!)
                : payload.markdown!;
            await this.displayMarkdown(markdown, payload.sourcePath || '');
        }
    }

    // Загрузка заметки по пути
    private async loadNoteContent(path: string): Promise<string> {
        const file = this.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) {
            this.imageContainer.setText(`Заметка не найдена: ${path}`);
            return '';
        }
        const content = await this.app.vault.read(file);
        return this.removeFrontmatter(content);
    }

    // Удаление YAML фронтматтера
    private removeFrontmatter(content: string): string {
        const match = /^---\n[\s\S]*?\n(?:---|\.\.\.)\n/.exec(content);
        return match ? content.slice(match[0].length) : content;
    }

    // Отображение изображения
    displayImage(src: string) {
        const imgContainer = this.imageContainer.createDiv({
            attr: {
                style: 'width: 100%; height: 100%; display: flex; justify-content: center; align-items: center; position: relative;'
            }
        });

        imgContainer.createEl('img', {
            attr: {
                src: src,
                style: 'max-width: 100%; max-height: 100%; object-fit: contain;'
            }
        });

        this.gridOverlay = new GridOverlay(imgContainer);
    }

    // Отображение PDF
    displayPdf(src: string) {
        const pdfContainer = this.imageContainer.createDiv({
            attr: {
                style: 'width: 100%; height: 100%; display: flex; justify-content: center; align-items: center;'
            }
        });

        pdfContainer.createEl('iframe', {
            attr: {
                src: src,
                style: 'width: 100%; height: 100%; border: none; background: white;'
            }
        });
    }

    // Отображение Markdown
    private async displayMarkdown(markdown: string, sourcePath: string) {
        const markdownContainer = this.imageContainer.createDiv({
            attr: {
                style: 'width: 100%; height: 100%; overflow: auto; padding: 20px; background: var(--background-primary); color: var(--text-normal);'
            }
        });
        markdownContainer.addClass('markdown-preview-view', 'markdown-rendered');

        // Создаём компонент для рендеринга
        this.renderComponent = new Component();
        this.addChild(this.renderComponent);

        // Рендерим markdown
        await MarkdownRenderer.render(this.app, markdown, markdownContainer, sourcePath, this.renderComponent);

        // Обработка внутренних ссылок
        this.installInternalLinkHandling(markdownContainer, sourcePath);
    }

    // Обработка кликов по внутренним ссылкам
    private installInternalLinkHandling(container: HTMLElement, sourcePath: string) {
        container.addEventListener('click', (e: MouseEvent) => {
            const target = e.target as Element;
            if (!(target instanceof Element)) return;

            const link = target.closest('a.internal-link') as HTMLAnchorElement | null;
            if (!(link instanceof HTMLAnchorElement)) return;

            const href = link.getAttribute('data-href') ?? link.getAttribute('href') ?? link.textContent ?? '';
            const file = this.resolveVaultFile(href, sourcePath);
            
            if (!(file instanceof TFile)) return;

            e.preventDefault();
            e.stopPropagation();

            // Отправляем файл в popout
            const ext = file.extension.toLowerCase();
            if (ext === 'md') {
                this.displayPayload({ kind: 'note', path: file.path });
            } else if (ext === 'pdf') {
                this.displayPayload({ kind: 'pdf', source: this.app.vault.getResourcePath(file), filePath: file.path });
            } else if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) {
                this.displayPayload({ kind: 'image', source: this.app.vault.getResourcePath(file), filePath: file.path });
            }
        }, { capture: true });
    }

    // Разрешение пути к файлу
    private resolveVaultFile(link: string, sourcePath: string): TAbstractFile | null {
        const file = this.app.vault.getAbstractFileByPath(link);
        if (file instanceof TFile) return file;
        
        const resolved = this.app.metadataCache.getFirstLinkpathDest(link, sourcePath);
        return resolved instanceof TFile ? resolved : null;
    }

    showGrid() { if (this.gridOverlay) { this.gridOverlay.show(); } }
    hideGrid() { if (this.gridOverlay) { this.gridOverlay.hide(); } }
    
    clearDisplay() {
        this.currentPayload = null;
        this.renderComponent?.unload();
        this.renderComponent = null;
        this.loadingPlate();
        if (this.gridOverlay) { this.gridOverlay.destroy(); this.gridOverlay = null; }
    }

    updateGrid(config: import('../utils/GridOverlay').GridConfig) {
        this.gridOverlay?.update(config);
    }

    // Публичный метод для получения текущего payload
    getCurrentPayload(): ContentPayload | null {
        return this.currentPayload;
    }
}