import { ItemView, WorkspaceLeaf, Notice } from 'obsidian';
import { VIEW_TYPE_DND_MAP, VIEW_TYPE_DND_MAP_POPOUT } from '../constants';
import { DisplayInfo, ContentPayload } from '../types';
import { detectDisplays } from '../utils/displayDetector';
import { MapPopoutView } from './MapPopoutView';

export class MapView extends ItemView {
    private currentImageSrc: string | null = null;
    private popoutLeaf: WorkspaceLeaf | null = null;
    private displays: DisplayInfo[] = [];
    private selectedDisplayIndex: number = 1;
    private displaySelect: HTMLSelectElement | null = null;
    private gridEnabled: boolean = false;
    private gridButton: HTMLButtonElement | null = null;
    private currentGridColor: string = '#FFFFFF';
    private currentGridSize: number = 50;
    private currentGridOpacity: number = 0.3;
    private gridColorInput: HTMLInputElement | null = null;
    private gridSizeSlider: HTMLInputElement | null = null;
    private gridOpacitySlider: HTMLInputElement | null = null;
    private gridSizeValueEl: HTMLElement | null = null;
    private gridOpacityValueEl: HTMLElement | null = null;
    private currentPayload: ContentPayload | null = null;

    constructor(leaf: WorkspaceLeaf) {
        super(leaf);
    }

    getViewType(): string {
        return VIEW_TYPE_DND_MAP;
    }

    getIcon(): string {
        return 'map';
    }

    getDisplayText(): string {
        return 'DnD Map Control';
    }

