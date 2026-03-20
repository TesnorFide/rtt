export interface DnDTablePluginSettings {
    defaultGridSize: number;
    defaultGridColor: string;
    defaultGridOpacity: number;
    autoOpenOnSend: boolean; 
}

export const DEFAULT_SETTINGS: DnDTablePluginSettings = {
    defaultGridSize: 50,
    defaultGridColor: '#FFFFFF',
    defaultGridOpacity: 0.3,
    autoOpenOnSend: true,
}