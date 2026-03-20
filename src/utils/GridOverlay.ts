export interface GridConfig {
    size: number;
    color: string;
    opacity: number;
}

export class GridOverlay {
    private gridElement: HTMLElement | null = null;
    private isVisible: boolean = false;
    private container: HTMLElement;
    private config: GridConfig;

    constructor(container: HTMLElement, config?: GridConfig) {
        this.container = container;
        this.config = config || {
            size: 50,
            color: '#FFFFFF',
            opacity: 0.3
        };
    }

    show(config?: GridConfig) {
        if (config) {
            this.config = config;
        }

        if (this.gridElement) {
            this.gridElement.style.display = 'block';
            this.updateGridStyle();
            this.isVisible = true;
            return;
        }

        this.gridElement = this.container.createDiv({
            cls: 'dnd-grid-overlay',
            attr: {
                style: this.getGridStyle()
            }
        });

        this.isVisible = true;
    }

    hide() {
        if (this.gridElement) {
            this.gridElement.style.display = 'none';
        }
        this.isVisible = false;
    }

    toggle(config?: GridConfig): boolean {
        if (this.isVisible) {
            this.hide();
        } else {
            this.show(config);
        }
        return this.isVisible;
    }

    update(config: GridConfig) {
        this.config = config;
        if (this.isVisible && this.gridElement) {
            this.updateGridStyle();
        }
    }

    private getGridStyle(): string {
        const { size, color, opacity } = this.config;
        
        // Конвертируем hex color в rgba
        const r = parseInt(color.slice(1, 3), 16);
        const g = parseInt(color.slice(3, 5), 16);
        const b = parseInt(color.slice(5, 7), 16);
        
        return `
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            background-image: 
                linear-gradient(rgba(${r}, ${g}, ${b}, ${opacity}) 1px, transparent 1px),
                linear-gradient(90deg, rgba(${r}, ${g}, ${b}, ${opacity}) 1px, transparent 1px);
            background-size: ${size}px ${size}px;
            z-index: 10;
            display: block;
        `;
    }

    private updateGridStyle() {
        if (this.gridElement) {
            this.gridElement.setAttribute('style', this.getGridStyle());
        }
    }

    isShowing(): boolean {
        return this.isVisible;
    }

    getConfig(): GridConfig {
        return { ...this.config };
    }

    destroy() {
        if (this.gridElement) {
            this.gridElement.remove();
            this.gridElement = null;
        }
    }
}

export interface GridConfig { 
    size: number;
    color: string;
    opacity: number;
}