    async onOpen() {
        const container = this.containerEl.children[1];
        container.empty();

        const header = container.createDiv({
            cls: 'dnd-map-header',
            attr: {
                style: 'padding: 10px; background: #333; display: flex; gap: 10px; align-items: center; flex-wrap: wrap;'
            }
        });

        header.createEl('h3', {
            text: '🗺️ DnD Map Control',
            attr: { style: 'margin: 0; flex: 1; min-width: 200px;' }
        });

        this.displaySelect = header.createEl('select', {
            attr: {
                style: 'padding: 5px 10px; background: #444; color: white; border: 1px solid #555; border-radius: 4px; min-width: 250px;'
            }
        });

        const refreshBtn = header.createEl('button', {
            text: '🔄',
            attr: {
                style: 'padding: 5px 10px; cursor: pointer; background: #555; color: white; border: none; border-radius: 4px;',
                title: 'Обновить список мониторов'
            }
        });
        refreshBtn.onclick = () => this.detectDisplays();

        const openBtn = header.createEl('button', {
            text: '🪟 Открыть на экране',
            attr: {
                style: 'padding: 8px 15px; cursor: pointer; background: #2196F3; color: white; border: none; border-radius: 4px; font-size: 14px;'
            }
        });
        openBtn.onclick = () => this.openPopoutOnSelectedDisplay();

        const clearBtn = header.createEl('button', {
            text: '❌ Очистить',
            attr: {
                style: 'padding: 8px 15px; cursor: pointer; background: #f44336; color: white; border: none; border-radius: 4px; font-size: 14px;'
            }
        });
        clearBtn.onclick = () => this.clearImage();

        // Кнопка сетки
        this.gridButton = header.createEl('button', {
            text: '⊞ Сетка: ВЫКЛ',
            attr: {
                style: 'padding: 8px 15px; cursor: pointer; background: #9E9E9E; color: white; border: none; border-radius: 4px; font-size: 14px;'
            }
        });
        this.gridButton.onclick = () => this.toggleGrid();

        // Панель настроек сетки
        const gridSettingsDiv = container.createDiv({
            cls: 'dnd-grid-settings',
            attr: {
                style: 'padding: 10px; background: #2a2a2a; border-bottom: 1px solid #444; display: none;'
            }
        });

        // Цвет сетки
        const colorSetting = gridSettingsDiv.createDiv({
            attr: { style: 'display: flex; align-items: center; gap: 10px; margin-bottom: 10px;' }
        });
        colorSetting.createEl('label', { 
            text: '🎨 Цвет:', 
            attr: { style: 'color: #fff; min-width: 80px;' } 
        });
        this.gridColorInput = colorSetting.createEl('input', {
            attr: {
                type: 'color',
                value: this.currentGridColor,
                style: 'flex: 1; height: 30px; cursor: pointer;'
            }
        });
        this.gridColorInput.oninput = () => {
            this.currentGridColor = this.gridColorInput!.value;
            this.updateGridSettings();
        };

        // Размер сетки
        const sizeSetting = gridSettingsDiv.createDiv({
            attr: { style: 'display: flex; align-items: center; gap: 10px; margin-bottom: 10px;' }
        });
        sizeSetting.createEl('label', { 
            text: '📏 Размер:', 
            attr: { style: 'color: #fff; min-width: 80px;' } 
        });

        this.gridSizeSlider = sizeSetting.createEl('input', {
            attr: {
                type: 'number',
                min: '10',
                max: '200',
                step: '10',
                value: this.currentGridSize.toString(),
                style: 'width: 80px; padding: 5px; background: #444; color: white; border: 1px solid #555; border-radius: 4px;'
            }
        });
        this.gridSizeSlider.oninput = () => {
            this.currentGridSize = parseInt(this.gridSizeSlider!.value);
            if (this.gridSizeValueEl) {
                this.gridSizeValueEl.textContent = this.currentGridSize + 'px';
            }
            this.updateGridSettings();
        };

        // Прозрачность сетки
        const opacitySetting = gridSettingsDiv.createDiv({
            attr: { style: 'display: flex; align-items: center; gap: 10px;' }
        });
        opacitySetting.createEl('label', { 
            text: '💧 Прозрачность:', 
            attr: { style: 'color: #fff; min-width: 80px;' } 
        });
        this.gridOpacitySlider = opacitySetting.createEl('input', {
            attr: {
                type: 'range',
                min: '0',
                max: '100',
                step: '5',
                value: (this.currentGridOpacity * 100).toString(),
                style: 'flex: 1; cursor: pointer;'
            }
        });
        this.gridOpacitySlider.oninput = () => {
            this.currentGridOpacity = parseInt(this.gridOpacitySlider!.value) / 100;
            if (this.gridOpacityValueEl) {
                this.gridOpacityValueEl.textContent = Math.round(this.currentGridOpacity * 100) + '%';
            }
            this.updateGridSettings();
        };
        this.gridOpacityValueEl = opacitySetting.createEl('span', {  // ← Сохраняем ссылку
            text: Math.round(this.currentGridOpacity * 100) + '%',
            attr: { style: 'color: #aaa; min-width: 50px;' }
        });

        // Кнопка сброса к настройкам по умолчанию
        const resetBtn = gridSettingsDiv.createEl('button', {
            text: '🔄 Сбросить к настройкам по умолчанию',
            attr: {
                style: 'width: 100%; margin-top: 10px; padding: 8px; cursor: pointer; background: #555; color: white; border: none; border-radius: 4px;'
            }
        });
        resetBtn.onclick = () => this.resetGridToDefaults();

        // Показываем/скрываем панель настроек сетки при клике на кнопку сетки
        // Обновите обработчик кнопки сетки:
        if (this.gridButton) {
            this.gridButton.onclick = () => {
                this.toggleGrid();
                // Показываем настройки когда сетка включена
                if (this.gridEnabled && gridSettingsDiv) {
                    gridSettingsDiv.style.display = 'block';
                } else if (gridSettingsDiv) {
                    gridSettingsDiv.style.display = 'none';
                }
            };
        }


        await this.detectDisplays();
    }

    async detectDisplays() {
        this.displays = await detectDisplays();
        
        if (this.displays.length > 1) {
            this.selectedDisplayIndex = 1;
        } else {
            this.selectedDisplayIndex = 0;
        }
        
        if (this.displaySelect) {
            this.populateDisplaySelect();
        }
    }

