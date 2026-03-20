import { ContentPayload } from "./types";

// Интерфейс для других плагинов
export interface DnDTablePluginAPI {
    sendNoteByPath(path: string): Promise<void>;
    sendMarkdown(markdown: string, sourcePath: string): Promise<void>;
    sendImageByPath(path: string): Promise<void>;
    sendPdfByPath(path: string): Promise<void>;
    getCurrentPayload(): ContentPayload | null;
    clearScreen(): void;
}