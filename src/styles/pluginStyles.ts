export const PLUGIN_STYLES = `
    .workspace-tabs:has(.dnd-map-popout-window) .workspace-tab-header-container {
        display: none !important;
    }

    .dnd-map-popout-window .markdown-preview-view {
        padding: 0 !important;
        overflow: visible !important;

        .zm-align-center {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 100% !important;
            height: 100% !important;
        }
    }
    
    .dnd-map-popout-window .view-content {
        padding: 0 !important;
        margin: 0 !important;
        background: #000 !important;
        overflow: hidden !important;
    }
    
    .dnd-map-popout-window {
        background: #000 !important;
        padding: 0 !important;
        margin: 0 !important;
    }
`;

export function injectPluginStyles(styleId: string): void {
    if (document.getElementById(styleId)) return;
    
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = PLUGIN_STYLES;
    document.head.appendChild(style);
}

export function removePluginStyles(styleId: string): void {
    const style = document.getElementById(styleId);
    if (style) {
        style.remove();
    }
}