    populateDisplaySelect() {
        if (!this.displaySelect) return;
        
        this.displaySelect.empty();
        
        if (this.displays.length === 0) {
            this.displaySelect.createEl('option', {
                text: 'Мониторы не найдены',
                attr: { disabled: 'true', value: '0' }
            });
            return;
        }

        this.displaySelect.createEl('option', {
            text: '🤖 Автоматически',
            attr: { value: '-1', selected: this.selectedDisplayIndex === -1 ? 'true' : undefined }
        });

        this.displays.forEach((display, index) => {
            const resolution = `${display.bounds.width}×${display.bounds.height}`;
            const scaleInfo = display.scaleFactor !== 1 ? 
                ` (масштаб: ${(display.scaleFactor * 100).toFixed(0)}%)` : '';
            
            this.displaySelect!.createEl('option', {
                text: `${display.name} - ${resolution}${scaleInfo}${display.isPrimary ? ' ★' : ''}`,
                attr: { value: index.toString(), selected: index === this.selectedDisplayIndex ? 'true' : undefined }
            });
        });

        this.displaySelect.onchange = () => {
            this.selectedDisplayIndex = parseInt(this.displaySelect!.value);
        };
    }

    async openPopoutOnSelectedDisplay() {
        let display: DisplayInfo | null = null;
        
        if (this.selectedDisplayIndex === -1) {
            display = this.displays.length > 1 ? this.displays[1] : this.displays[0];
        } else {
            display = this.displays[this.selectedDisplayIndex];
        }
        
        if (!display) {
            new Notice('Монитор не найден!');
            return;
        }

        try {
            const requireFunc = (window as any).require;
            let mainWindowId: number | null = null;
            
            if (requireFunc) {
                const electron = requireFunc('electron');
                if (electron && electron.remote) {
                    mainWindowId = electron.remote.getCurrentWindow().id;
                }
            }

            this.popoutLeaf = this.app.workspace.createLeafBySplit(this.app.workspace.getLeaf(), 'vertical', false);
            
            await this.popoutLeaf.setViewState({
                type: VIEW_TYPE_DND_MAP_POPOUT,
                active: true
            });

            setTimeout(() => {
                if (this.popoutLeaf) {
                    this.app.workspace.moveLeafToPopout(this.popoutLeaf);
                    
                    if (mainWindowId !== null) {
                        this.positionWindowOnDisplay(display!, mainWindowId);
                    }
                    
                    // ← ОТПРАВЛЯЕМ PAYLOAD ЕСЛИ ЕСТЬ
                    if (this.currentPayload) {
                        this.sendPayloadToPopout(this.currentPayload);
                    }
                }
            }, 500);

            new Notice(`Окно открыто на "${display.name}". Двойной клик или ESC для закрытия.`);
        } catch (e) {
            console.error('Error opening popout:', e);
            new Notice('Ошибка при открытии окна!');
        }
    }

    positionWindowOnDisplay(display: DisplayInfo, mainWindowId: number) {
        try {
            const requireFunc = (window as any).require;
            if (requireFunc) {
                const electron = requireFunc('electron');
                if (electron && electron.remote) {
                    const BrowserWindow = electron.remote.BrowserWindow;
                    const allWindows = BrowserWindow.getAllWindows();
                    const popoutWindow = allWindows.find((w: any) => w.id !== mainWindowId);
                    
                    if (popoutWindow) {
                        popoutWindow.setBounds({
                            x: display.bounds.x,
                            y: display.bounds.y,
                            width: display.bounds.width,
                            height: display.bounds.height
                        });
                        
                        popoutWindow.setFullScreen(true);
                        popoutWindow.setMenuBarVisibility(false);
                        popoutWindow.focus();
                    }
                }
            }
        } catch (e) {
            console.error('Error positioning window:', e);
        }
    }

    setImage(src: string) {
        this.currentImageSrc = src;
        this.currentPayload = { kind: 'image', source: src };  // ← Устанавливаем payload
        this.sendToPopout(src);
    }

