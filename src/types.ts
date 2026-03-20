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
    path?: string;        // For note
    markdown?: string;    // For markdown
    source?: string;      // For image/pdf
    sourcePath?: string;  // For markdown
    filePath?: string;    // For image/pdf (autoupdate)
}