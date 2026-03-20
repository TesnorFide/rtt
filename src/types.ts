export interface MapData {
    name?: string;
    img?: string;
}

export interface DisplayInfo {
    id: number;
    name: string;
    bounds: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
    scaleFactor: number;
    isPrimary: boolean;
}

export interface MapToken {
    id: string;
    name: string;
    x: number;
    y: number;
    color?: string;
    size?: number;
    notes?: string;
}

export interface InteractiveMapData extends MapData {
    gridSize?: number;
    showGrid?: boolean;
}

export type PayloadKind = 'note' | 'markdown' | 'image' | 'pdf';

export interface ContentPayload {
    kind: PayloadKind;
    path?: string;        // Для note
    markdown?: string;    // Для markdown
    source?: string;      // Для image/pdf
    sourcePath?: string;  // Для markdown
    filePath?: string;    // Для image/pdf (для автообновления)
}