    clearImage() {
        this.currentImageSrc = null;
        this.currentPayload = null; 
        this.clearAllPopouts();
        new Notice('Экран очищен');
    }

    sendToPopout(src: string) {
        const popoutLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DND_MAP_POPOUT);
        popoutLeaves.forEach((leaf: WorkspaceLeaf) => {
            const view = leaf.view as MapPopoutView;
            if (view && typeof view.displayImage === 'function') {
                view.displayImage(src);
            }
        });
    }

    clearAllPopouts() {
        const popoutLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DND_MAP_POPOUT);
        popoutLeaves.forEach((leaf: WorkspaceLeaf) => {
            const view = leaf.view as MapPopoutView;
            if (view && typeof view.clearDisplay === 'function') {
                view.clearDisplay();
            }
        });
    }

    public setMapFromNote(src: string) {
        this.setImage(src);
    }

    sendPayloadToPopout(payload: ContentPayload) {
        const popoutLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DND_MAP_POPOUT);
        popoutLeaves.forEach((leaf: WorkspaceLeaf) => {
            const view = leaf.view as MapPopoutView;
            view?.displayPayload(payload);
        });
    }

    toggleGrid() {
        this.gridEnabled = !this.gridEnabled;
        
        // Обновляем кнопку
        if (this.gridButton) {
            this.gridButton.textContent = `⊞ Сетка: ${this.gridEnabled ? 'ВКЛ' : 'ВЫКЛ'}`;
            this.gridButton.style.background = this.gridEnabled ? '#4CAF50' : '#9E9E9E';
        }
        
        // Отправляем команду всем popout окнам
        const popoutLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DND_MAP_POPOUT);
        popoutLeaves.forEach((leaf: WorkspaceLeaf) => {
            const view = leaf.view as any;
            if (view && typeof view.showGrid === 'function' && this.gridEnabled) {
                view.showGrid();
            } else if (view && typeof view.hideGrid === 'function' && !this.gridEnabled) {
                view.hideGrid();
            }
        });
        
        new Notice(`Сетка ${this.gridEnabled ? 'включена' : 'выключена'}`);
    }

    updateGridSettings() {
        if (!this.gridColorInput || !this.gridSizeSlider || !this.gridOpacitySlider) return;
        
        this.currentGridColor = this.gridColorInput.value;
        this.currentGridSize = parseInt(this.gridSizeSlider.value);
        this.currentGridOpacity = parseInt(this.gridOpacitySlider.value) / 100;
        
        // Отправляем новые настройки во все popout окна
        const popoutLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DND_MAP_POPOUT);
        popoutLeaves.forEach((leaf: WorkspaceLeaf) => {
            const view = leaf.view as any;
            if (view && typeof view.updateGrid === 'function') {
                view.updateGrid({
                    size: this.currentGridSize,
                    color: this.currentGridColor,
                    opacity: this.currentGridOpacity
                });
            }
        });
    }

    resetGridToDefaults() {
        const plugin = (this.app as any).plugins.plugins['mimic-rtt'];
        if (plugin && plugin.settings) {
            this.currentGridColor = plugin.settings.defaultGridColor;
            this.currentGridSize = plugin.settings.defaultGridSize;
            this.currentGridOpacity = plugin.settings.defaultGridOpacity;
            
            if (this.gridColorInput) {
                this.gridColorInput.value = this.currentGridColor;
            }
            if (this.gridSizeSlider) {
                this.gridSizeSlider.value = this.currentGridSize.toString();
            }
            if (this.gridSizeValueEl) {  // ← Обновляем текст
                this.gridSizeValueEl.textContent = this.currentGridSize + 'px';
            }
            if (this.gridOpacitySlider) {
                this.gridOpacitySlider.value = (this.currentGridOpacity * 100).toString();
            }
            if (this.gridOpacityValueEl) {  // ← Обновляем текст
                this.gridOpacityValueEl.textContent = Math.round(this.currentGridOpacity * 100) + '%';
            }
            
            this.updateGridSettings();
            new Notice('Настройки сетки сброшены к значениям по умолчанию');
        }
    }
}